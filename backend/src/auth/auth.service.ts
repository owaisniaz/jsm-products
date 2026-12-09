import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { Connection } from 'mongoose';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { UserRepository } from '../user/user.repository.js';
import type { UserDocument } from '../user/user.schema.js';
import {
  LoginDto,
  UserDto,
  type ForgotPasswordDto,
  type ResetPasswordDto,
  type UpdatePasswordDto,
  type VerifyResetOtpDto,
} from './dtos/user.dto.js';
import type {
  AuthSession,
  SessionMetadata,
  SignupResponse,
  UserIdentityContext,
} from './types.js';
import { AuthSessionService } from './auth-session.service.js';
import { IamFacadeService } from '../modules/iam/iam.facade.js';
import { OrganizationFacadeService } from '../modules/organization/organization.facade.js';
import { TokenService } from './token.service.js';
import { MediaFacadeService } from '../modules/media/media-facade.service.js';
import { runInTransaction } from '../common/database/transaction.helper.js';
import { IdentityContextService } from './identity-context.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly authSessionService: AuthSessionService,
    @Optional() @Inject(IamFacadeService)
    private readonly iamFacade: IamFacadeService | null,
    @Optional() @Inject(OrganizationFacadeService)
    private readonly organizationFacade: OrganizationFacadeService | null,
    @Optional() @Inject(TokenService)
    private readonly tokenService: TokenService | null,
    private readonly eventEmitter: EventEmitter2,
    @InjectConnection() private readonly connection: Connection,
    private readonly mediaFacade: MediaFacadeService,
    private readonly identityContextService: IdentityContextService,
  ) {}

  async signup(
    data: UserDto,
    metadata: SessionMetadata = {},
  ): Promise<AuthSession> {
    const username = data.username.trim();
    const email = data.email.trim().toLowerCase();
    if (await this.userRepository.findByEmail(email, true)) {
      throw new ConflictException('An account with this email already exists');
    }
    let user: UserDocument;
    try {
      user = await runInTransaction(this.connection, async (session) => {
        const createdUser = await this.userRepository.createWithSession(
          {
            username,
            email,
            password: data.password,
            hasCompletedCompanySetup: false,
            avatarAssetId: data.avatarAssetId
              ? new Types.ObjectId(data.avatarAssetId)
              : null,
            ...(data.photo === undefined ? {} : { photo: data.photo }),
          },
          session,
        );
        if (data.avatarAssetId) {
          try {
            await this.mediaFacade.claimAndCommitSignupAsset(
              data.avatarAssetId,
              createdUser._id,
              session,
            );
          } catch (error: unknown) {
            if (!session) {
              try {
                const deleted = await this.userRepository.deleteById(createdUser.id);
                if (!deleted) {
                  throw new Error('Newly created user was not removed');
                }
              } catch (rollbackError: unknown) {
                throw new AggregateError(
                  [error, rollbackError],
                  'Signup avatar claim failed and user rollback did not complete',
                );
              }
            }
            throw error;
          }
        }
        return createdUser;
      });
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      ) {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }
    const identityContext = await this.resolveUserIdentityContext(user);
    return this.authSessionService.create(user, metadata, identityContext);
  }

  async signin(
    data: LoginDto,
    metadata: SessionMetadata = {},
  ): Promise<AuthSession> {
    const email = data.email.trim().toLowerCase();
    const user = await this.userRepository.findByEmail(email);

    if (
      !user ||
      user.status === 'SUSPENDED' ||
      user.status === 'INVITED' ||
      (Object.hasOwn(user, 'isActive') && !user.isActive)
    ) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const passwordHash = user.passwordHash ?? user.password;
    if (!passwordHash || !(await bcrypt.compare(data.password, passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (data.companyCode) {
      if (!this.organizationFacade) {
        throw new UnauthorizedException('Company sign-in is unavailable');
      }
      const company = await this.organizationFacade.findCompanyByCode(data.companyCode);
      if (!company) throw new UnauthorizedException('Invalid company code');
      const membership = user.memberships?.find((item) =>
        item.companyId.toString() === company.id,
      );
      const isOwner =
        membership?.accountType === 'OWNER' ||
        (await this.organizationFacade.isOwnerOfCompanyScope(
          user.id,
          company.id,
        ));
      if (!membership && !isOwner) {
        throw new UnauthorizedException('User is not a member of this company');
      }
      const identityContext = await this.resolveUserIdentityContext(
        user,
        company.id,
      );
      return this.authSessionService.create(user, metadata, identityContext);
    }

    const identityContext = await this.resolveUserIdentityContext(user);
    if (identityContext.identityRole !== 'SUPER_ADMIN') {
      throw new UnauthorizedException(
        'Company code is required for company accounts',
      );
    }
    return this.authSessionService.create(user, metadata, identityContext);
  }

  async acceptInvite(
    token: string,
    password: string,
    metadata: SessionMetadata = {},
  ): Promise<AuthSession> {
    if (!this.tokenService || !this.iamFacade) {
      throw new UnauthorizedException('Invite acceptance is unavailable');
    }
    const invite = await this.tokenService.verifyInvite(token);
    const user = await this.iamFacade.acceptInvite(invite.userId, password);
    if (!user) throw new UnauthorizedException('Invite is no longer valid');
    const identityContext = await this.resolveUserIdentityContext(
      user,
      invite.companyId,
    );
    return this.authSessionService.create(user, metadata, identityContext);
  }

  async completeCompanySetup(
    userId: string,
  ): Promise<{ hasCompletedCompanySetup: boolean }> {
    if (!this.organizationFacade) {
      throw new BadRequestException('Company setup is unavailable');
    }
    const user = await this.userRepository.findById(userId);
    if (!user || !user.isActive || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('User not found');
    }
    const identityContext = await this.resolveUserIdentityContext(user);
    if (identityContext.identityRole !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Employees cannot complete company onboarding');
    }
    if (!(await this.organizationFacade.hasOwnedActiveCompany(userId))) {
      throw new BadRequestException(
        'Create an active company before completing setup',
      );
    }

    const updatedUser = await this.userRepository.updateById(userId, {
      hasCompletedCompanySetup: true,
    });
    if (!updatedUser) {
      throw new UnauthorizedException('User not found');
    }

    return {
      hasCompletedCompanySetup: updatedUser.hasCompletedCompanySetup === true,
    };
  }

  async forgotPassword(
    data: ForgotPasswordDto,
  ): Promise<{ message: string }> {
    const message =
      'If an account exists with this email, a 6-digit verification code has been sent.';
    const email = data.email.trim().toLowerCase();
    const user = await this.userRepository.findByEmail(email);
    if (!user || user.status !== 'ACTIVE' || !user.isActive) {
      return { message };
    }

    const rawOtp = randomInt(100000, 1000000).toString();
    const otpHash = this.hashOtp(rawOtp);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const saved = await this.userRepository.setPasswordResetOtp(
      user.id,
      otpHash,
      expiresAt,
    );
    if (saved) {
      this.eventEmitter.emit('auth.password_reset_otp_requested', {
        email,
        rawOtp,
        expiresInMinutes: 10,
      });
    }
    return { message };
  }

  async verifyResetOtp(
    data: VerifyResetOtpDto,
  ): Promise<{ message: string }> {
    await this.getUserWithValidResetOtp(data.email, data.otp);
    return { message: 'Verification code is valid' };
  }

  async resetPasswordWithOtp(
    data: ResetPasswordDto,
  ): Promise<{ message: string }> {
    const user = await this.getUserWithValidResetOtp(data.email, data.otp);
    const passwordHash = await bcrypt.hash(data.newPassword, 12);
    const updated = await this.userRepository.updatePasswordAndClearOtp(
      user.id,
      passwordHash,
      user.passwordResetOtpHash ?? undefined,
    );
    if (!updated) {
      throw new BadRequestException('Invalid or expired verification code');
    }
    await this.authSessionService.logoutAll(user.id);
    return { message: 'Password reset successfully' };
  }

  async updatePassword(
    userId: string,
    data: UpdatePasswordDto,
    metadata: SessionMetadata = {},
    activeCompanyId?: string | null,
  ): Promise<AuthSession> {
    const user = await this.userRepository.findById(userId);
    const currentPasswordHash = user?.passwordHash ?? user?.password;
    if (
      !user ||
      user.status !== 'ACTIVE' ||
      !user.isActive ||
      !currentPasswordHash ||
      !(await bcrypt.compare(data.currentPassword, currentPasswordHash))
    ) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const newPasswordHash = await bcrypt.hash(data.newPassword, 12);
    const updated = await this.userRepository.updatePasswordAndClearOtp(
      userId,
      newPasswordHash,
    );
    if (!updated) {
      throw new UnauthorizedException('Unable to update password');
    }

    await this.authSessionService.logoutAll(userId);
    const identityContext = await this.resolveUserIdentityContext(
      user,
      activeCompanyId,
    );
    return this.authSessionService.create(user, metadata, identityContext);
  }

  async resolveUserIdentityContext(
    user: import('../user/user.schema.js').UserDocument,
    activeCompanyId?: string | null,
    activeGroupId?: string | null,
  ): Promise<UserIdentityContext> {
    return this.identityContextService.resolve(
      user,
      activeCompanyId,
      activeGroupId,
    );
  }

  async getCurrentUser(
    userId: string,
    activeCompanyId?: string | null,
    activeGroupId?: string | null,
  ): Promise<SignupResponse> {
    const user = await this.userRepository.findById(userId);
    if (!user || !user.isActive || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('User not found');
    }
    const identityContext = await this.resolveUserIdentityContext(
      user,
      activeCompanyId,
      activeGroupId,
    );
    return this.authSessionService.getUserResponse(user, identityContext);
  }

  refresh(refreshToken: string, traceId?: string): Promise<AuthSession> {
    return traceId
      ? this.authSessionService.refresh(refreshToken, traceId)
      : this.authSessionService.refresh(refreshToken);
  }

  logout(refreshToken: string): Promise<void> {
    return this.authSessionService.logout(refreshToken);
  }

  logoutAll(userId: string): Promise<void> {
    return this.authSessionService.logoutAll(userId);
  }

  sessions(
    userId: string,
    currentRefreshToken?: string,
  ) {
    return this.authSessionService.listActiveSessions(
      userId,
      currentRefreshToken,
    );
  }

  revokeSession(userId: string, jti: string): Promise<void> {
    return this.authSessionService.revokeSession(userId, jti);
  }

  private async getUserWithValidResetOtp(email: string, otp: string) {
    const user = await this.userRepository.findByEmailWithPasswordResetOtp(
      email,
    );
    if (!user || user.status !== 'ACTIVE' || !user.isActive) {
      throw new BadRequestException('Invalid or expired verification code');
    }
    if ((user.passwordResetOtpAttempts ?? 0) >= 5) {
      await this.userRepository.clearPasswordResetOtp(user.id);
      throw new BadRequestException(
        'Too many failed attempts. Please request a new OTP.',
      );
    }
    if (
      !user.passwordResetOtpHash ||
      !user.passwordResetOtpExpiresAt ||
      user.passwordResetOtpExpiresAt.getTime() <= Date.now()
    ) {
      await this.userRepository.clearPasswordResetOtp(user.id);
      throw new BadRequestException('Invalid or expired verification code');
    }

    const incomingHash = Buffer.from(this.hashOtp(otp), 'hex');
    const storedHash = Buffer.from(user.passwordResetOtpHash, 'hex');
    if (
      incomingHash.length !== storedHash.length ||
      !timingSafeEqual(incomingHash, storedHash)
    ) {
      const attempts = await this.userRepository.incrementOtpAttempts(user.id);
      if (attempts === null || attempts >= 5) {
        await this.userRepository.clearPasswordResetOtp(user.id);
        throw new BadRequestException(
          'Too many failed attempts. Please request a new OTP.',
        );
      }
      throw new BadRequestException('Invalid verification code');
    }
    return user;
  }

  private hashOtp(otp: string): string {
    return createHash('sha256').update(otp).digest('hex');
  }
}

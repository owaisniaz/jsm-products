import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { UserRepository } from '../user/user.repository.js';
import type { RefreshSessionData, UserDocument } from '../user/user.schema.js';
import { TokenService } from './token.service.js';
import { MediaFacadeService } from '../modules/media/media-facade.service.js';
import { IdentityContextService } from './identity-context.service.js';
import { logAuthRefresh } from '../common/utils/auth-refresh-diagnostics.js';
import type {
  ActiveSession,
  AuthSession,
  SessionMetadata,
  SignupResponse,
  UserIdentityContext,
} from './types.js';
import { getNavigationForPermissions } from './navigation.js';

@Injectable()
export class AuthSessionService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly tokenService: TokenService,
    private readonly mediaFacade: MediaFacadeService,
    private readonly identityContextService: IdentityContextService,
  ) {}

  async create(
    user: UserDocument,
    metadata: SessionMetadata = {},
    identityContext?: UserIdentityContext,
  ): Promise<AuthSession> {
    const context =
      identityContext ?? (await this.identityContextService.resolve(user));
    const tokens = await this.tokenService.generatePair({
      id: user.id,
      ...context,
    });
    const saved = await this.userRepository.addRefreshSession(
      user.id,
      await this.toRefreshSession(tokens, metadata, context),
    );
    if (!saved) {
      throw new InternalServerErrorException();
    }

    return { user: await this.toResponse(user, context), tokens };
  }

  async refresh(
    refreshToken: string,
    traceId?: string,
  ): Promise<AuthSession> {
    const startedAt = Date.now();
    if (traceId) {
      logAuthRefresh(traceId, '05 - Refresh service entered', startedAt);
      logAuthRefresh(traceId, '06 - JWT verification started', startedAt);
    }
    const payload = await (traceId
      ? this.tokenService.verifyRefresh(refreshToken, traceId)
      : this.tokenService.verifyRefresh(refreshToken));
    if (traceId) {
      logAuthRefresh(traceId, '09 - JWT verification completed', startedAt);
    }
    if (!payload.jti) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (traceId) {
      logAuthRefresh(
        traceId,
        '10 - User/session database lookup started',
        startedAt,
      );
    }
    const user = await this.userRepository.findByIdWithRefreshSessions(
      payload.sub,
    );
    if (traceId) {
      logAuthRefresh(
        traceId,
        '11 - User/session database lookup completed',
        startedAt,
      );
    }
    if (!user || !user.isActive || user.status === 'SUSPENDED') {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const previous = user.refreshSessions.find(
      (session) => session.jti === payload.jti,
    );
    if (
      !previous ||
      previous.revokedAt != null ||
      previous.expiresAt.getTime() <= Date.now()
    ) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    if (traceId) {
      logAuthRefresh(
        traceId,
        '12 - Stored refresh-token hash comparison started',
        startedAt,
      );
    }
    const matchesStoredToken = await this.tokenService.compare(
      refreshToken,
      previous.tokenHash,
    );
    if (traceId) {
      logAuthRefresh(
        traceId,
        '13 - Stored refresh-token hash comparison completed',
        startedAt,
      );
    }
    if (!matchesStoredToken) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const hasPersistedContext = previous.contextVersion === 1;
    const identityContext = await this.identityContextService.resolve(
      user,
      hasPersistedContext ? previous.activeCompanyId : payload.activeCompanyId,
      hasPersistedContext ? previous.activeGroupId : payload.activeGroupId,
    );
    if (traceId) {
      logAuthRefresh(
        traceId,
        '13a - User profile response preparation started',
        startedAt,
      );
    }
    const userResponse = await this.toResponse(
      user,
      identityContext,
      traceId,
      startedAt,
    );
    if (traceId) {
      logAuthRefresh(
        traceId,
        '13b - User profile response preparation completed',
        startedAt,
      );
    }

    if (traceId) {
      logAuthRefresh(
        traceId,
        '14 - Access and refresh token generation started',
        startedAt,
      );
    }
    const tokenUser = {
      id: user.id,
      ...identityContext,
    };
    const tokens = await (traceId
      ? this.tokenService.generatePair(tokenUser, traceId)
      : this.tokenService.generatePair(tokenUser));
    if (traceId) {
      logAuthRefresh(
        traceId,
        '15 - Access and refresh token generation completed',
        startedAt,
      );
      logAuthRefresh(
        traceId,
        '16 - New refresh-token hash generation started',
        startedAt,
      );
    }
    const nextSession = await this.toRefreshSession(
      tokens,
      {
        ...(previous.userAgent === null
          ? {}
          : { userAgent: previous.userAgent }),
        ...(previous.ip === null ? {} : { ip: previous.ip }),
      },
      identityContext,
      traceId,
      startedAt,
    );
    if (traceId) {
      logAuthRefresh(
        traceId,
        '19 - New refresh-token hash generation completed',
        startedAt,
      );
      logAuthRefresh(traceId, '20 - Database token rotation started', startedAt);
    }
    const rotated = await this.userRepository.rotateRefreshSession(
      user.id,
      {
        jti: previous.jti,
        tokenHash: previous.tokenHash,
      },
      nextSession,
    );
    if (traceId) {
      logAuthRefresh(
        traceId,
        '21 - Database token rotation completed',
        startedAt,
      );
    }
    if (!rotated) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (traceId) {
      logAuthRefresh(
        traceId,
        '22 - Refresh service returning response after database rotation',
        startedAt,
      );
    }
    return { user: userResponse, tokens };
  }

  async logout(refreshToken: string): Promise<void> {
    let payload;
    try {
      payload = await this.tokenService.verifyRefresh(refreshToken);
    } catch (error) {
      if (error instanceof UnauthorizedException) return;
      throw error;
    }

    if (!payload.jti || !payload.sub) return;

    const user = await this.userRepository.findByIdWithRefreshSessions(
      payload.sub,
    );
    const session = user?.refreshSessions.find(
      (candidate) => candidate.jti === payload.jti,
    );
    if (
      !session ||
      session.revokedAt != null ||
      session.expiresAt.getTime() <= Date.now() ||
      !(await this.tokenService.compare(refreshToken, session.tokenHash))
    ) {
      return;
    }

    await this.userRepository.revokeRefreshSession(payload.sub, {
      jti: session.jti,
      tokenHash: session.tokenHash,
    });
  }

  async logoutAll(userId: string): Promise<void> {
    await this.userRepository.revokeAllRefreshSessions(userId);
  }

  async listActiveSessions(
    userId: string,
    currentRefreshToken?: string,
  ): Promise<ActiveSession[]> {
    const user = await this.userRepository.findByIdWithRefreshSessions(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid access token');
    }

    let currentJti: string | undefined;
    if (currentRefreshToken) {
      try {
        const payload =
          await this.tokenService.verifyRefresh(currentRefreshToken);
        if (payload.sub === userId) currentJti = payload.jti;
      } catch (error) {
        if (!(error instanceof UnauthorizedException)) throw error;
      }
    }

    const now = Date.now();
    return user.refreshSessions
      .filter(
        (session) =>
          session.revokedAt == null && session.expiresAt.getTime() > now,
      )
      .map((session) => ({
        jti: session.jti,
        userAgent: session.userAgent ?? null,
        ip: session.ip ?? null,
        lastUsedAt: session.lastUsedAt,
        expiresAt: session.expiresAt,
        isCurrent: session.jti === currentJti,
      }));
  }

  async revokeSession(userId: string, jti: string): Promise<void> {
    const revoked = await this.userRepository.revokeRefreshSessionByJti(
      userId,
      jti,
    );
    if (!revoked) {
      throw new NotFoundException('Session not found');
    }
  }

  getUserResponse(
    user: UserDocument,
    identityContext: UserIdentityContext,
  ): Promise<SignupResponse> {
    return this.toResponse(user, identityContext);
  }

  async switchContext(
    userId: string,
    sessionId: string,
    identityContext: UserIdentityContext,
  ): Promise<{ user: SignupResponse; accessToken: string }> {
    const user = await this.userRepository.findByIdWithRefreshSessions(userId);
    if (!user || !user.isActive || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid access token');
    }
    const session = user.refreshSessions.find(
      (candidate) =>
        candidate.jti === sessionId &&
        candidate.revokedAt == null &&
        candidate.expiresAt.getTime() > Date.now(),
    );
    if (!session) {
      throw new UnauthorizedException('Active session not found');
    }

    const accessToken = await this.tokenService.generateAccessToken(
      { id: user.id, ...identityContext },
      sessionId,
    );
    const updated = await this.userRepository.updateRefreshSessionContext(
      userId,
      sessionId,
      identityContext,
    );
    if (!updated) {
      throw new UnauthorizedException('Active session is no longer valid');
    }

    return {
      user: await this.toResponse(user, identityContext),
      accessToken,
    };
  }

  private async toRefreshSession(
    tokens: AuthSession['tokens'],
    metadata: SessionMetadata,
    identityContext: UserIdentityContext,
    traceId?: string,
    startedAt?: number,
  ): Promise<RefreshSessionData> {
    if (traceId) {
      logAuthRefresh(
        traceId,
        '17 - Refresh-token hash operation started',
        startedAt,
      );
    }
    const tokenHash = await this.tokenService.hash(tokens.refreshToken);
    if (traceId) {
      logAuthRefresh(
        traceId,
        '18 - Refresh-token hash operation completed',
        startedAt,
      );
    }
    return {
      jti: tokens.refreshJti,
      tokenHash,
      expiresAt: tokens.refreshExpiresAt,
      activeCompanyId: identityContext.activeCompanyId,
      activeGroupId: identityContext.activeGroupId,
      contextVersion: 1,
      userAgent: metadata.userAgent,
      ip: metadata.ip,
      lastUsedAt: new Date(),
      revokedAt: null,
    };
  }

  private async toResponse(
    user: UserDocument,
    identityContext: UserIdentityContext,
    traceId?: string,
    startedAt?: number,
  ): Promise<SignupResponse> {
    let avatar: Awaited<ReturnType<MediaFacadeService['resolveAssetUrl']>> | null =
      null;
    if (user.avatarAssetId) {
      if (traceId) {
        logAuthRefresh(traceId, '13a1 - Avatar media lookup started', startedAt);
      }
      avatar = await this.mediaFacade.resolveAssetUrl(
        user.avatarAssetId.toString(),
      );
      if (traceId) {
        logAuthRefresh(traceId, '13a2 - Avatar media lookup completed', startedAt);
      }
    }
    return {
      id: user.id,
      email: user.email,
      ...(user.username == null ? {} : { username: user.username }),
      avatarUrl: avatar?.url ?? null,
      identityRole: identityContext.identityRole,
      activeCompanyId: identityContext.activeCompanyId,
      activeGroupId: identityContext.activeGroupId,
      activeContext: identityContext.activeContext,
      hasCompletedCompanySetup: identityContext.hasCompletedCompanySetup,
      permissions: identityContext.permissions,
      navigation: getNavigationForPermissions(identityContext.permissions),
    };
  }
}

// user.repository.ts
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { ClientSession, Model } from 'mongoose';
import {
  User,
  type RefreshSessionData,
  type UserDocument,
  TenantMembership,
} from './user.schema.js';

type UserCreate = Pick<User, 'email'> &
  Partial<
    Pick<
      User,
      | 'username'
      | 'password'
      | 'photo'
      | 'passwordHash'
      | 'status'
      | 'memberships'
      | 'avatarAssetId'
      | 'hasCompletedCompanySetup'
    >
  >;

type UserListFilter = Partial<Pick<User, 'username' | 'email' | 'isActive'>>;

type UserUpdate = Partial<
  Pick<
    User,
    | 'username'
    | 'email'
    | 'password'
    | 'photo'
    | 'isActive'
    | 'roles'
    | 'hasCompletedCompanySetup'
  >
>;

@Injectable()
export class UserRepository {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
  ) { }

  create(data: UserCreate): Promise<UserDocument> {
    return this.userModel.create(data);
  }

  findById(id: string, includeDeleted = false): Promise<UserDocument | null> {
    return this.userModel
      .findOne(includeDeleted ? { _id: id } : { _id: id, deletedAt: null })
      .exec();
  }

  findByEmail(
    email: string,
    includeDeleted = false,
    session?: ClientSession,
  ): Promise<UserDocument | null> {
    const query = this.userModel.findOne(
      includeDeleted
        ? { email: email.trim().toLowerCase() }
        : { email: email.trim().toLowerCase(), deletedAt: null },
    );
    return (session ? query.session(session) : query).exec();
  }

  findByEmailWithPasswordResetOtp(
    email: string,
  ): Promise<UserDocument | null> {
    return this.userModel
      .findOne({ email: email.trim().toLowerCase(), deletedAt: null })
      .select(
        '+passwordResetOtpHash +passwordResetOtpExpiresAt +passwordResetOtpAttempts',
      )
      .exec();
  }

  async setPasswordResetOtp(
    userId: string,
    otpHash: string,
    expiresAt: Date,
  ): Promise<boolean> {
    const result = await this.userModel
      .updateOne(
        {
          _id: userId,
          deletedAt: null,
          isActive: true,
          status: 'ACTIVE',
        },
        {
          $set: {
            passwordResetOtpHash: otpHash,
            passwordResetOtpExpiresAt: expiresAt,
            passwordResetOtpAttempts: 0,
          },
        },
      )
      .exec();
    return result.modifiedCount === 1;
  }

  async incrementOtpAttempts(userId: string): Promise<number | null> {
    const user = await this.userModel
      .findOneAndUpdate(
        {
          _id: userId,
          passwordResetOtpHash: { $ne: null },
          passwordResetOtpAttempts: { $lt: 5 },
        },
        { $inc: { passwordResetOtpAttempts: 1 } },
        { new: true },
      )
      .select('+passwordResetOtpAttempts')
      .exec();
    return user?.passwordResetOtpAttempts ?? null;
  }

  async clearPasswordResetOtp(userId: string): Promise<void> {
    await this.userModel
      .updateOne(
        { _id: userId },
        {
          $set: {
            passwordResetOtpHash: null,
            passwordResetOtpExpiresAt: null,
            passwordResetOtpAttempts: 0,
          },
        },
      )
      .exec();
  }

  async updatePasswordAndClearOtp(
    userId: string,
    newPasswordHash: string,
    expectedOtpHash?: string,
  ): Promise<boolean> {
    const result = await this.userModel
      .updateOne(
        {
          _id: userId,
          deletedAt: null,
          ...(expectedOtpHash === undefined
            ? {}
            : {
                passwordResetOtpHash: expectedOtpHash,
                passwordResetOtpExpiresAt: { $gt: new Date() },
                passwordResetOtpAttempts: { $lt: 5 },
              }),
        },
        {
          $set: {
            passwordHash: newPasswordHash,
            password: null,
            passwordResetOtpHash: null,
            passwordResetOtpExpiresAt: null,
            passwordResetOtpAttempts: 0,
          },
        },
      )
      .exec();
    return result.modifiedCount === 1;
  }

  async addRefreshSession(
    id: string,
    session: RefreshSessionData,
  ): Promise<boolean> {
    await this.userModel
      .updateOne(
        { _id: id, deletedAt: null, isActive: true },
        { $pull: { refreshSessions: { expiresAt: { $lte: new Date() }, revokedAt: null } } },
      )
      .exec();

    const result = await this.userModel
      .updateOne(
        { _id: id, deletedAt: null, isActive: true },
        { $push: { refreshSessions: session } },
      )
      .exec();
    return result.modifiedCount === 1;
  }

  findByIdWithRefreshSessions(id: string): Promise<UserDocument | null> {
    return this.userModel
      .findOne({ _id: id, deletedAt: null })
      .select('+refreshSessions')
      .exec();
  }

  async rotateRefreshSession(
    id: string,
    previous: Pick<RefreshSessionData, 'jti' | 'tokenHash'>,
    next: RefreshSessionData,
  ): Promise<boolean> {
    const result = await this.userModel
      .updateOne(
        {
          _id: id,
          deletedAt: null,
          isActive: true,
          refreshSessions: {
            $elemMatch: {
              jti: previous.jti,
              tokenHash: previous.tokenHash,
              expiresAt: { $gt: new Date() },
              revokedAt: null,
            },
          },
        },
        {
          $set: {
            'refreshSessions.$.jti': next.jti,
            'refreshSessions.$.tokenHash': next.tokenHash,
            'refreshSessions.$.expiresAt': next.expiresAt,
            'refreshSessions.$.lastUsedAt': next.lastUsedAt,
            'refreshSessions.$.revokedAt': null,
          },
        },
      )
      .exec();
    return result.modifiedCount === 1;
  }

  async updateRefreshSessionContext(
    id: string,
    jti: string,
    context: Pick<RefreshSessionData, 'activeCompanyId' | 'activeGroupId'>,
  ): Promise<boolean> {
    const result = await this.userModel
      .updateOne(
        {
          _id: id,
          deletedAt: null,
          isActive: true,
          refreshSessions: {
            $elemMatch: {
              jti,
              expiresAt: { $gt: new Date() },
              revokedAt: null,
            },
          },
        },
        {
          $set: {
            'refreshSessions.$.activeCompanyId': context.activeCompanyId ?? null,
            'refreshSessions.$.activeGroupId': context.activeGroupId ?? null,
            'refreshSessions.$.contextVersion': 1,
          },
        },
      )
      .exec();
    return result.matchedCount === 1;
  }

  async revokeRefreshSession(
    id: string,
    session: Pick<RefreshSessionData, 'jti' | 'tokenHash'>,
    revokedAt = new Date(),
  ): Promise<boolean> {
    const result = await this.userModel
      .updateOne(
        {
          _id: id,
          refreshSessions: {
            $elemMatch: {
              jti: session.jti,
              tokenHash: session.tokenHash,
              revokedAt: null,
            },
          },
        },
        {
          $set: {
            'refreshSessions.$.revokedAt': revokedAt,
          },
        },
      )
      .exec();
    return result.modifiedCount === 1;
  }

  async revokeAllRefreshSessions(id: string): Promise<void> {
    await this.userModel
      .updateOne(
        { _id: id, deletedAt: null },
        { $set: { 'refreshSessions.$[session].revokedAt': new Date() } },
        { arrayFilters: [{ 'session.revokedAt': null }] },
      )
      .exec();
  }

  async revokeRefreshSessionByJti(id: string, jti: string): Promise<boolean> {
    const result = await this.userModel
      .updateOne(
        {
          _id: id,
          refreshSessions: {
            $elemMatch: { jti, revokedAt: null },
          },
        },
        { $set: { 'refreshSessions.$.revokedAt': new Date() } },
      )
      .exec();
    return result.modifiedCount === 1;
  }

  update(id: string, changes: UserUpdate): Promise<UserDocument | null> {
    return this.userModel
      .findOneAndUpdate(
        { _id: id, deletedAt: null },
        { $set: changes },
        { new: true, runValidators: true },
      )
      .exec();
  }

  softDelete(id: string): Promise<UserDocument | null> {
    return this.userModel
      .findOneAndUpdate(
        { _id: id, deletedAt: null },
        { $set: { deletedAt: new Date() } },
        { new: true },
      )
      .exec();
  }

  findAll(
    filter: UserListFilter = {},
    includeDeleted = false,
  ): Promise<UserDocument[]> {
    return this.userModel
      .find(includeDeleted ? filter : { ...filter, deletedAt: null })
      .exec();
  }

  async createWithSession(
    data: UserCreate,
    session?: ClientSession,
  ): Promise<UserDocument> {
    const [user] = await this.userModel.create(
      [data],
      session ? { session } : {},
    );
    return user;
  }

  async findByIdWithSession(
    id: string,
    session?: ClientSession,
  ): Promise<UserDocument | null> {
    const query = this.userModel.findById(id);
    return (session ? query.session(session) : query).exec();
  }

  async pushMembershipWithSession(
    id: string,
    membership: TenantMembership,
    session?: ClientSession,
  ): Promise<void> {
    await this.userModel
      .updateOne(
        { _id: id },
        { $push: { memberships: membership } },
        session ? { session } : {},
      )
      .exec();
  }

  async deleteById(id: string, session?: ClientSession): Promise<boolean> {
    const result = await this.userModel
      .deleteOne({ _id: id }, session ? { session } : {})
      .exec();
    return result.deletedCount === 1;
  }

  async addMembershipRoles(
    id: string,
    companyId: string,
    roleIds: string[],
  ): Promise<boolean> {
    const result = await this.userModel
      .updateOne(
        { _id: id, 'memberships.companyId': companyId },
        { $addToSet: { 'memberships.$[membership].roles': { $each: roleIds } } },
        { arrayFilters: [{ 'membership.companyId': companyId }], runValidators: true },
      )
      .exec();
    return result.modifiedCount === 1;
  }

  async replaceMembershipRoles(
    userId: string,
    companyId: string,
    roleIds: string[],
  ): Promise<boolean> {
    const result = await this.userModel
      .updateOne(
        {
          _id: userId,
          deletedAt: null,
          isActive: true,
          status: 'ACTIVE',
          'memberships.companyId': new Types.ObjectId(companyId),
        },
        {
          $set: {
            'memberships.$.roles': roleIds.map(
              (roleId) => new Types.ObjectId(roleId),
            ),
          },
        },
      )
      .exec();
    return result.matchedCount === 1;
  }

  async removeMembershipForCompany(
    userId: string,
    companyId: string,
    session?: ClientSession,
  ): Promise<boolean> {
    const companyObjectId = new Types.ObjectId(companyId);
    const result = await this.userModel
      .updateOne(
        {
          _id: new Types.ObjectId(userId),
          deletedAt: null,
          'memberships.companyId': companyObjectId,
        },
        { $pull: { memberships: { companyId: companyObjectId } } },
        session ? { session } : {},
      )
      .exec();
    return result.modifiedCount === 1;
  }

  async updateById(
    id: string,
    changes: Partial<Pick<User, 'passwordHash' | 'status' | 'hasCompletedCompanySetup'>>,
  ): Promise<UserDocument | null> {
    return this.userModel
      .findByIdAndUpdate(id, { $set: changes }, { new: true, runValidators: true })
      .exec();
  }
}

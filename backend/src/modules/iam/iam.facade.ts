import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import type { ClientSession } from 'mongoose';
import bcrypt from 'bcryptjs';
import type { UserDocument } from '../../user/user.schema.js';
import { UserRepository } from '../../user/user.repository.js';
import { OrganizationFacadeService } from '../organization/organization.facade.js';
import { RoleRepository } from './role.repository.js';

export interface EmployeeInviteMembership {
  companyId: Types.ObjectId;
  groupId: Types.ObjectId | null;
  roleIds: Types.ObjectId[];
}

@Injectable()
export class IamFacadeService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly roleRepository: RoleRepository,
    private readonly organizationFacade: OrganizationFacadeService,
  ) {}

  findById(userId: string): Promise<UserDocument | null> {
    return this.userRepository.findById(userId);
  }

  async findOrCreateInvited(
    email: string,
    membership: EmployeeInviteMembership,
    session?: ClientSession,
  ): Promise<UserDocument> {
    const normalizedEmail = email.trim().toLowerCase();
    let user = await this.userRepository.findByEmail(normalizedEmail, false, session);
    if (!user) {
      user = await this.userRepository.createWithSession(
        {
          email: normalizedEmail,
          password: '',
          passwordHash: null,
          status: 'INVITED',
          memberships: [{
            companyId: membership.companyId,
            groupId: membership.groupId,
            accountType: 'STAFF',
            roles: membership.roleIds,
          }],
        },
        session,
      );
    } else if (!user.memberships?.some((item) =>
      item.companyId.toString() === membership.companyId.toString(),
    )) {
      await this.userRepository.pushMembershipWithSession(
        user.id,
        {
          companyId: membership.companyId,
          groupId: membership.groupId,
          accountType: 'STAFF',
          roles: membership.roleIds,
        },
        session,
      );
      user = await this.userRepository.findByIdWithSession(user.id, session);
    }
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async setMembershipRoles(
    userId: string,
    companyId: string,
    roleIds: string[],
  ): Promise<boolean> {
    const uniqueRoleIds = [...new Set(roleIds)];
    const roles = await this.roleRepository.findByCompanyAndIds(
      companyId,
      uniqueRoleIds.map((id) => new Types.ObjectId(id)),
    );
    if (roles.length !== uniqueRoleIds.length) {
      throw new BadRequestException(
        'Every selected role must belong to the target company',
      );
    }
    return this.userRepository.replaceMembershipRoles(
      userId,
      companyId,
      uniqueRoleIds,
    );
  }

  removeMembershipForCompany(
    userId: string,
    companyId: string,
    session?: ClientSession,
  ): Promise<boolean> {
    return this.userRepository.removeMembershipForCompany(
      userId,
      companyId,
      session,
    );
  }

  async acceptInvite(
    userId: string,
    password: string,
  ): Promise<UserDocument | null> {
    const passwordHash = await bcrypt.hash(password, 12);
    return this.userRepository.updateById(userId, {
      passwordHash,
      status: 'ACTIVE',
    });
  }

  async getMembershipRolePermissions(
    userId: string,
    companyId: string,
  ): Promise<{ accountType: 'OWNER' | 'STAFF'; permissions: string[] }> {
    const user = await this.userRepository.findById(userId);
    if (!user) return { accountType: 'STAFF', permissions: [] };
    if (
      await this.organizationFacade.isOwnerOfCompanyScope(userId, companyId)
    ) {
      return { accountType: 'OWNER', permissions: ['*'] };
    }
    const membership = user?.memberships?.find((item) =>
      item.companyId.toString() === companyId,
    );
    if (!membership) return { accountType: 'STAFF', permissions: [] };
    if (membership.accountType === 'OWNER') {
      return { accountType: 'OWNER', permissions: ['*'] };
    }
    const roles = await this.roleRepository.findByIds(membership.roles);
    return {
      accountType: 'STAFF',
      permissions: [...new Set(roles.flatMap((role) => role.permissions))],
    };
  }
}

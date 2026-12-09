import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { HrService } from '../modules/hr/hr.service.js';
import { IamFacadeService } from '../modules/iam/iam.facade.js';
import { OrganizationFacadeService } from '../modules/organization/organization.facade.js';
import type { UserDocument } from '../user/user.schema.js';
import type { UserIdentityContext } from './types.js';

@Injectable()
export class IdentityContextService {
  constructor(
    private readonly iamFacade: IamFacadeService,
    private readonly organizationFacade: OrganizationFacadeService,
    private readonly hrService: HrService,
  ) {}

  async resolve(
    user: UserDocument,
    activeCompanyId?: string | null,
    activeGroupId?: string | null,
  ): Promise<UserIdentityContext> {
    const memberships = user.memberships ?? [];
    const hasOwnerMembership = memberships.some(
      (membership) => membership.accountType === 'OWNER',
    );
    const hasConfiguredOwnerMembership = memberships.some(
      (membership) =>
        membership.accountType === 'OWNER' && membership.companyId != null,
    );
    const companyId = activeCompanyId || null;
    const groupId = activeGroupId || null;
    if (companyId && groupId) {
      throw new BadRequestException(
        'An active context cannot be both a group and a company',
      );
    }
    const membership = companyId
      ? memberships.find(
          (item) => item.companyId.toString() === companyId,
        )
      : undefined;
    const company = companyId
      ? await this.organizationFacade.findActiveCompany(companyId)
      : null;
    if (companyId && !company) {
      throw new ForbiddenException('Active company is unavailable');
    }

    let activeGroup: Awaited<
      ReturnType<OrganizationFacadeService['findOwnedActiveGroup']>
    > = null;
    if (groupId) {
      activeGroup = await this.organizationFacade.findOwnedActiveGroup(
        user.id,
        groupId,
      );
      if (!activeGroup) {
        throw new ForbiddenException('User does not own the active group');
      }
    }

    let isSuperAdmin: boolean;
    if (groupId) {
      isSuperAdmin = true;
    } else if (companyId) {
      isSuperAdmin =
        membership?.accountType === 'OWNER' ||
        (await this.organizationFacade.isOwnerOfCompanyScope(
          user.id,
          companyId,
        ));
      if (!isSuperAdmin && !membership) {
        throw new ForbiddenException(
          'User does not belong to the active company',
        );
      }
    } else {
      isSuperAdmin =
        hasOwnerMembership ||
        memberships.length === 0 ||
        (await this.organizationFacade.hasOwnedActiveOrganization(user.id));
    }

    let identityRole: UserIdentityContext['identityRole'];
    let permissions: string[] = [];
    let activeContext: UserIdentityContext['activeContext'] = null;
    if (isSuperAdmin) {
      identityRole = 'SUPER_ADMIN';
      permissions = ['*'];
      if (groupId && activeGroup) {
        activeContext = {
          type: 'group',
          groupId,
          companyId: null,
          name: activeGroup.name,
        };
      }
    } else {
      const designation =
        companyId && membership
          ? await this.hrService.getDesignation(user.id, companyId)
          : null;
      const hasAssignedRoles = (membership?.roles.length ?? 0) > 0;
      identityRole =
        hasAssignedRoles || designation?.trim().toUpperCase() === 'MANAGER'
          ? 'ADMIN'
          : 'EMPLOYEE';
      if (companyId && membership) {
        permissions = (
          await this.iamFacade.getMembershipRolePermissions(user.id, companyId)
        ).permissions;
      }
    }
    if (companyId && company) {
      activeContext = {
        type: 'company',
        groupId: company.groupId?.toString() ?? null,
        companyId,
        name: company.name,
      };
    }

    const hasCompletedCompanySetup =
      identityRole !== 'SUPER_ADMIN' ||
      hasConfiguredOwnerMembership ||
      (await this.organizationFacade.hasOwnedActiveCompany(user.id));

    return {
      identityRole,
      activeCompanyId: companyId,
      activeGroupId: groupId,
      activeContext,
      hasCompletedCompanySetup,
      permissions,
      accountType: identityRole === 'SUPER_ADMIN' ? 'OWNER' : 'STAFF',
    };
  }
}

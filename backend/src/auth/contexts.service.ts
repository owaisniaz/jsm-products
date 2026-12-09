import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UserRepository } from '../user/user.repository.js';
import { OrganizationFacadeService } from '../modules/organization/organization.facade.js';
import { IdentityContextService } from './identity-context.service.js';
import { AuthSessionService } from './auth-session.service.js';
import type { ActiveOrganizationContext } from './types.js';
import type { ContextSwitchDto } from './contexts.dto.js';

export interface ContextCompanyOption {
  id: string;
  name: string;
  code: string;
}

export interface ContextGroupOption {
  id: string;
  name: string;
  companies: ContextCompanyOption[];
}

export interface ContextListResponse {
  activeContext: ActiveOrganizationContext | null;
  groups: ContextGroupOption[];
  standaloneCompanies: ContextCompanyOption[];
}

@Injectable()
export class ContextsService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly organizationFacade: OrganizationFacadeService,
    private readonly identityContextService: IdentityContextService,
    private readonly authSessionService: AuthSessionService,
  ) {}

  async list(
    userId: string,
    activeCompanyId?: string | null,
    activeGroupId?: string | null,
  ): Promise<ContextListResponse> {
    const [groups, companies] = await Promise.all([
      this.organizationFacade.listOwnedActiveGroups(userId),
      this.organizationFacade.listOwnedActiveCompanies(userId),
    ]);
    const companiesByGroup = new Map<string, ContextCompanyOption[]>();
    for (const company of companies) {
      if (!company.groupId) continue;
      const groupId = company.groupId.toString();
      const existing = companiesByGroup.get(groupId) ?? [];
      existing.push({
        id: company.id,
        name: company.name,
        code: company.companyCode,
      });
      companiesByGroup.set(groupId, existing);
    }

    const groupOptions = groups.map((group) => ({
      id: group.id,
      name: group.name,
      companies: companiesByGroup.get(group.id) ?? [],
    }));
    const groupsById = new Map(groupOptions.map((group) => [group.id, group]));
    let activeContext: ActiveOrganizationContext | null = null;
    if (activeGroupId) {
      const group = groupsById.get(activeGroupId);
      if (group) {
        activeContext = {
          type: 'group',
          groupId: group.id,
          companyId: null,
          name: group.name,
        };
      }
    } else if (activeCompanyId) {
      const company = companies.find(
        (candidate) => candidate.id === activeCompanyId,
      );
      if (company) {
        activeContext = {
          type: 'company',
          groupId: company.groupId?.toString() ?? null,
          companyId: company.id,
          name: company.name,
        };
      }
    }

    return {
      activeContext,
      groups: groupOptions,
      standaloneCompanies: companies
        .filter((company) => company.groupId === null)
        .map((company) => ({
          id: company.id,
          name: company.name,
          code: company.companyCode,
        })),
    };
  }

  async switch(
    userId: string,
    sessionId: string,
    body: ContextSwitchDto,
  ): Promise<{ activeContext: ActiveOrganizationContext; accessToken: string }> {
    const user = await this.userRepository.findById(userId);
    if (!user || !user.isActive || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('User not found');
    }

    let activeCompanyId: string | null = null;
    let activeGroupId: string | null = null;
    if (body.type === 'group') {
      if (!body.groupId || body.companyId !== undefined) {
        throw new BadRequestException(
          'A group ID is required and company ID is not allowed for group context',
        );
      }
      const group = await this.organizationFacade.findOwnedActiveGroup(
        userId,
        body.groupId,
      );
      if (!group) {
        throw new ForbiddenException('The selected group is not accessible');
      }
      activeGroupId = group.id;
    } else {
      if (!body.companyId) {
        throw new BadRequestException('A company ID is required');
      }
      const company = await this.organizationFacade.findOwnedActiveCompany(
        userId,
        body.companyId,
      );
      if (!company) {
        throw new ForbiddenException('The selected company is not accessible');
      }
      const actualGroupId = company.groupId?.toString() ?? null;
      if (
        body.groupId !== undefined &&
        body.groupId !== actualGroupId
      ) {
        throw new BadRequestException(
          'The selected company does not belong to the selected group',
        );
      }
      activeCompanyId = company.id;
    }

    const identityContext = await this.identityContextService.resolve(
      user,
      activeCompanyId,
      activeGroupId,
    );
    if (!identityContext.activeContext) {
      throw new BadRequestException('Unable to resolve the selected context');
    }

    const session = await this.authSessionService.switchContext(
      userId,
      sessionId,
      identityContext,
    );
    const activeContext = session.user.activeContext;
    if (!activeContext) {
      throw new BadRequestException('Unable to resolve the selected context');
    }
    return {
      activeContext,
      accessToken: session.accessToken,
    };
  }
}

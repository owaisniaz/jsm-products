import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { UserRepository } from '../user/user.repository.js';
import type { OrganizationFacadeService } from '../modules/organization/organization.facade.js';
import type { IdentityContextService } from './identity-context.service.js';
import type { AuthSessionService } from './auth-session.service.js';
import { ContextsService } from './contexts.service.js';

describe('ContextsService', () => {
  const userRepository = {
    findById: vi.fn(),
  };
  const organizationFacade = {
    listOwnedActiveGroups: vi.fn(),
    listOwnedActiveCompanies: vi.fn(),
    findOwnedActiveGroup: vi.fn(),
    findOwnedActiveCompany: vi.fn(),
  };
  const identityContextService = {
    resolve: vi.fn(),
  };
  const authSessionService = {
    switchContext: vi.fn(),
  };
  const service = new ContextsService(
    userRepository as unknown as UserRepository,
    organizationFacade as unknown as OrganizationFacadeService,
    identityContextService as unknown as IdentityContextService,
    authSessionService as unknown as AuthSessionService,
  );
  const group = { id: 'group-1', name: 'Umbrella' };
  const secondGroup = { id: 'group-2', name: 'Second Umbrella' };
  const groupedCompany = {
    id: 'company-1',
    name: 'Acme',
    companyCode: 'ACME',
    groupId: 'group-1',
  };
  const standaloneCompany = {
    id: 'company-2',
    name: 'Solo',
    companyCode: 'SOLO',
    groupId: null,
  };
  const ownerUser = {
    id: 'owner-1',
    isActive: true,
    status: 'ACTIVE',
    memberships: [],
  };

  beforeEach(() => {
    userRepository.findById.mockReset().mockResolvedValue(ownerUser);
    organizationFacade.listOwnedActiveGroups
      .mockReset()
      .mockResolvedValue([group]);
    organizationFacade.listOwnedActiveCompanies
      .mockReset()
      .mockResolvedValue([groupedCompany, standaloneCompany]);
    organizationFacade.findOwnedActiveGroup
      .mockReset()
      .mockResolvedValue(group);
    organizationFacade.findOwnedActiveCompany
      .mockReset()
      .mockResolvedValue(groupedCompany);
    identityContextService.resolve.mockReset().mockImplementation(
      async (_user, activeCompanyId, activeGroupId) => ({
        identityRole: 'SUPER_ADMIN',
        activeCompanyId: activeCompanyId ?? null,
        activeGroupId: activeGroupId ?? null,
        activeContext: activeGroupId
          ? { type: 'group', groupId: activeGroupId, companyId: null, name: group.name }
          : {
              type: 'company',
              groupId: groupedCompany.groupId,
              companyId: activeCompanyId,
              name: groupedCompany.name,
            },
        hasCompletedCompanySetup: true,
        permissions: ['*'],
        accountType: 'OWNER',
      }),
    );
    authSessionService.switchContext.mockReset().mockImplementation(
      async (_userId, _sessionId, context) => ({
        user: { activeContext: context.activeContext },
        accessToken: 'access-token',
      }),
    );
  });

  it('lists only owner-scoped groups and companies, with standalone companies separate', async () => {
    await expect(service.list('owner-1', 'company-1')).resolves.toEqual({
      activeContext: {
        type: 'company',
        groupId: 'group-1',
        companyId: 'company-1',
        name: 'Acme',
      },
      groups: [
        {
          id: 'group-1',
          name: 'Umbrella',
          companies: [{ id: 'company-1', name: 'Acme', code: 'ACME' }],
        },
      ],
      standaloneCompanies: [{ id: 'company-2', name: 'Solo', code: 'SOLO' }],
    });
    expect(organizationFacade.listOwnedActiveGroups).toHaveBeenCalledWith(
      'owner-1',
    );
    expect(organizationFacade.listOwnedActiveCompanies).toHaveBeenCalledWith(
      'owner-1',
    );
  });

  it('switches between a group and a company as distinct persisted contexts', async () => {
    organizationFacade.findOwnedActiveGroup
      .mockResolvedValueOnce(group)
      .mockResolvedValueOnce(secondGroup);
    await expect(
      service.switch('owner-1', 'session-1', {
        type: 'group',
        groupId: 'group-1',
      }),
    ).resolves.toMatchObject({
      activeContext: {
        type: 'group',
        groupId: 'group-1',
        companyId: null,
      },
    });
    identityContextService.resolve.mockResolvedValueOnce({
      identityRole: 'SUPER_ADMIN',
      activeCompanyId: null,
      activeGroupId: 'group-2',
      activeContext: {
        type: 'group',
        groupId: 'group-2',
        companyId: null,
        name: 'Second Umbrella',
      },
      hasCompletedCompanySetup: true,
      permissions: ['*'],
      accountType: 'OWNER',
    });
    await expect(
      service.switch('owner-1', 'session-1', {
        type: 'group',
        groupId: 'group-2',
      }),
    ).resolves.toMatchObject({
      activeContext: { type: 'group', groupId: 'group-2', companyId: null },
    });
    expect(authSessionService.switchContext).toHaveBeenCalledWith(
      'owner-1',
      'session-1',
      expect.objectContaining({
        activeGroupId: 'group-2',
        activeCompanyId: null,
      }),
    );

    await service.switch('owner-1', 'session-1', {
      type: 'company',
      groupId: 'group-1',
      companyId: 'company-1',
    });
    expect(authSessionService.switchContext).toHaveBeenLastCalledWith(
      'owner-1',
      'session-1',
      expect.objectContaining({
        activeGroupId: null,
        activeCompanyId: 'company-1',
      }),
    );
  });

  it('allows a standalone company to be selected without a group', async () => {
    organizationFacade.findOwnedActiveCompany.mockResolvedValueOnce(
      standaloneCompany,
    );
    identityContextService.resolve.mockResolvedValueOnce({
      identityRole: 'SUPER_ADMIN',
      activeCompanyId: 'company-2',
      activeGroupId: null,
      activeContext: {
        type: 'company',
        groupId: null,
        companyId: 'company-2',
        name: 'Solo',
      },
      hasCompletedCompanySetup: true,
      permissions: ['*'],
      accountType: 'OWNER',
    });

    await expect(
      service.switch('owner-1', 'session-1', {
        type: 'company',
        groupId: null,
        companyId: 'company-2',
      }),
    ).resolves.toMatchObject({
      activeContext: { type: 'company', groupId: null, companyId: 'company-2' },
    });
  });

  it('rejects unauthorized groups and companies and rejects mismatched company group IDs', async () => {
    await expect(
      service.switch('owner-1', 'session-1', {
        type: 'group',
        groupId: 'group-1',
        companyId: 'company-1',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    organizationFacade.findOwnedActiveGroup.mockResolvedValueOnce(null);
    await expect(
      service.switch('owner-1', 'session-1', {
        type: 'group',
        groupId: 'not-owned',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    organizationFacade.findOwnedActiveCompany.mockResolvedValueOnce(null);
    await expect(
      service.switch('owner-1', 'session-1', {
        type: 'company',
        companyId: 'not-owned',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    await expect(
      service.switch('owner-1', 'session-1', {
        type: 'company',
        groupId: 'other-group',
        companyId: 'company-1',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

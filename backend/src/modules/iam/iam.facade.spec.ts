import { BadRequestException } from '@nestjs/common';
import type { UserRepository } from '../../user/user.repository.js';
import type { OrganizationFacadeService } from '../organization/organization.facade.js';
import type { RoleRepository } from './role.repository.js';
import { IamFacadeService } from './iam.facade.js';

describe('IamFacadeService membership roles', () => {
  const userRepository = {
    findById: vi.fn(),
    replaceMembershipRoles: vi.fn(),
  };
  const roleRepository = {
    findByCompanyAndIds: vi.fn(),
    findByIds: vi.fn(),
  };
  const organizationFacade = {
    isOwnerOfCompanyScope: vi.fn(),
  };
  const service = new IamFacadeService(
    userRepository as unknown as UserRepository,
    roleRepository as unknown as RoleRepository,
    organizationFacade as unknown as OrganizationFacadeService,
  );

  beforeEach(() => {
    userRepository.findById.mockReset().mockResolvedValue({
      memberships: [],
    });
    userRepository.replaceMembershipRoles.mockReset().mockResolvedValue(true);
    roleRepository.findByCompanyAndIds.mockReset().mockResolvedValue([]);
    roleRepository.findByIds.mockReset().mockResolvedValue([]);
    organizationFacade.isOwnerOfCompanyScope.mockReset().mockResolvedValue(false);
  });

  it('resolves company owners to wildcard permissions without an IAM role', async () => {
    organizationFacade.isOwnerOfCompanyScope.mockResolvedValue(true);

    await expect(
      service.getMembershipRolePermissions('owner-id', 'company-id'),
    ).resolves.toEqual({
      accountType: 'OWNER',
      permissions: ['*'],
    });
  });

  it('keeps staff permissions limited to the assigned company roles', async () => {
    userRepository.findById.mockResolvedValue({
      memberships: [{
        companyId: 'company-id',
        accountType: 'STAFF',
        roles: ['role-id'],
      }],
    });
    roleRepository.findByIds.mockResolvedValue([
      { permissions: ['employee:read'] },
    ]);

    await expect(
      service.getMembershipRolePermissions('staff-id', 'company-id'),
    ).resolves.toEqual({
      accountType: 'STAFF',
      permissions: ['employee:read'],
    });
  });

  it('rejects role IDs that are not assigned to the requested company', async () => {
    await expect(
      service.setMembershipRoles('user-id', 'company-id', [
        '507f1f77bcf86cd799439011',
      ]),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(userRepository.replaceMembershipRoles).not.toHaveBeenCalled();
  });

  it('replaces only the target membership roles after company validation', async () => {
    roleRepository.findByCompanyAndIds.mockResolvedValue([
      { id: '507f1f77bcf86cd799439011' },
    ]);

    await expect(
      service.setMembershipRoles('user-id', 'company-id', [
        '507f1f77bcf86cd799439011',
      ]),
    ).resolves.toBe(true);
    expect(userRepository.replaceMembershipRoles).toHaveBeenCalledWith(
      'user-id',
      'company-id',
      ['507f1f77bcf86cd799439011'],
    );
  });
});

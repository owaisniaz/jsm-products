import { ForbiddenException } from '@nestjs/common';
import { HrService } from './hr.service.js';
import type { OrganizationFacadeService } from '../organization/organization.facade.js';
import type { EmployeeRepository } from './employee.repository.js';

describe('HrService role management', () => {
  it('does not allow a Super Admin to update roles outside owned companies', async () => {
    const organizationFacade = {
      findOwnedActiveCompany: vi.fn().mockResolvedValue(null),
    };
    const employeeRepository = {
      findByIdInCompany: vi.fn(),
    };
    const service = new HrService(
      {} as never,
      {} as never,
      organizationFacade as unknown as OrganizationFacadeService,
      {} as never,
      employeeRepository as unknown as EmployeeRepository,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.promote('owner-id', 'employee-id', {
        companyId: 'company-id',
        roleIds: ['role-id'],
      } as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(organizationFacade.findOwnedActiveCompany).toHaveBeenCalledWith(
      'owner-id',
      'company-id',
    );
    expect(employeeRepository.findByIdInCompany).not.toHaveBeenCalled();
  });

  it('requires an administrator-selected mapping for legacy leave balances', async () => {
    const employeeId = '507f1f77bcf86cd799439011';
    const companyId = '507f1f77bcf86cd799439012';
    const employeeRepository = {
      findByIdInCompany: vi.fn().mockResolvedValue({
        leaves: { annual: 5, paid: 3, bonus: 1 },
        legacyLeavesReviewedAt: null,
      }),
      reviewLegacyLeaveBalances: vi.fn().mockResolvedValue({
        leaveBalances: { annual: 4, casual: 2, sick: 1 },
      }),
    };
    const service = new HrService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      employeeRepository as unknown as EmployeeRepository,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    const reviewedBalances = { annual: 4, casual: 2, sick: 1 };

    await service.reviewLegacyLeaveBalances(
      '507f1f77bcf86cd799439013',
      companyId,
      employeeId,
      reviewedBalances,
    );

    expect(employeeRepository.reviewLegacyLeaveBalances).toHaveBeenCalledWith(
      employeeId,
      companyId,
      '507f1f77bcf86cd799439013',
      reviewedBalances,
    );
  });
});

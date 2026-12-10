import { ConflictException, ForbiddenException } from '@nestjs/common';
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

  describe('HrService employee deactivation', () => {
    it('deactivates the record and revokes only the target company membership transactionally', async () => {
      const employeeId = '507f1f77bcf86cd799439011';
      const companyId = '507f1f77bcf86cd799439012';
      const userId = '507f1f77bcf86cd799439013';
      const session = {
        withTransaction: vi.fn(async (work: () => Promise<unknown>) => work()),
        endSession: vi.fn(),
      };
      const connection = {
        startSession: vi.fn().mockResolvedValue(session),
      };
      const employee = { userId: { toString: () => userId } };
      const employeeRepository = {
        findByIdInCompany: vi.fn().mockResolvedValue(employee),
        deactivateInCompany: vi.fn().mockResolvedValue({ id: employeeId }),
      };
      const organizationFacade = {
        isOwnerOfCompanyScope: vi.fn().mockResolvedValue(false),
      };
      const iamFacade = {
        removeMembershipForCompany: vi.fn().mockResolvedValue(true),
      };
      const service = new HrService(
        connection as never,
        iamFacade as never,
        organizationFacade as never,
        {} as never,
        employeeRepository as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
      );

      await expect(
        service.deactivateEmployee(companyId, employeeId),
      ).resolves.toEqual({ id: employeeId });
      expect(employeeRepository.deactivateInCompany).toHaveBeenCalledWith(
        employeeId,
        companyId,
        session,
      );
      expect(iamFacade.removeMembershipForCompany).toHaveBeenCalledWith(
        userId,
        companyId,
        session,
      );
      expect(session.endSession).toHaveBeenCalled();
    });

    it('does not deactivate a company owner', async () => {
      const employeeId = '507f1f77bcf86cd799439011';
      const companyId = '507f1f77bcf86cd799439012';
      const employeeRepository = {
        findByIdInCompany: vi.fn().mockResolvedValue({
          userId: { toString: () => '507f1f77bcf86cd799439013' },
        }),
        deactivateInCompany: vi.fn(),
      };
      const organizationFacade = {
        isOwnerOfCompanyScope: vi.fn().mockResolvedValue(true),
      };
      const service = new HrService(
        {} as never,
        {} as never,
        organizationFacade as never,
        {} as never,
        employeeRepository as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
      );

      await expect(
        service.deactivateEmployee(companyId, employeeId),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(employeeRepository.deactivateInCompany).not.toHaveBeenCalled();
    });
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

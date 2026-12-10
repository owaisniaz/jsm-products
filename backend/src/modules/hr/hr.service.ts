import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConnection } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { Connection } from 'mongoose';
import { IamFacadeService } from '../iam/iam.facade.js';
import { OrganizationFacadeService } from '../organization/organization.facade.js';
import { TokenService } from '../../auth/token.service.js';
import { EmployeeRepository } from './employee.repository.js';
import { HrShiftRepository } from './hr-shift.repository.js';
import { AttendanceRepository } from './attendance.repository.js';
import { MediaFacadeService } from '../media/media-facade.service.js';
import type {
  CreateEmployeeDto,
  PromoteEmployeeDto,
  ReviewLegacyLeaveBalancesDto,
  UpdateEmployeeDto,
} from './hr.schemas.js';
import { EmployeeInvitedEvent } from './employee-invite.event.js';
import { runInTransaction } from '../../common/database/transaction.helper.js';
import { CompanyHrPolicyRepository } from './company-hr-policy.repository.js';
import type { EmployeeUpdateData } from './employee.repository.js';

@Injectable()
export class HrService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly iamFacade: IamFacadeService,
    private readonly organizationFacade: OrganizationFacadeService,
    private readonly policyRepository: CompanyHrPolicyRepository,
    private readonly employeeRepository: EmployeeRepository,
    private readonly shiftRepository: HrShiftRepository,
    private readonly attendanceRepository: AttendanceRepository,
    private readonly mediaFacade: MediaFacadeService,
    private readonly tokenService: TokenService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async createEmployee(
    actorUserId: string,
    activeCompanyId: string,
    data: CreateEmployeeDto,
  ): Promise<{ id: string }> {
    if (data.shiftId) {
      const shift = await this.shiftRepository.findByIdInCompany(
        data.shiftId,
        activeCompanyId,
      );
      if (!shift || !shift.isActive) {
        throw new NotFoundException('Active shift not found in company');
      }
    }
    if (
      data.reportingManagerId &&
      !(await this.employeeRepository.findByIdInCompany(
        data.reportingManagerId,
        activeCompanyId,
      ))
    ) {
      throw new NotFoundException('Reporting manager not found in company');
    }
    const company = await this.organizationFacade.findCompanyForTenant(activeCompanyId);
    if (!company) throw new NotFoundException('Active company not found');
    const policy = await this.policyRepository.upsert(activeCompanyId, {});
    const joiningDate = data.joiningDate ?? new Date();
    const employmentType = data.employmentType ?? 'PROBATION';
    const probationEndDate =
      employmentType === 'PROBATION'
        ? new Date(
            joiningDate.getTime() +
              policy.defaultProbationDays * 86_400_000,
          )
        : null;
    const overrides = {
      workingDaysPerMonth:
        data.policyOverrides?.workingDaysPerMonth ?? null,
      annual: data.policyOverrides?.annual ?? null,
      casual: data.policyOverrides?.casual ?? null,
      sick: data.policyOverrides?.sick ?? null,
    };
    const defaultQuota = (
      field: 'annual' | 'casual' | 'sick',
    ): number => overrides[field] ?? policy.defaultQuotas[field];
    const leaveBalances = {
      annual:
        employmentType === 'PROBATION'
          ? 0
          : defaultQuota('annual'),
      casual:
        employmentType === 'PROBATION' &&
        !policy.allowCasualLeaveInProbation
          ? 0
          : defaultQuota('casual'),
      sick:
        employmentType === 'PROBATION' && !policy.allowSickLeaveInProbation
          ? 0
          : defaultQuota('sick'),
      unpaidTaken: 0,
    };

    if (data.pictureAssetId) {
      await this.mediaFacade.commitAsset(
        data.pictureAssetId,
        actorUserId,
        undefined,
        activeCompanyId,
      );
    }

    const { employee, inviteToken } = await runInTransaction(
      this.connection,
      async (session) => {
      const user = await this.iamFacade.findOrCreateInvited(
        data.email,
        {
          companyId: company._id,
          groupId: company.groupId,
          roleIds: data.roleIds.map((id) => new Types.ObjectId(id)),
        },
        session,
      );
      const createdEmployee = await this.employeeRepository.create({
        userId: user._id,
        companyId: company._id,
        employeeCode: data.employeeCode,
        fullName: data.fullName,
        nic: data.nic,
        phoneNumber: data.phoneNumber,
        dateOfBirth: data.dateOfBirth,
        department: data.department ?? null,
        shiftId: data.shiftId ? new Types.ObjectId(data.shiftId) : null,
        employmentType,
        joiningDate,
        probationEndDate,
        compensation: {
          monthlySalary: data.compensation?.monthlySalary ?? 0,
          dailyWageRate: data.compensation?.dailyWageRate ?? 0,
          overtimeEnabled: data.compensation?.overtimeEnabled ?? false,
          overtimeRateType:
            data.compensation?.overtimeRateType ?? 'MULTIPLIER',
          overtimeRateValue: data.compensation?.overtimeRateValue ?? null,
        },
        policyOverrides: overrides,
        leaveBalances,
        ...(data.pictureAssetId !== undefined && {
          pictureAssetId: new Types.ObjectId(data.pictureAssetId),
        }),
        ...(data.designation !== undefined && { designation: data.designation }),
        ...(data.reportingManagerId
          ? { reportingManagerId: new Types.ObjectId(data.reportingManagerId) }
          : {}),
      }, session);
      const inviteToken = await this.tokenService.signInvite({
        userId: user.id,
        companyId: company.id,
        companyCode: company.companyCode,
      });
      return { employee: createdEmployee, inviteToken };
    });
    this.eventEmitter.emit(
      'employee.invited',
      new EmployeeInvitedEvent(data.email, inviteToken, company.companyCode),
    );
    return { id: employee.id };
  }

  async updateEmployee(
    actorUserId: string,
    companyId: string,
    employeeId: string,
    data: UpdateEmployeeDto,
  ) {
    if (!Types.ObjectId.isValid(employeeId)) {
      throw new NotFoundException('Employee not found in company');
    }
    const currentEmployee = await this.employeeRepository.findByIdInCompany(
      employeeId,
      companyId,
    );
    if (!currentEmployee) throw new NotFoundException('Employee not found in company');
    if (
      data.reportingManagerId &&
      !(await this.employeeRepository.findByIdInCompany(
        data.reportingManagerId,
        companyId,
      ))
    ) {
      throw new NotFoundException('Reporting manager not found in company');
    }
    if (data.shiftId) {
      const shift = await this.shiftRepository.findByIdInCompany(
        data.shiftId,
        companyId,
      );
      if (!shift || !shift.isActive) {
        throw new NotFoundException('Active shift not found in company');
      }
    }
    if (data.pictureAssetId) {
      await this.mediaFacade.commitAsset(
        data.pictureAssetId,
        actorUserId,
        undefined,
        companyId,
      );
    }
    const {
      reportingManagerId,
      shiftId,
      pictureAssetId,
      ...otherUpdates
    } = data;
    const update: EmployeeUpdateData = {
      ...otherUpdates,
      ...(reportingManagerId !== undefined && {
        reportingManagerId: reportingManagerId
          ? new Types.ObjectId(reportingManagerId)
          : null,
      }),
      ...(shiftId !== undefined && {
        shiftId: shiftId ? new Types.ObjectId(shiftId) : null,
      }),
      ...(pictureAssetId !== undefined && {
        pictureAssetId: pictureAssetId
          ? new Types.ObjectId(pictureAssetId)
          : null,
      }),
    };
    const employee = await this.employeeRepository.updateInCompany(
      employeeId,
      companyId,
      update,
    );
    if (!employee) throw new NotFoundException('Employee not found in company');
    return employee;
  }

  async deactivateEmployee(companyId: string, employeeId: string) {
    if (!Types.ObjectId.isValid(employeeId)) {
      throw new NotFoundException('Employee not found in company');
    }
    const employee = await this.employeeRepository.findByIdInCompany(
      employeeId,
      companyId,
    );
    if (!employee) throw new NotFoundException('Employee not found in company');
    if (
      await this.organizationFacade.isOwnerOfCompanyScope(
        employee.userId.toString(),
        companyId,
      )
    ) {
      throw new ConflictException(
        'Company owners cannot be deactivated as employees',
      );
    }

    return runInTransaction(this.connection, async (session) => {
      const deactivated = await this.employeeRepository.deactivateInCompany(
        employeeId,
        companyId,
        session,
      );
      if (!deactivated) {
        throw new NotFoundException('Employee not found in company');
      }
      const membershipRemoved = await this.iamFacade.removeMembershipForCompany(
        employee.userId.toString(),
        companyId,
        session,
      );
      if (!membershipRemoved) {
        throw new ConflictException(
          'Employee company access could not be revoked',
        );
      }
      return deactivated;
    });
  }

  async reviewLegacyLeaveBalances(
    reviewerId: string,
    companyId: string,
    employeeId: string,
    data: ReviewLegacyLeaveBalancesDto,
  ) {
    if (!Types.ObjectId.isValid(employeeId)) {
      throw new NotFoundException('Employee not found in company');
    }
    const employee = await this.employeeRepository.findByIdInCompany(
      employeeId,
      companyId,
    );
    if (!employee) throw new NotFoundException('Employee not found in company');
    if (!employee.leaves) {
      throw new NotFoundException('Employee has no legacy leave balance to review');
    }
    if (employee.legacyLeavesReviewedAt) {
      throw new ConflictException('Legacy leave balances have already been reviewed');
    }
    const updated = await this.employeeRepository.reviewLegacyLeaveBalances(
      employeeId,
      companyId,
      reviewerId,
      data,
    );
    if (!updated) {
      throw new ConflictException('Legacy leave balances have already been reviewed');
    }
    return updated;
  }

  async getMe(userId: string, companyId: string) {
    const employee = await this.employeeRepository.findByUserAndCompany(userId, companyId);
    if (!employee) throw new NotFoundException('Employee profile not found');
    const attendance = await this.attendanceRepository.recent(companyId, employee.id);
    return { employee, attendance };
  }

  async getDesignation(
    userId: string,
    companyId: string,
  ): Promise<string | null> {
    const employee = await this.employeeRepository.findByUserAndCompany(
      userId,
      companyId,
    );
    return employee?.designation ?? null;
  }

  async promote(
    actorUserId: string,
    employeeId: string,
    data: PromoteEmployeeDto,
  ) {
    const companyId = data.companyId;
    const company = await this.organizationFacade.findOwnedActiveCompany(
      actorUserId,
      companyId,
    );
    if (!company) {
      throw new ForbiddenException('You do not own this company');
    }
    if (
      !Types.ObjectId.isValid(employeeId) ||
      (data.reportingManagerId !== undefined &&
        data.reportingManagerId !== null &&
        !Types.ObjectId.isValid(data.reportingManagerId))
    ) {
      throw new NotFoundException('Employee not found in company');
    }
    const employee = await this.employeeRepository.findByIdInCompany(employeeId, companyId);
    if (!employee) throw new NotFoundException('Employee not found in company');
    if (
      data.reportingManagerId &&
      !(await this.employeeRepository.findByIdInCompany(
        data.reportingManagerId,
        companyId,
      ))
    ) {
      throw new NotFoundException('Reporting manager not found in company');
    }
    if (employee.userId.toString() === actorUserId) {
      throw new ForbiddenException('You cannot change your own role');
    }
    const rolesUpdated = await this.iamFacade.setMembershipRoles(
      employee.userId.toString(),
      companyId,
      data.roleIds,
    );
    if (!rolesUpdated) {
      throw new NotFoundException('Employee membership not found in company');
    }
    const promoted = await this.employeeRepository.promote(
      employeeId,
      companyId,
      data.designation,
      data.reportingManagerId ?? null,
    );
    if (!promoted) throw new NotFoundException('Employee promotion failed');
    return promoted;
  }
}

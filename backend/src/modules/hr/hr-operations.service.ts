import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { Connection } from 'mongoose';
import { runInTransaction } from '../../common/database/transaction.helper.js';
import {
  addDaysToDateKey,
  getLocalDateKey,
  getLocalTimeKey,
  localDateTimeToUtc,
} from '../../common/timezone.util.js';
import { OrganizationFacadeService } from '../organization/organization.facade.js';
import { AttendanceRepository } from './attendance.repository.js';
import { CompanyHrPolicyRepository } from './company-hr-policy.repository.js';
import { EmployeeRepository } from './employee.repository.js';
import { HrShiftRepository } from './hr-shift.repository.js';
import { LeaveRequestRepository } from './leave-request.repository.js';
import { PayslipRepository } from './payslip.repository.js';
import type { CompanyHrPolicyDocument } from './schemas/company-hr-policy.schema.js';
import {
  calculateEmployeePayroll,
  getPayrollPeriod,
} from './payroll-calculator.js';
import {
  getEffectiveLeaveQuotas,
  listLeaveDates,
  utcDateKey,
  utcStartOfDay,
} from './hr-policy.utils.js';
import type {
  CreateHrShiftDto,
  CreateLeaveRequestDto,
  EmployeeListQueryDto,
  UpdateHrPolicyDto,
  UpsertAttendanceDto,
} from './hr.schemas.js';
import {
  calculateEmployeeAttendanceSummary,
  isOvernightShiftInProgress,
} from './employee-attendance-summary.js';
import type { LeaveRequest } from './schemas/leave-request.schema.js';

function getUtcRange(start: string, end: string): [Date, Date] {
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (
    Number.isNaN(startDate.getTime()) ||
    Number.isNaN(endDate.getTime()) ||
    startDate > endDate
  ) {
    throw new BadRequestException('A valid start and end date are required');
  }
  const normalizedStart = utcStartOfDay(startDate);
  const normalizedEnd = new Date(utcStartOfDay(endDate).getTime() + 86_399_999);
  if (normalizedEnd.getTime() - normalizedStart.getTime() > 366 * 86_400_000) {
    throw new BadRequestException('Date range cannot exceed one year');
  }
  return [normalizedStart, normalizedEnd];
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  );
}

@Injectable()
export class HrOperationsService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly policyRepository: CompanyHrPolicyRepository,
    private readonly employeeRepository: EmployeeRepository,
    private readonly shiftRepository: HrShiftRepository,
    private readonly organizationFacade: OrganizationFacadeService,
    private readonly attendanceRepository: AttendanceRepository,
    private readonly leaveRequestRepository: LeaveRequestRepository,
    private readonly payslipRepository: PayslipRepository,
  ) {}

  async getPolicy(companyId: string) {
    return this.policyRepository.upsert(companyId, {});
  }

  async updatePolicy(companyId: string, data: UpdateHrPolicyDto) {
    return this.policyRepository.upsert(companyId, data);
  }

  async listEmployees(companyId: string) {
    const policy = await this.getPolicy(companyId);
    await this.confirmExpiredProbations(companyId, policy);
    return this.employeeRepository.listByCompany(companyId);
  }

  listEmployeeOptions(companyId: string) {
    return this.employeeRepository.listOptionsByCompany(companyId);
  }

  async listEmployeesPage(companyId: string, query: EmployeeListQueryDto) {
    const policy = await this.getPolicy(companyId);
    await this.confirmExpiredProbations(companyId, policy);
    const company = await this.organizationFacade.findCompanyForTenant(companyId);
    if (!company) throw new NotFoundException('Active company not found');
    const result = await this.employeeRepository.listByCompanyPage(
      companyId,
      query,
    );
    const timeZone = company.timeZone ?? 'UTC';
    const now = new Date();
    const dateKey = getLocalDateKey(now, timeZone);
    const previousDateKey = addDaysToDateKey(dateKey, -1);
    const currentLocalTime = getLocalTimeKey(now, timeZone);
    const attendance = await this.attendanceRepository.listForEmployeesOnDates(
      companyId,
      result.data.map((employee) => employee.id),
      [dateKey, previousDateKey],
    );
    const attendanceByEmployee = new Map<string, Map<string, (typeof attendance)[number]>>();
    for (const record of attendance) {
      const byDate = attendanceByEmployee.get(record.employeeId.toString()) ?? new Map();
      byDate.set(utcDateKey(record.date), record);
      attendanceByEmployee.set(record.employeeId.toString(), byDate);
    }
    const totalPages = Math.ceil(result.totalRecords / query.limit);

    return {
      data: result.data.map((employee) => {
        const employeeAttendance = attendanceByEmployee.get(employee.id);
        const previousAttendance = employeeAttendance?.get(previousDateKey) ?? null;
        const usePreviousDate = isOvernightShiftInProgress(
          dateKey,
          currentLocalTime,
          now,
          timeZone,
          employee.shift,
          previousAttendance,
        );
        const summaryDateKey = usePreviousDate ? previousDateKey : dateKey;
        const record = usePreviousDate
          ? previousAttendance
          : employeeAttendance?.get(dateKey) ?? null;
        const isHoliday = policy.publicHolidays.some(
          (holiday) => utcDateKey(holiday.date) === summaryDateKey,
        );
        return {
          ...employee,
          todayAttendance: calculateEmployeeAttendanceSummary({
            dateKey: summaryDateKey,
            timeZone,
            shift: employee.shift,
            attendance: record,
            holiday: isHoliday,
            overtimeEnabled: employee.compensation?.overtimeEnabled ?? false,
          }),
        };
      }),
      meta: {
        page: query.page,
        limit: query.limit,
        totalRecords: result.totalRecords,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPreviousPage: query.page > 1 && totalPages > 0,
      },
    };
  }

  listShifts(companyId: string, activeOnly = false) {
    return this.shiftRepository.listByCompany(companyId, activeOnly);
  }

  async createShift(companyId: string, data: CreateHrShiftDto) {
    try {
      return await this.shiftRepository.create(companyId, data);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException('A shift with this name already exists');
      }
      throw error;
    }
  }

  async updateShift(
    companyId: string,
    shiftId: string,
    data: CreateHrShiftDto,
  ) {
    if (!Types.ObjectId.isValid(shiftId)) {
      throw new NotFoundException('Shift not found in company');
    }
    if (!(await this.shiftRepository.findByIdInCompany(shiftId, companyId))) {
      throw new NotFoundException('Shift not found in company');
    }
    try {
      const shift = await this.shiftRepository.updateInCompany(
        shiftId,
        companyId,
        data,
      );
      if (!shift) throw new NotFoundException('Shift not found in company');
      return shift;
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException('A shift with this name already exists');
      }
      throw error;
    }
  }

  async getMyEmployeeProfile(userId: string, companyId: string) {
    const policy = await this.getPolicy(companyId);
    await this.confirmExpiredProbations(companyId, policy);
    const employee = await this.employeeRepository.findByUserAndCompany(
      userId,
      companyId,
    );
    if (!employee) throw new NotFoundException('Employee profile not found');
    const attendance = await this.attendanceRepository.recent(
      companyId,
      employee.id,
    );
    return { employee, attendance };
  }

  async listAttendance(companyId: string, start: string, end: string) {
    const [startDate, endDate] = getUtcRange(start, end);
    return this.attendanceRepository.listForCompany(
      companyId,
      startDate,
      endDate,
    );
  }

  async listMyAttendance(
    userId: string,
    companyId: string,
    start: string,
    end: string,
  ) {
    const employee = await this.employeeRepository.findByUserAndCompany(
      userId,
      companyId,
    );
    if (!employee) throw new NotFoundException('Employee profile not found');
    const [startDate, endDate] = getUtcRange(start, end);
    return this.attendanceRepository.listForEmployee(
      companyId,
      employee.id,
      startDate,
      endDate,
    );
  }

  async upsertAttendance(
    actorUserId: string,
    companyId: string,
    data: UpsertAttendanceDto,
  ) {
    const employeeIds = [...new Set(data.entries.map((entry) => entry.employeeId))];
    const employees = await this.employeeRepository.listByIdsInCompany(
      companyId,
      employeeIds,
    );
    if (employees.length !== employeeIds.length) {
      throw new NotFoundException('One or more employees were not found in company');
    }

    const company = await this.organizationFacade.findCompanyForTenant(companyId);
    if (!company) throw new NotFoundException('Active company not found');
    const entries = data.entries.map((entry) => {
      const dateKey = utcDateKey(entry.date);
      const leftDateKey =
        entry.arrivingTime &&
        entry.leftTime &&
        entry.leftTime <= entry.arrivingTime
          ? addDaysToDateKey(dateKey, 1)
          : dateKey;
      return {
        ...entry,
        date: utcStartOfDay(entry.date),
        overtimeApprovedAt:
          (entry.overtimeHours ?? 0) > 0 ? new Date() : null,
        overtimeApprovedBy:
          (entry.overtimeHours ?? 0) > 0 ? actorUserId : null,
        arrivingAt: entry.arrivingTime
          ? localDateTimeToUtc(
              dateKey,
              entry.arrivingTime,
              company.timeZone ?? 'UTC',
            )
          : null,
        leftAt: entry.leftTime
          ? localDateTimeToUtc(
              leftDateKey,
              entry.leftTime,
              company.timeZone ?? 'UTC',
            )
          : null,
      };
    });
    await runInTransaction(this.connection, async (session) => {
      const existing = await this.attendanceRepository.findExistingForEntries(
        companyId,
        entries,
        session,
      );
      const approvedLeaveDates = new Set(
        existing
          .filter((record) => record.status === 'ON_LEAVE')
          .map(
            (record) =>
              `${record.employeeId.toString()}:${utcDateKey(record.date)}`,
          ),
      );
      if (
        entries.some((entry) =>
          approvedLeaveDates.has(
            `${entry.employeeId}:${utcDateKey(entry.date)}`,
          ),
        )
      ) {
        throw new ConflictException(
          'Approved leave attendance cannot be overwritten',
        );
      }
      for (const entry of entries) {
        await this.attendanceRepository.saveDaily(
          {
            companyId,
            employeeId: entry.employeeId,
            date: entry.date,
            arrivingTime: entry.arrivingTime,
            arrivingAt: entry.arrivingAt,
            leftTime: entry.leftTime,
            leftAt: entry.leftAt,
            status: entry.status,
            overtimeHours: entry.overtimeHours,
            overtimeApprovedAt: entry.overtimeApprovedAt,
            overtimeApprovedBy: entry.overtimeApprovedBy,
            remarks: entry.remarks,
          },
          session,
        );
      }
    });
    return { saved: data.entries.length };
  }

  async createLeaveRequest(
    userId: string,
    companyId: string,
    data: CreateLeaveRequestDto,
  ) {
    const employee = await this.employeeRepository.findByUserAndCompany(
      userId,
      companyId,
    );
    if (!employee) throw new NotFoundException('Employee profile not found');
    const startDate = utcStartOfDay(data.startDate);
    const endDate = utcStartOfDay(data.endDate);
    if (endDate.getTime() - startDate.getTime() > 366 * 86_400_000) {
      throw new BadRequestException('Leave request cannot exceed one year');
    }
    const policy = await this.getPolicy(companyId);
    const leaveDates = listLeaveDates(startDate, endDate, policy);
    if (leaveDates.length === 0) {
      throw new BadRequestException('Leave period contains no working days');
    }
    const overlapping = await this.leaveRequestRepository.findOverlappingForEmployee(
      employee.id,
      companyId,
      startDate,
      endDate,
    );
    if (overlapping) {
      throw new ConflictException('Leave request overlaps an existing request');
    }

    try {
      return await this.leaveRequestRepository.create({
        companyId,
        employeeId: employee.id,
        leaveType: data.leaveType,
        startDate,
        endDate,
        leaveDates,
        totalDays: leaveDates.length,
        reason: data.reason,
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException('Leave request overlaps an existing request');
      }
      throw error;
    }
  }

  async listMyLeaveRequests(userId: string, companyId: string) {
    const employee = await this.employeeRepository.findByUserAndCompany(
      userId,
      companyId,
    );
    if (!employee) throw new NotFoundException('Employee profile not found');
    return this.leaveRequestRepository.listForEmployee(employee.id, companyId);
  }

  listCompanyLeaveRequests(
    companyId: string,
    status?: LeaveRequest['status'],
  ) {
    return this.leaveRequestRepository.listForCompany(companyId, status);
  }

  async reviewLeaveRequest(
    reviewerId: string,
    companyId: string,
    requestId: string,
    decision: 'APPROVED' | 'REJECTED',
  ) {
    if (!Types.ObjectId.isValid(requestId)) {
      throw new BadRequestException('Invalid leave request id');
    }
    const request = await this.leaveRequestRepository.findByIdInCompany(
      requestId,
      companyId,
    );
    if (!request) throw new NotFoundException('Leave request not found');
    if (request.status !== 'PENDING') {
      throw new ConflictException('Leave request has already been reviewed');
    }
    const employee = await this.employeeRepository.findByIdInCompany(
      request.employeeId.toString(),
      companyId,
    );
    if (!employee) throw new NotFoundException('Employee not found');
    if (
      decision === 'APPROVED' &&
      employee.leaves &&
      !employee.legacyLeavesReviewedAt
    ) {
      throw new ConflictException(
        "Review this employee's legacy leave balances before approving leave",
      );
    }
    const policy = await this.getPolicy(companyId);

    return runInTransaction(this.connection, async (session) => {
      let paidDays = 0;
      let unpaidDays = 0;
      if (decision === 'APPROVED') {
        const existingAttendance =
          await this.attendanceRepository.findExistingForEmployeeDates(
            companyId,
            employee.id,
            request.leaveDates,
            session,
          );
        if (
          existingAttendance.some((entry) =>
            ['PRESENT', 'LATE', 'HALF_DAY'].includes(entry.status),
          )
        ) {
          throw new ConflictException(
            'Leave cannot be approved over recorded attendance',
          );
        }

        const leaveType = request.leaveType;
        const eligibleInProbation =
          employee.employmentType !== 'PROBATION' ||
          (leaveType === 'CASUAL' && policy.allowCasualLeaveInProbation) ||
          (leaveType === 'SICK' && policy.allowSickLeaveInProbation);
        const balanceField =
          leaveType === 'ANNUAL' ||
          leaveType === 'CASUAL' ||
          leaveType === 'SICK'
            ? leaveType.toLowerCase() as 'annual' | 'casual' | 'sick'
            : null;
        if (eligibleInProbation && balanceField) {
          const balance = employee.leaveBalances?.[balanceField] ?? 0;
          paidDays = policy.allowNegativeLeaveBalance
            ? request.totalDays
            : Math.min(request.totalDays, balance);
        }
        unpaidDays = request.totalDays - paidDays;

        if (balanceField && paidDays > 0) {
          const changed = await this.employeeRepository.changeLeaveBalance(
            employee.id,
            companyId,
            balanceField,
            -paidDays,
            policy.allowNegativeLeaveBalance,
            session,
          );
          if (!changed) {
            throw new ConflictException('Leave balance changed; retry review');
          }
        }
        if (unpaidDays > 0) {
          const changed = await this.employeeRepository.changeLeaveBalance(
            employee.id,
            companyId,
            'unpaidTaken',
            unpaidDays,
            true,
            session,
          );
          if (!changed) {
            throw new ConflictException('Employee leave balance could not be updated');
          }
        }

        for (const date of request.leaveDates) {
          await this.attendanceRepository.saveDaily(
            {
              companyId,
              employeeId: employee.id,
              date,
              status: 'ON_LEAVE',
              leaveType,
            },
            session,
          );
        }
      }

      const reviewed = await this.leaveRequestRepository.markReviewed(
        requestId,
        companyId,
        reviewerId,
        decision,
        paidDays,
        unpaidDays,
        session,
      );
      if (!reviewed) {
        throw new ConflictException('Leave request has already been reviewed');
      }
      return reviewed;
    });
  }

  async previewPayroll(companyId: string, month: string) {
    const policy = await this.getPolicy(companyId);
    await this.confirmExpiredProbations(companyId, policy);
    const employees = await this.employeeRepository.listByCompany(companyId);
    const { startDate, endDate } = getPayrollPeriod(month);
    const attendance = await this.attendanceRepository.listForCompany(
      companyId,
      startDate,
      new Date(endDate.getTime() + 86_399_999),
    );
    const byEmployee = new Map<string, typeof attendance>();
    for (const entry of attendance) {
      const employeeId = entry.employeeId.toString();
      const rows = byEmployee.get(employeeId) ?? [];
      rows.push(entry);
      byEmployee.set(employeeId, rows);
    }
    return employees
      .map((employee) =>
        calculateEmployeePayroll(
          employee,
          byEmployee.get(employee.id) ?? [],
          policy,
          month,
        ),
      )
      .filter(
        (result): result is NonNullable<typeof result> => result !== null,
      );
  }

  async generatePayroll(
    actorId: string,
    companyId: string,
    month: string,
  ) {
    const existing = await this.payslipRepository.listForCompany(companyId, month);
    if (existing.length > 0) {
      throw new ConflictException('Payroll has already been generated for this month');
    }
    const results = await this.previewPayroll(companyId, month);
    try {
      return await runInTransaction(this.connection, async (session) =>
        this.payslipRepository.createMany(
          results.map((result) => ({
            ...result,
            companyId,
            generatedBy: actorId,
            generatedAt: new Date(),
          })),
          session,
        ),
      );
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException(
          'Payroll has already been generated for this month',
        );
      }
      throw error;
    }
  }

  async listMyPayslips(userId: string, companyId: string) {
    const employee = await this.employeeRepository.findByUserAndCompany(
      userId,
      companyId,
    );
    if (!employee) throw new NotFoundException('Employee profile not found');
    return this.payslipRepository.listForEmployee(employee.id, companyId);
  }

  private async confirmExpiredProbations(
    companyId: string,
    policy: CompanyHrPolicyDocument,
  ) {
    const employees = await this.employeeRepository.findExpiredProbation(
      companyId,
      utcStartOfDay(new Date()),
    );
    for (const employee of employees) {
      const quotas = getEffectiveLeaveQuotas(employee, policy);
      await this.employeeRepository.confirmProbation(
        employee.id,
        companyId,
        quotas.annual,
        policy.allowCasualLeaveInProbation ? null : quotas.casual,
        policy.allowSickLeaveInProbation ? null : quotas.sick,
        new Date(),
      );
    }
  }
}

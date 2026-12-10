import { Types } from 'mongoose';
import { HrOperationsService } from './hr-operations.service.js';
import { EmployeeListQuerySchema } from './hr.schemas.js';

describe('HrOperationsService paginated employees', () => {
  it('returns a company-local attendance summary with pagination metadata', async () => {
    const employeeId = new Types.ObjectId().toString();
    const companyId = new Types.ObjectId().toString();
    const employee = {
      id: employeeId,
      userId: new Types.ObjectId().toString(),
      email: 'employee@example.com',
      employeeCode: 'EMP-01',
      fullName: 'Alex Employee',
      department: 'Operations',
      nic: 'ID-01',
      phoneNumber: '5550100',
      dateOfBirth: new Date('1990-01-01T00:00:00.000Z'),
      pictureUrl: '',
      designation: 'Associate',
      reportingManagerId: null,
      reportingManagerName: null,
      shift: {
        id: new Types.ObjectId().toString(),
        name: 'Day shift',
        startTime: '09:00',
        endTime: '17:00',
        breakDurationMinutes: 60,
        workingDays: [0, 1, 2, 3, 4, 5, 6],
        gracePeriodMinutes: 15,
        isActive: true,
      },
      employmentType: 'PERMANENT',
      joiningDate: new Date('2020-01-01T00:00:00.000Z'),
      probationEndDate: null,
      compensation: {
        monthlySalary: 3000,
        dailyWageRate: 0,
        overtimeEnabled: true,
        overtimeRateType: 'MULTIPLIER',
        overtimeRateValue: null,
      },
      policyOverrides: {
        workingDaysPerMonth: null,
        annual: null,
        casual: null,
        sick: null,
      },
      leaveBalances: { annual: 0, casual: 0, sick: 0, unpaidTaken: 0 },
      legacyLeavesReviewedAt: null,
      isActive: true,
    };
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Karachi',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const dateKey = `${parts.find((part) => part.type === 'year')?.value}-${parts.find((part) => part.type === 'month')?.value}-${parts.find((part) => part.type === 'day')?.value}`;
    const query = EmployeeListQuerySchema.parse({
      page: '2',
      limit: '5',
      filters: JSON.stringify({ status: 'active' }),
    });
    const policyRepository = {
      upsert: vi.fn().mockResolvedValue({ publicHolidays: [] }),
    };
    const employeeRepository = {
      findExpiredProbation: vi.fn().mockResolvedValue([]),
      listByCompanyPage: vi.fn().mockResolvedValue({
        data: [employee],
        totalRecords: 11,
      }),
    };
    const organizationFacade = {
      findCompanyForTenant: vi.fn().mockResolvedValue({
        timeZone: 'Asia/Karachi',
      }),
    };
    const attendanceRepository = {
      listForEmployeesOnDates: vi.fn().mockResolvedValue([
        {
          employeeId: new Types.ObjectId(employeeId),
          date: new Date(`${dateKey}T00:00:00.000Z`),
          arrivingTime: '09:20',
          arrivingAt: null,
          leftTime: '17:30',
          leftAt: null,
          status: 'PRESENT',
          overtimeHours: 0.5,
          overtimeApprovedAt: new Date(),
        },
      ]),
    };
    const service = new HrOperationsService(
      {} as never,
      policyRepository as never,
      employeeRepository as never,
      {} as never,
      organizationFacade as never,
      attendanceRepository as never,
      {} as never,
      {} as never,
    );

    const result = await service.listEmployeesPage(companyId, query);

    expect(result.meta).toEqual({
      page: 2,
      limit: 5,
      totalRecords: 11,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });
    expect(attendanceRepository.listForEmployeesOnDates).toHaveBeenCalledWith(
      companyId,
      [employeeId],
      [dateKey, expect.any(String)],
    );
    expect(result.data[0].todayAttendance).toMatchObject({
      timeZone: 'Asia/Karachi',
      status: 'CHECKED_OUT',
      lateMinutes: 5,
      actualWorkMinutes: 430,
      calculatedOvertimeMinutes: 30,
      approvedOvertimeMinutes: 30,
      recordedOvertimeMinutes: 30,
    });
  });
});

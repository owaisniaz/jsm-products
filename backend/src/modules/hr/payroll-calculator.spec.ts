import { calculateEmployeePayroll } from './payroll-calculator.js';

const employee = {
  id: 'employee-1',
  employeeCode: 'EMP-01',
  fullName: 'Test Employee',
  joiningDate: new Date('2025-04-16T00:00:00.000Z'),
  employmentType: 'PERMANENT' as const,
  compensation: {
    monthlySalary: 3000,
    dailyWageRate: 0,
    overtimeEnabled: true,
    overtimeRateType: 'MULTIPLIER' as const,
    overtimeRateValue: null,
  },
  policyOverrides: {
    workingDaysPerMonth: null,
    annual: null,
    casual: null,
    sick: null,
  },
};

const policy = {
  weeklyOffDays: [0, 6],
  publicHolidays: [{ date: new Date('2025-04-22T00:00:00.000Z'), name: 'Holiday' }],
  applySandwichRule: false,
  workingDaysPerMonth: 26,
  standardShiftHours: 8,
  defaultOvertimeMultiplier: 1.5,
  scheduleOverrides: [],
};

describe('calculateEmployeePayroll', () => {
  it('prorates base pay by calendar days and only deducts absent working days', () => {
    const result = calculateEmployeePayroll(
      employee,
      [
        {
          date: new Date('2025-04-20T00:00:00.000Z'),
          status: 'ABSENT',
          leaveType: null,
          overtimeHours: 0,
        },
        {
          date: new Date('2025-04-21T00:00:00.000Z'),
          status: 'ABSENT',
          leaveType: null,
          overtimeHours: 0,
        },
        {
          date: new Date('2025-04-22T00:00:00.000Z'),
          status: 'ABSENT',
          leaveType: null,
          overtimeHours: 0,
        },
        {
          date: new Date('2025-04-23T00:00:00.000Z'),
          status: 'HALF_DAY',
          leaveType: null,
          overtimeHours: 0,
        },
      ],
      policy,
      '2025-04',
    );

    expect(result).toMatchObject({
      calendarDays: 30,
      basePay: 1500,
      unpaidAbsenceDays: 1.5,
      deductions: 173.08,
      netPay: 1326.92,
    });
  });

  it('uses the effective seasonal shift and overtime multiplier', () => {
    const result = calculateEmployeePayroll(
      {
        ...employee,
        joiningDate: new Date('2025-04-01T00:00:00.000Z'),
      },
      [
        {
          date: new Date('2025-04-24T00:00:00.000Z'),
          status: 'PRESENT',
          leaveType: null,
          overtimeHours: 2,
        },
      ],
      {
        ...policy,
        scheduleOverrides: [
          {
            name: 'Seasonal shift',
            startDate: new Date('2025-04-24T00:00:00.000Z'),
            endDate: new Date('2025-04-30T00:00:00.000Z'),
            standardShiftHours: 4,
            overtimeMultiplier: 2,
          },
        ],
      },
      '2025-04',
    );

    expect(result?.overtimeHours).toBe(2);
    expect(result?.overtimePay).toBe(115.38);
  });

  it('deducts weekly off-days only when the sandwich rule is enabled', () => {
    const attendance = [
      {
        date: new Date('2025-04-18T00:00:00.000Z'),
        status: 'ABSENT' as const,
        leaveType: null,
        overtimeHours: 0,
      },
      {
        date: new Date('2025-04-21T00:00:00.000Z'),
        status: 'ABSENT' as const,
        leaveType: null,
        overtimeHours: 0,
      },
    ];
    const result = calculateEmployeePayroll(
      {
        ...employee,
        joiningDate: new Date('2025-04-01T00:00:00.000Z'),
      },
      attendance,
      { ...policy, applySandwichRule: true },
      '2025-04',
    );

    expect(result?.unpaidAbsenceDays).toBe(4);
  });
});

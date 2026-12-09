import type { CompanyHrPolicy } from './schemas/company-hr-policy.schema.js';
import type { AttendanceLog } from './schemas/attendance-log.schema.js';
import type { EmployeeDocument } from './schemas/employee.schema.js';
import {
  getScheduleForDate,
  isPublicHoliday,
  isWeeklyOffDay,
  utcStartOfDay,
} from './hr-policy.utils.js';

export interface PayrollEmployeeResult {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  month: string;
  periodStart: Date;
  periodEnd: Date;
  calendarDays: number;
  basePay: number;
  overtimeHours: number;
  overtimePay: number;
  unpaidAbsenceDays: number;
  unpaidLeaveDays: number;
  deductions: number;
  grossPay: number;
  netPay: number;
}

type PayrollEmployee = Pick<
  EmployeeDocument,
  | 'employeeCode'
  | 'fullName'
  | 'joiningDate'
  | 'employmentType'
  | 'compensation'
  | 'policyOverrides'
> & { id: string };
type PayrollAttendance = Pick<
  AttendanceLog,
  'date' | 'status' | 'leaveType' | 'overtimeHours'
>;
type PayrollPolicy = Pick<
  CompanyHrPolicy,
  | 'weeklyOffDays'
  | 'publicHolidays'
  | 'applySandwichRule'
  | 'workingDaysPerMonth'
  | 'standardShiftHours'
  | 'defaultOvertimeMultiplier'
  | 'scheduleOverrides'
>;

export function getPayrollPeriod(month: string): {
  startDate: Date;
  endDate: Date;
  calendarDays: number;
} {
  const [yearText, monthText] = month.split('-');
  const year = Number(yearText);
  const monthNumber = Number(monthText);
  const startDate = new Date(Date.UTC(year, monthNumber - 1, 1));
  const endDate = new Date(Date.UTC(year, monthNumber, 0));
  return {
    startDate,
    endDate,
    calendarDays: endDate.getUTCDate(),
  };
}

function isWithinEmployment(employee: PayrollEmployee, date: Date): boolean {
  return utcStartOfDay(employee.joiningDate) <= utcStartOfDay(date);
}

function getUnpaidAbsenceUnits(
  attendance: PayrollAttendance[],
  employee: PayrollEmployee,
  policy: PayrollPolicy,
): number {
  const absentDates = attendance
    .filter((entry) => entry.status === 'ABSENT' || entry.status === 'HALF_DAY')
    .filter((entry) => isWithinEmployment(employee, entry.date))
    .filter((entry) => !isPublicHoliday(policy, entry.date))
    .filter((entry) => !isWeeklyOffDay(policy, entry.date))
    .sort((left, right) => left.date.getTime() - right.date.getTime());

  let units = absentDates.reduce(
    (total, entry) => total + (entry.status === 'HALF_DAY' ? 0.5 : 1),
    0,
  );
  if (!policy.applySandwichRule) return units;

  for (let index = 0; index < absentDates.length - 1; index += 1) {
    const current = utcStartOfDay(absentDates[index].date);
    const next = utcStartOfDay(absentDates[index + 1].date);
    const gap: Date[] = [];
    for (
      let date = new Date(current.getTime() + 86_400_000);
      date < next;
      date = new Date(date.getTime() + 86_400_000)
    ) {
      gap.push(date);
    }
    if (
      gap.length > 0 &&
      gap.every(
        (date) =>
          isWeeklyOffDay(policy, date) && !isPublicHoliday(policy, date),
      )
    ) {
      units += gap.length;
    }
  }
  return units;
}

function getOvertime(
  attendance: PayrollAttendance[],
  employee: PayrollEmployee,
  policy: PayrollPolicy,
): { hours: number; pay: number } {
  if (!employee.compensation?.overtimeEnabled) return { hours: 0, pay: 0 };
  const workingDays =
    employee.policyOverrides?.workingDaysPerMonth ??
    policy.workingDaysPerMonth;
  const dailyRate =
    employee.employmentType === 'DAILY_WAGE'
      ? employee.compensation.dailyWageRate
      : employee.compensation.monthlySalary / workingDays;
  return attendance.reduce(
    (total, entry) => {
      const hours = entry.overtimeHours ?? 0;
      if (hours <= 0 || !isWithinEmployment(employee, entry.date)) return total;
      const schedule = getScheduleForDate(policy, entry.date);
      const hourlyRate = dailyRate / schedule.standardShiftHours;
      const rate =
        employee.compensation.overtimeRateType === 'FIXED_HOURLY'
          ? employee.compensation.overtimeRateValue ??
            hourlyRate * schedule.overtimeMultiplier
          : hourlyRate *
            (employee.compensation.overtimeRateValue ??
              schedule.overtimeMultiplier);
      return {
        hours: total.hours + hours,
        pay: total.pay + hours * rate,
      };
    },
    { hours: 0, pay: 0 },
  );
}

export function calculateEmployeePayroll(
  employee: PayrollEmployee,
  attendance: PayrollAttendance[],
  policy: PayrollPolicy,
  month: string,
): PayrollEmployeeResult | null {
  const { startDate, endDate, calendarDays } = getPayrollPeriod(month);
  if (utcStartOfDay(employee.joiningDate) > endDate) return null;

  const activeStart =
    utcStartOfDay(employee.joiningDate) > startDate
      ? utcStartOfDay(employee.joiningDate)
      : startDate;
  const employedCalendarDays =
    Math.floor((endDate.getTime() - activeStart.getTime()) / 86_400_000) + 1;
  const scopedAttendance = attendance.filter(
    (entry) =>
      utcStartOfDay(entry.date) >= startDate &&
      utcStartOfDay(entry.date) <= endDate,
  );
  const basePay =
    employee.employmentType === 'DAILY_WAGE'
      ? employee.compensation.dailyWageRate * employedCalendarDays
      : (employee.compensation.monthlySalary * employedCalendarDays) /
        calendarDays;
  const unpaidAbsenceDays = getUnpaidAbsenceUnits(
    scopedAttendance,
    employee,
    policy,
  );
  const unpaidLeaveDays = scopedAttendance.filter(
    (entry) =>
      entry.status === 'ON_LEAVE' &&
      entry.leaveType === 'UNPAID' &&
      isWithinEmployment(employee, entry.date) &&
      !isPublicHoliday(policy, entry.date) &&
      (!isWeeklyOffDay(policy, entry.date) || policy.applySandwichRule),
  ).length;
  const workingDaysPerMonth =
    employee.policyOverrides?.workingDaysPerMonth ??
    policy.workingDaysPerMonth;
  const dailyRate =
    employee.employmentType === 'DAILY_WAGE'
      ? employee.compensation.dailyWageRate
      : employee.compensation.monthlySalary / workingDaysPerMonth;
  const deductions = (unpaidAbsenceDays + unpaidLeaveDays) * dailyRate;
  const overtime = getOvertime(scopedAttendance, employee, policy);
  const grossPay = basePay + overtime.pay;

  return {
    employeeId: employee.id,
    employeeCode: employee.employeeCode,
    employeeName: employee.fullName,
    month,
    periodStart: startDate,
    periodEnd: endDate,
    calendarDays,
    basePay: roundCurrency(basePay),
    overtimeHours: overtime.hours,
    overtimePay: roundCurrency(overtime.pay),
    unpaidAbsenceDays,
    unpaidLeaveDays,
    deductions: roundCurrency(deductions),
    grossPay: roundCurrency(grossPay),
    netPay: roundCurrency(Math.max(0, grossPay - deductions)),
  };
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

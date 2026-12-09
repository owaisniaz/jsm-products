import type { CompanyHrPolicy } from './schemas/company-hr-policy.schema.js';
import type { Employee } from './schemas/employee.schema.js';

export type LeaveType = 'ANNUAL' | 'CASUAL' | 'SICK' | 'UNPAID';
export type PaidLeaveType = Exclude<LeaveType, 'UNPAID'>;

export function utcStartOfDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

export function utcDateKey(date: Date): string {
  return utcStartOfDay(date).toISOString().slice(0, 10);
}

export function getScheduleForDate(
  policy: Pick<
    CompanyHrPolicy,
    'standardShiftHours' | 'defaultOvertimeMultiplier' | 'scheduleOverrides'
  >,
  date: Date,
) {
  const day = utcStartOfDay(date).getTime();
  const override = [...(policy.scheduleOverrides ?? [])]
    .sort((left, right) => right.startDate.getTime() - left.startDate.getTime())
    .find(
      (candidate) =>
        utcStartOfDay(candidate.startDate).getTime() <= day &&
        utcStartOfDay(candidate.endDate).getTime() >= day,
    );
  return {
    standardShiftHours: override?.standardShiftHours ?? policy.standardShiftHours,
    overtimeMultiplier:
      override?.overtimeMultiplier ?? policy.defaultOvertimeMultiplier,
  };
}

export function isPublicHoliday(
  policy: Pick<CompanyHrPolicy, 'publicHolidays'>,
  date: Date,
): boolean {
  const key = utcDateKey(date);
  return (policy.publicHolidays ?? []).some(
    (holiday) => utcDateKey(holiday.date) === key,
  );
}

export function isWeeklyOffDay(
  policy: Pick<CompanyHrPolicy, 'weeklyOffDays'>,
  date: Date,
): boolean {
  return (policy.weeklyOffDays ?? []).includes(date.getUTCDay());
}

export function isWorkingDay(
  policy: Pick<CompanyHrPolicy, 'weeklyOffDays' | 'publicHolidays'>,
  date: Date,
): boolean {
  return !isWeeklyOffDay(policy, date) && !isPublicHoliday(policy, date);
}

export function listWorkingDates(
  startDate: Date,
  endDate: Date,
  policy: Pick<CompanyHrPolicy, 'weeklyOffDays' | 'publicHolidays'>,
): Date[] {
  const dates: Date[] = [];
  const start = utcStartOfDay(startDate);
  const end = utcStartOfDay(endDate);
  for (let cursor = start; cursor <= end; cursor = new Date(cursor.getTime() + 86_400_000)) {
    if (isWorkingDay(policy, cursor)) dates.push(cursor);
  }
  return dates;
}

export function listLeaveDates(
  startDate: Date,
  endDate: Date,
  policy: Pick<
    CompanyHrPolicy,
    'weeklyOffDays' | 'publicHolidays' | 'applySandwichRule'
  >,
): Date[] {
  const workingDates = listWorkingDates(startDate, endDate, policy);
  if (!policy.applySandwichRule || workingDates.length < 2) {
    return workingDates;
  }

  const dates = new Map(
    workingDates.map((date) => [utcDateKey(date), date] as const),
  );
  for (let index = 0; index < workingDates.length - 1; index += 1) {
    const current = workingDates[index];
    const next = workingDates[index + 1];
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
      for (const date of gap) dates.set(utcDateKey(date), date);
    }
  }
  return [...dates.values()].sort((left, right) => left.getTime() - right.getTime());
}

export function getEffectiveLeaveQuotas(
  employee: Pick<Employee, 'policyOverrides'>,
  policy: Pick<CompanyHrPolicy, 'defaultQuotas'>,
): Record<'annual' | 'casual' | 'sick', number> {
  return {
    annual:
      employee.policyOverrides?.annual ??
      policy.defaultQuotas.annual,
    casual:
      employee.policyOverrides?.casual ?? policy.defaultQuotas.casual,
    sick: employee.policyOverrides?.sick ?? policy.defaultQuotas.sick,
  }
}

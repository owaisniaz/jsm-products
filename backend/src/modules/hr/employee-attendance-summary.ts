import {
  addDaysToDateKey,
  getLocalWeekday,
  localDateTimeToUtc,
} from '../../common/timezone.util.js';
import type { AttendanceLog } from './schemas/attendance-log.schema.js';

export interface AttendanceShift {
  startTime: string;
  endTime: string;
  breakDurationMinutes: number;
  workingDays: number[];
  gracePeriodMinutes: number;
  isActive: boolean;
}

export type EmployeeAttendanceStatus =
  | 'PRESENT'
  | 'ABSENT'
  | 'HALF_DAY'
  | 'LATE'
  | 'ON_LEAVE'
  | 'HOLIDAY'
  | 'WEEKLY_OFF'
  | 'NOT_CHECKED_IN'
  | 'NOT_SCHEDULED'
  | 'CHECKED_OUT';

export interface EmployeeAttendanceSummary {
  date: string;
  timeZone: string;
  arrivingAt: Date | null;
  leftAt: Date | null;
  status: EmployeeAttendanceStatus;
  lateMinutes: number | null;
  actualWorkMinutes: number | null;
  calculatedOvertimeMinutes: number | null;
  approvedOvertimeMinutes: number;
  recordedOvertimeMinutes: number;
}

export function isOvernightShiftInProgress(
  todayKey: string,
  currentLocalTime: string,
  now: Date,
  timeZone: string,
  shift: AttendanceShift | null,
  previousAttendance: Pick<
    AttendanceLog,
    'leftTime' | 'leftAt'
  > | null,
): boolean {
  if (
    !shift ||
    !shift.isActive ||
    shift.endTime > shift.startTime ||
    currentLocalTime >= shift.endTime ||
    !previousAttendance
  ) {
    return false;
  }
  const leftAt =
    previousAttendance.leftAt ??
    (previousAttendance.leftTime
      ? localDateTimeToUtc(todayKey, previousAttendance.leftTime, timeZone)
      : null);
  return leftAt === null || leftAt > now;
}

interface AttendanceSummaryInput {
  dateKey: string;
  timeZone: string;
  shift: AttendanceShift | null;
  attendance: Pick<
    AttendanceLog,
    | 'arrivingTime'
    | 'arrivingAt'
    | 'leftTime'
    | 'leftAt'
    | 'status'
    | 'overtimeHours'
    | 'overtimeApprovedAt'
  > | null;
  holiday: boolean;
  overtimeEnabled: boolean;
}

function getAttendanceInstant(
  dateKey: string,
  time: string | null,
  storedAt: Date | null,
  timeZone: string,
): Date | null {
  if (storedAt) return storedAt;
  if (!time) return null;
  return localDateTimeToUtc(dateKey, time, timeZone);
}

function getCheckOutInstant(
  dateKey: string,
  arrivalTime: string | null,
  leftTime: string | null,
  storedAt: Date | null,
  timeZone: string,
): Date | null {
  if (storedAt) return storedAt;
  if (!leftTime) return null;
  const checkOutDate =
    arrivalTime && leftTime <= arrivalTime
      ? addDaysToDateKey(dateKey, 1)
      : dateKey;
  return localDateTimeToUtc(checkOutDate, leftTime, timeZone);
}

function getShiftEnd(
  dateKey: string,
  shift: AttendanceShift,
  timeZone: string,
): Date {
  const endDate =
    shift.endTime <= shift.startTime
      ? addDaysToDateKey(dateKey, 1)
      : dateKey;
  return localDateTimeToUtc(endDate, shift.endTime, timeZone);
}

export function calculateEmployeeAttendanceSummary({
  dateKey,
  timeZone,
  shift,
  attendance,
  holiday,
  overtimeEnabled,
}: AttendanceSummaryInput): EmployeeAttendanceSummary {
  const arrivingAt = attendance
    ? getAttendanceInstant(
        dateKey,
        attendance.arrivingTime,
        attendance.arrivingAt,
        timeZone,
      )
    : null;
  const leftAt = attendance
    ? getCheckOutInstant(
        dateKey,
        attendance.arrivingTime,
        attendance.leftTime,
        attendance.leftAt,
        timeZone,
      )
    : null;
  const recordedOvertimeMinutes = Math.round(
    (attendance?.overtimeHours ?? 0) * 60,
  );
  const approvedOvertimeMinutes = attendance?.overtimeApprovedAt
    ? recordedOvertimeMinutes
    : 0;
  const isScheduled =
    Boolean(shift?.isActive) &&
    Boolean(shift?.workingDays.includes(getLocalWeekday(dateKey)));
  const weeklyOff = Boolean(shift?.isActive) && !isScheduled;

  let status: EmployeeAttendanceStatus;
  if (attendance?.status === 'ON_LEAVE') {
    status = 'ON_LEAVE';
  } else if (holiday || attendance?.status === 'HOLIDAY') {
    status = 'HOLIDAY';
  } else if (weeklyOff) {
    status = 'WEEKLY_OFF';
  } else if (attendance?.status === 'ABSENT') {
    status = 'ABSENT';
  } else if (attendance?.status === 'HALF_DAY') {
    status = 'HALF_DAY';
  } else if (!attendance) {
    status = shift?.isActive ? 'NOT_CHECKED_IN' : 'NOT_SCHEDULED';
  } else if (!arrivingAt) {
    status = 'NOT_CHECKED_IN';
  } else if (leftAt) {
    status = 'CHECKED_OUT';
  } else {
    status = 'PRESENT';
  }

  let lateMinutes: number | null = null;
  let actualWorkMinutes: number | null = null;
  let calculatedOvertimeMinutes: number | null = null;
  if (shift && isScheduled && arrivingAt) {
    const shiftStart = localDateTimeToUtc(dateKey, shift.startTime, timeZone);
    lateMinutes = Math.max(
      0,
      Math.floor(
        (arrivingAt.getTime() -
          shiftStart.getTime() -
          shift.gracePeriodMinutes * 60_000) /
          60_000,
      ),
    );
    if (leftAt && leftAt >= arrivingAt) {
      actualWorkMinutes = Math.max(
        0,
        Math.floor((leftAt.getTime() - arrivingAt.getTime()) / 60_000) -
          shift.breakDurationMinutes,
      );
      const shiftEnd = getShiftEnd(dateKey, shift, timeZone);
      calculatedOvertimeMinutes = overtimeEnabled
        ? Math.max(
            0,
            Math.floor((leftAt.getTime() - shiftEnd.getTime()) / 60_000),
          )
        : 0;
    }
    if (lateMinutes > 0 && status === 'PRESENT') status = 'LATE';
  }

  return {
    date: dateKey,
    timeZone,
    arrivingAt,
    leftAt,
    status,
    lateMinutes,
    actualWorkMinutes,
    calculatedOvertimeMinutes,
    approvedOvertimeMinutes,
    recordedOvertimeMinutes,
  };
}

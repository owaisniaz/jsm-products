import {
  calculateEmployeeAttendanceSummary,
  isOvernightShiftInProgress,
} from './employee-attendance-summary.js';

const shift = {
  startTime: '09:00',
  endTime: '17:00',
  breakDurationMinutes: 60,
  workingDays: [1, 2, 3, 4, 5],
  gracePeriodMinutes: 15,
  isActive: true,
};

describe('calculateEmployeeAttendanceSummary', () => {
  it('applies the grace period and calculates complete attendance values', () => {
    const result = calculateEmployeeAttendanceSummary({
      dateKey: '2026-05-04',
      timeZone: 'Asia/Karachi',
      shift,
      attendance: {
        arrivingTime: '09:20',
        arrivingAt: null,
        leftTime: '17:30',
        leftAt: null,
        status: 'PRESENT',
        overtimeHours: 0.5,
        overtimeApprovedAt: new Date(),
      },
      holiday: false,
      overtimeEnabled: true,
    });

    expect(result).toMatchObject({
      status: 'CHECKED_OUT',
      lateMinutes: 5,
      actualWorkMinutes: 430,
      calculatedOvertimeMinutes: 30,
      approvedOvertimeMinutes: 30,
    });
  });

  describe('isOvernightShiftInProgress', () => {
    const nightShift = {
      startTime: '22:00',
      endTime: '06:00',
      breakDurationMinutes: 30,
      workingDays: [0, 1, 2, 3, 4, 5, 6],
      gracePeriodMinutes: 10,
      isActive: true,
    };

    it('uses the previous work date only while an overnight shift is still underway', () => {
      const previousAttendance = { leftAt: null, leftTime: '06:00' };
      expect(
        isOvernightShiftInProgress(
          '2026-05-05',
          '02:30',
          new Date('2026-05-05T02:30:00.000Z'),
          'UTC',
          nightShift,
          previousAttendance,
        ),
      ).toBe(true);
      expect(
        isOvernightShiftInProgress(
          '2026-05-05',
          '07:00',
          new Date('2026-05-05T07:00:00.000Z'),
          'UTC',
          nightShift,
          previousAttendance,
        ),
      ).toBe(false);
    });
  });

  it('handles overnight shifts and retains recorded overtime separately', () => {
    const result = calculateEmployeeAttendanceSummary({
      dateKey: '2026-05-04',
      timeZone: 'Asia/Karachi',
      shift: { ...shift, startTime: '22:00', endTime: '06:00', breakDurationMinutes: 30 },
      attendance: {
        arrivingTime: '22:30',
        arrivingAt: null,
        leftTime: '06:30',
        leftAt: null,
        status: 'PRESENT',
        overtimeHours: 0,
        overtimeApprovedAt: null,
      },
      holiday: false,
      overtimeEnabled: true,
    });

    expect(result).toMatchObject({
      status: 'CHECKED_OUT',
      lateMinutes: 15,
      actualWorkMinutes: 450,
      calculatedOvertimeMinutes: 30,
      approvedOvertimeMinutes: 0,
    });
    expect(result.leftAt?.getTime()).toBeGreaterThan(result.arrivingAt?.getTime() ?? 0);
  });

  it('prioritizes approved leave, holidays, and weekly off over attendance status', () => {
    const base = {
      dateKey: '2026-05-04',
      timeZone: 'UTC',
      shift,
      attendance: null,
      overtimeEnabled: true,
    };
    expect(
      calculateEmployeeAttendanceSummary({
        ...base,
        attendance: {
          arrivingTime: null,
          arrivingAt: null,
          leftTime: null,
          leftAt: null,
          status: 'ON_LEAVE',
          overtimeHours: 0,
          overtimeApprovedAt: null,
        },
        holiday: false,
      }).status,
    ).toBe('ON_LEAVE');
    expect(
      calculateEmployeeAttendanceSummary({
        ...base,
        holiday: true,
      }).status,
    ).toBe('HOLIDAY');
    expect(
      calculateEmployeeAttendanceSummary({
        ...base,
        dateKey: '2026-05-03',
        holiday: false,
      }).status,
    ).toBe('WEEKLY_OFF');
  });
});

import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

export const CreateEmployeeSchema = z.object({
  email: z.string().trim().email(),
  employeeCode: z.string().trim().min(1).max(50),
  fullName: z.string().trim().min(2).max(100),
  nic: z.string().trim().min(3).max(50),
  phoneNumber: z.string().trim().min(5).max(30),
  dateOfBirth: z.coerce.date(),
  pictureAssetId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  designation: z.string().trim().optional(),
  reportingManagerId: z.string().trim().optional(),
  roleIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).default([]),
  employmentType: z.enum(['PROBATION', 'PERMANENT', 'DAILY_WAGE']).optional(),
  joiningDate: z.coerce.date().optional(),
  compensation: z.object({
    monthlySalary: z.number().min(0).optional(),
    dailyWageRate: z.number().min(0).optional(),
    overtimeEnabled: z.boolean().optional(),
    overtimeRateType: z.enum(['FIXED_HOURLY', 'MULTIPLIER']).optional(),
    overtimeRateValue: z.number().min(0).nullable().optional(),
  }).strict().optional(),
  policyOverrides: z.object({
    workingDaysPerMonth: z.number().int().min(1).max(31).nullable().optional(),
    annual: z.number().min(0).nullable().optional(),
    casual: z.number().min(0).nullable().optional(),
    sick: z.number().min(0).nullable().optional(),
  }).strict().optional(),
}).strict();

export class CreateEmployeeDto extends createZodDto(CreateEmployeeSchema) {}

export const UpdateEmployeeSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  nic: z.string().trim().min(3).max(50).optional(),
  phoneNumber: z.string().trim().min(5).max(30).optional(),
  dateOfBirth: z.coerce.date().optional(),
  pictureAssetId: z.string().regex(/^[a-f\d]{24}$/).nullable().optional(),
  designation: z.string().trim().min(2).max(100).optional(),
  reportingManagerId: z.string().regex(/^[a-f\d]{24}$/).nullable().optional(),
  compensation: z.object({
    monthlySalary: z.number().min(0),
    dailyWageRate: z.number().min(0),
    overtimeEnabled: z.boolean(),
    overtimeRateType: z.enum(['FIXED_HOURLY', 'MULTIPLIER']),
    overtimeRateValue: z.number().min(0).nullable(),
  }).strict().optional(),
  policyOverrides: z.object({
    workingDaysPerMonth: z.number().int().min(1).max(31).nullable(),
    annual: z.number().min(0).nullable(),
    casual: z.number().min(0).nullable(),
    sick: z.number().min(0).nullable(),
  }).strict().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: 'At least one employee field must be provided',
});

export class UpdateEmployeeDto extends createZodDto(UpdateEmployeeSchema) {}

export const ReviewLegacyLeaveBalancesSchema = z.object({
  annual: z.number().min(0),
  casual: z.number().min(0),
  sick: z.number().min(0),
}).strict();

export class ReviewLegacyLeaveBalancesDto extends createZodDto(
  ReviewLegacyLeaveBalancesSchema,
) {}

export const PromoteEmployeeSchema = z.object({
  companyId: z.string().regex(/^[a-f\d]{24}$/i),
  designation: z.string().trim().min(2).max(100),
  reportingManagerId: z.string().regex(/^[a-f\d]{24}$/i).nullable().optional(),
  roleIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1),
}).strict();

export class PromoteEmployeeDto extends createZodDto(PromoteEmployeeSchema) {}

const ScheduleOverrideSchema = z.object({
  name: z.string().trim().min(1).max(100),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  standardShiftHours: z.number().min(1).max(24),
  overtimeMultiplier: z.number().min(0).max(10),
}).strict().refine((value) => value.startDate <= value.endDate, {
  message: 'Schedule end date must be on or after its start date',
  path: ['endDate'],
});

const PublicHolidaySchema = z.object({
  date: z.coerce.date(),
  name: z.string().trim().min(1).max(100),
}).strict();

export const UpdateHrPolicySchema = z.object({
  workingDaysPerMonth: z.number().int().min(1).max(31).optional(),
  standardShiftHours: z.number().min(1).max(24).optional(),
  defaultProbationDays: z.number().int().min(0).max(365).optional(),
  allowCasualLeaveInProbation: z.boolean().optional(),
  allowSickLeaveInProbation: z.boolean().optional(),
  defaultQuotas: z.object({
    annual: z.number().min(0),
    casual: z.number().min(0),
    sick: z.number().min(0),
  }).strict().optional(),
  defaultOvertimeMultiplier: z.number().min(0).max(10).optional(),
  allowNegativeLeaveBalance: z.boolean().optional(),
  applySandwichRule: z.boolean().optional(),
  graceLateMinutes: z.number().int().min(0).max(1440).optional(),
  weeklyOffDays: z.array(z.number().int().min(0).max(6)).max(7)
    .refine((days) => new Set(days).size === days.length, {
      message: 'Weekly off-days must be unique',
    }).optional(),
  scheduleOverrides: z.array(ScheduleOverrideSchema).max(50).optional(),
  publicHolidays: z.array(PublicHolidaySchema).max(500).optional(),
}).strict().refine((value) => {
  const overrides = [...(value.scheduleOverrides ?? [])].sort(
    (left, right) => left.startDate.getTime() - right.startDate.getTime(),
  );
  return overrides.every((override, index) =>
    index === 0 || overrides[index - 1].endDate < override.startDate,
  );
}, {
  message: 'Schedule override date ranges cannot overlap',
  path: ['scheduleOverrides'],
});

export class UpdateHrPolicyDto extends createZodDto(UpdateHrPolicySchema) {}

export const CreateLeaveRequestSchema = z.object({
  leaveType: z.enum(['ANNUAL', 'CASUAL', 'SICK', 'UNPAID']),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  reason: z.string().trim().min(1).max(1000),
}).strict().refine((value) => value.startDate <= value.endDate, {
  message: 'Leave end date must be on or after its start date',
  path: ['endDate'],
});

export class CreateLeaveRequestDto extends createZodDto(CreateLeaveRequestSchema) {}

export const ReviewLeaveRequestSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
}).strict();

export class ReviewLeaveRequestDto extends createZodDto(ReviewLeaveRequestSchema) {}

export const AttendanceEntrySchema = z.object({
  employeeId: z.string().regex(/^[a-f\d]{24}$/i),
  date: z.coerce.date(),
  arrivingTime: z.string().trim().max(20).nullable().optional(),
  leftTime: z.string().trim().max(20).nullable().optional(),
  status: z.enum(['PRESENT', 'ABSENT', 'HALF_DAY', 'LATE', 'HOLIDAY']),
  overtimeHours: z.number().min(0).max(24).optional(),
  remarks: z.string().trim().max(1000).optional(),
});

export const UpsertAttendanceSchema = z.object({
  entries: z.array(AttendanceEntrySchema).min(1).max(500),
}).strict().refine((value) => {
  const keys = value.entries.map(
    (entry) => `${entry.employeeId}:${entry.date.toISOString().slice(0, 10)}`,
  );
  return new Set(keys).size === keys.length;
}, {
  message: 'Attendance entries must not contain duplicate employee dates',
  path: ['entries'],
});

export class UpsertAttendanceDto extends createZodDto(UpsertAttendanceSchema) {}

export const PayrollMonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, {
  message: 'Month must use YYYY-MM format',
});

import { z } from 'zod'

export const createEmployeeFormSchema = z.object({
  email: z.string().trim().email(),
  employeeCode: z.string().trim().min(1).max(50),
  fullName: z.string().trim().min(2).max(100),
  nic: z.string().trim().min(3).max(50),
  phoneNumber: z.string().trim().min(5).max(30),
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  designation: z.string().trim().min(2).max(100),
  department: z.string().trim().max(100),
  shiftId: z.string().transform((value) => value === '__none' ? null : value),
  employmentType: z.enum(['PROBATION', 'PERMANENT', 'DAILY_WAGE']),
  joiningDate: z.string().min(1, 'Joining date is required'),
  monthlySalary: z.coerce.number().min(0),
  dailyWageRate: z.coerce.number().min(0),
  overtimeEnabled: z.boolean(),
  overtimeRateType: z.enum(['FIXED_HOURLY', 'MULTIPLIER']),
  overtimeRateValue: z.number().min(0).nullable(),
})

export type CreateEmployeeFormValues = z.infer<
  typeof createEmployeeFormSchema
>

export const updateEmployeeFormSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  designation: z.string().trim().min(2).max(100),
  department: z.string().trim().max(100),
  shiftId: z.string().transform((value) => value === '__none' ? null : value),
  monthlySalary: z.number().min(0),
  dailyWageRate: z.number().min(0),
  overtimeEnabled: z.boolean(),
  overtimeRateType: z.enum(['FIXED_HOURLY', 'MULTIPLIER']),
  overtimeRateValue: z.number().min(0).nullable(),
  workingDaysPerMonth: z.number().int().min(1).max(31).nullable(),
  annual: z.number().min(0).nullable(),
  casual: z.number().min(0).nullable(),
  sick: z.number().min(0).nullable(),
})

export type UpdateEmployeeFormValues = z.infer<
  typeof updateEmployeeFormSchema
>

const reviewedBalance = z.string()
  .trim()
  .min(1, 'Enter the reviewed balance')
  .refine((value) => Number.isFinite(Number(value)) && Number(value) >= 0, {
    message: 'Enter a non-negative number',
  })
  .transform(Number)

export const legacyLeaveReviewFormSchema = z.object({
  annual: reviewedBalance,
  casual: reviewedBalance,
  sick: reviewedBalance,
})

export type LegacyLeaveReviewFormValues = z.infer<
  typeof legacyLeaveReviewFormSchema
>

export const leaveRequestFormSchema = z.object({
  leaveType: z.enum(['ANNUAL', 'CASUAL', 'SICK', 'UNPAID']),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  reason: z.string().trim().min(1).max(1000),
}).refine(
  (values) =>
    !values.startDate ||
    !values.endDate ||
    values.startDate <= values.endDate,
  { message: 'End date must be on or after start date', path: ['endDate'] },
)

export type LeaveRequestFormValues = z.infer<typeof leaveRequestFormSchema>

export const policyFormSchema = z.object({
  workingDaysPerMonth: z.number().int().min(1).max(31),
  standardShiftHours: z.number().min(1).max(24),
  defaultProbationDays: z.number().int().min(0).max(365),
  allowCasualLeaveInProbation: z.boolean(),
  allowSickLeaveInProbation: z.boolean(),
  defaultQuotas: z.object({
    annual: z.number().min(0),
    casual: z.number().min(0),
    sick: z.number().min(0),
  }),
  defaultOvertimeMultiplier: z.number().min(0).max(10),
  allowNegativeLeaveBalance: z.boolean(),
  applySandwichRule: z.boolean(),
  graceLateMinutes: z.number().int().min(0).max(1440),
  weeklyOffDays: z.array(z.number().int().min(0).max(6)).max(7),
  scheduleOverrides: z.array(z.object({
    name: z.string().trim().min(1).max(100),
    startDate: z.string().min(1),
    endDate: z.string().min(1),
    standardShiftHours: z.number().min(1).max(24),
    overtimeMultiplier: z.number().min(0).max(10),
  })),
  publicHolidays: z.array(z.object({
    date: z.string().min(1),
    name: z.string().trim().min(1).max(100),
  })),
}).superRefine((policy, context) => {
  const overrides = [...policy.scheduleOverrides].sort(
    (left, right) => left.startDate.localeCompare(right.startDate),
  )
  overrides.forEach((override, index) => {
    if (override.endDate < override.startDate) {
      context.addIssue({
        code: 'custom',
        message: 'End date must be on or after start date',
        path: ['scheduleOverrides', index, 'endDate'],
      })
    }
    if (index > 0 && overrides[index - 1].endDate >= override.startDate) {
      context.addIssue({
        code: 'custom',
        message: 'Seasonal date ranges cannot overlap',
        path: ['scheduleOverrides', index, 'startDate'],
      })
    }
  })
  if (new Set(policy.weeklyOffDays).size !== policy.weeklyOffDays.length) {
    context.addIssue({
      code: 'custom',
      message: 'Select each weekly off-day only once',
      path: ['weeklyOffDays'],
    })
  }
})

export type PolicyFormValues = z.infer<typeof policyFormSchema>

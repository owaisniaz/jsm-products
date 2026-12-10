import { apiClient } from '@/shared/api/axios-instance'
import type {
  PaginatedResponse,
  PaginationParams,
} from '@/shared/lib/pagination/pagination.types'

export type EmploymentType = 'PROBATION' | 'PERMANENT' | 'DAILY_WAGE'
export type LeaveType = 'ANNUAL' | 'CASUAL' | 'SICK' | 'UNPAID'
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type AttendanceStatus =
  | 'PRESENT'
  | 'ABSENT'
  | 'HALF_DAY'
  | 'LATE'
  | 'ON_LEAVE'
  | 'HOLIDAY'

export interface EmployeeCompensation {
  monthlySalary: number
  dailyWageRate: number
  overtimeEnabled: boolean
  overtimeRateType: 'FIXED_HOURLY' | 'MULTIPLIER'
  overtimeRateValue: number | null
}

export interface HrEmployee {
  id?: string
  _id?: string
  userId: string
  employeeCode: string
  fullName: string
  email?: string | null
  department?: string | null
  nic: string
  phoneNumber: string
  dateOfBirth: string
  designation: string
  reportingManagerId?: string | null
  reportingManagerName?: string | null
  shiftId?: string | null
  shift?: HrShift | null
  employmentType: EmploymentType
  joiningDate: string
  probationEndDate: string | null
  compensation: EmployeeCompensation
  policyOverrides: {
    workingDaysPerMonth: number | null
    annual: number | null
    casual: number | null
    sick: number | null
  }
  leaveBalances: {
    annual: number
    casual: number
    sick: number
    unpaidTaken: number
  }
  leaves?: {
    annual?: number
    paid?: number
    bonus?: number
  }
  legacyLeavesReviewedAt?: string | null
  isActive?: boolean
  pictureUrl?: string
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
  | 'CHECKED_OUT'

export interface EmployeeAttendanceSummary {
  date: string
  timeZone: string
  arrivingAt: string | null
  leftAt: string | null
  status: EmployeeAttendanceStatus
  lateMinutes: number | null
  actualWorkMinutes: number | null
  calculatedOvertimeMinutes: number | null
  approvedOvertimeMinutes: number
  recordedOvertimeMinutes: number
}

export interface EmployeeListItem extends HrEmployee {
  id: string
  userId: string
  email: string | null
  department: string | null
  reportingManagerName: string | null
  shift: HrShift | null
  isActive: boolean
  todayAttendance: EmployeeAttendanceSummary
}

export interface HrShift {
  id: string
  companyId: string
  name: string
  startTime: string
  endTime: string
  breakDurationMinutes: number
  workingDays: number[]
  gracePeriodMinutes: number
  isActive: boolean
}

export interface HrShiftInput {
  name: string
  startTime: string
  endTime: string
  breakDurationMinutes: number
  workingDays: number[]
  gracePeriodMinutes: number
  isActive: boolean
}

export interface EmployeeOption {
  id: string
  fullName: string
  employeeCode: string
}

export interface AttendanceRecord {
  id?: string
  _id?: string
  employeeId: string
  date: string
  arrivingTime: string | null
  leftTime: string | null
  status: AttendanceStatus
  leaveType: LeaveType | null
  overtimeHours: number
  arrivingAt?: string | null
  leftAt?: string | null
  remarks: string
}

export interface LeaveRequest {
  id?: string
  _id?: string
  employeeId: string
  leaveType: LeaveType
  startDate: string
  endDate: string
  leaveDates: string[]
  totalDays: number
  paidDays: number
  unpaidDays: number
  reason: string
  status: LeaveStatus
  reviewedAt: string | null
}

export interface HrPolicy {
  companyId: string
  workingDaysPerMonth: number
  standardShiftHours: number
  defaultProbationDays: number
  allowCasualLeaveInProbation: boolean
  allowSickLeaveInProbation: boolean
  defaultQuotas: { annual: number; casual: number; sick: number }
  defaultOvertimeMultiplier: number
  allowNegativeLeaveBalance: boolean
  applySandwichRule: boolean
  graceLateMinutes: number
  weeklyOffDays: number[]
  scheduleOverrides: {
    name: string
    startDate: string
    endDate: string
    standardShiftHours: number
    overtimeMultiplier: number
  }[]
  publicHolidays: { date: string; name: string }[]
}

export interface PayrollRow {
  employeeId: string
  employeeCode: string
  employeeName: string
  month: string
  calendarDays: number
  basePay: number
  overtimeHours: number
  overtimePay: number
  unpaidAbsenceDays: number
  unpaidLeaveDays: number
  deductions: number
  grossPay: number
  netPay: number
}

export interface Payslip extends PayrollRow {
  id?: string
  _id?: string
  generatedAt: string
}

export interface CreateEmployeeInput {
  email: string
  employeeCode: string
  fullName: string
  nic: string
  phoneNumber: string
  dateOfBirth: string
  designation?: string
  department?: string | null
  shiftId?: string | null
  employmentType: EmploymentType
  joiningDate: string
  compensation: EmployeeCompensation
  roleIds: string[]
}

export interface UpdateEmployeeInput {
  employeeCode?: string
  fullName?: string
  nic?: string
  phoneNumber?: string
  dateOfBirth?: string
  pictureAssetId?: string | null
  designation?: string
  department?: string | null
  shiftId?: string | null
  reportingManagerId?: string | null
  compensation?: EmployeeCompensation
  policyOverrides?: HrEmployee['policyOverrides']
}

export interface LegacyLeaveBalancesInput {
  annual: number
  casual: number
  sick: number
}

export interface AttendanceInput {
  employeeId: string
  date: string
  arrivingTime?: string | null
  leftTime?: string | null
  status: Exclude<AttendanceStatus, 'ON_LEAVE'>
  overtimeHours?: number
  remarks?: string
}

export type HrPolicyInput = Omit<HrPolicy, 'companyId'>

function dateQuery(start: string, end: string): string {
  const params = new URLSearchParams({ start, end })
  return `?${params.toString()}`
}

function employeePageQuery(params: PaginationParams): string {
  const search = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit),
  })
  if (params.search) search.set('search', params.search)
  if (params.sortBy) search.set('sortBy', params.sortBy)
  if (params.sortOrder) search.set('sortOrder', params.sortOrder)
  if (params.filters && Object.keys(params.filters).length) {
    search.set('filters', JSON.stringify(params.filters))
  }
  return `/hr/employees?${search.toString()}`
}

export const hrApi = {
  listEmployees: (params: PaginationParams) =>
    apiClient.get<PaginatedResponse<EmployeeListItem>>(employeePageQuery(params)),
  listEmployeeOptions: () =>
    apiClient.get<EmployeeOption[]>('/hr/employees/options'),
  deactivateEmployee: (id: string) =>
    apiClient.delete<HrEmployee>(`/hr/employees/${id}`),
  listShifts: (activeOnly = true) =>
    apiClient.get<HrShift[]>(`/hr/shifts?activeOnly=${activeOnly}`),
  createShift: (input: HrShiftInput) =>
    apiClient.post<HrShift, HrShiftInput>('/hr/shifts', input),
  updateShift: (id: string, input: HrShiftInput) =>
    apiClient.put<HrShift, HrShiftInput>(`/hr/shifts/${id}`, input),
  createEmployee: (input: CreateEmployeeInput) =>
    apiClient.post<{ id: string }, CreateEmployeeInput>('/hr/employees', input),
  updateEmployee: (id: string, input: UpdateEmployeeInput) =>
    apiClient.patch<HrEmployee, UpdateEmployeeInput>(
      `/hr/employees/${id}`,
      input,
    ),
  reviewLegacyLeaveBalances: (id: string, input: LegacyLeaveBalancesInput) =>
    apiClient.patch<HrEmployee, LegacyLeaveBalancesInput>(
      `/hr/employees/${id}/leave-balances/review`,
      input,
    ),
  getPolicy: () => apiClient.get<HrPolicy>('/hr/policy'),
  updatePolicy: (input: HrPolicyInput) =>
    apiClient.put<HrPolicy, HrPolicyInput>('/hr/policy', input),
  listAttendance: (start: string, end: string) =>
    apiClient.get<AttendanceRecord[]>(`/hr/attendance${dateQuery(start, end)}`),
  listMyAttendance: (start: string, end: string) =>
    apiClient.get<AttendanceRecord[]>(
      `/hr/attendance/me${dateQuery(start, end)}`,
    ),
  upsertAttendance: (entries: AttendanceInput[]) =>
    apiClient.put<{ saved: number }, { entries: AttendanceInput[] }>(
      '/hr/attendance',
      { entries },
    ),
  listMyLeaveRequests: () =>
    apiClient.get<LeaveRequest[]>('/hr/leave-requests/me'),
  listLeaveRequests: (status?: LeaveStatus) =>
    apiClient.get<LeaveRequest[]>(
      `/hr/leave-requests${status ? `?status=${status}` : ''}`,
    ),
  createLeaveRequest: (input: {
    leaveType: LeaveType
    startDate: string
    endDate: string
    reason: string
  }) =>
    apiClient.post<LeaveRequest, typeof input>('/hr/leave-requests', input),
  reviewLeaveRequest: (id: string, decision: 'APPROVED' | 'REJECTED') =>
    apiClient.patch<LeaveRequest, { decision: 'APPROVED' | 'REJECTED' }>(
      `/hr/leave-requests/${id}/review`,
      { decision },
    ),
  previewPayroll: (month: string) =>
    apiClient.get<PayrollRow[]>(`/hr/payroll/preview?month=${month}`),
  generatePayroll: (month: string) =>
    apiClient.post<Payslip[]>(`/hr/payroll/generate?month=${month}`),
  listMyPayslips: () => apiClient.get<Payslip[]>('/hr/payroll/me'),
}

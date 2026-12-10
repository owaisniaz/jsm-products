import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/modules/auth/store/useAuthStore'
import { hrApi } from '@/modules/hr/api/hr.api'
import type {
  AttendanceInput,
  CreateEmployeeInput,
  HrShiftInput,
  HrPolicyInput,
  LegacyLeaveBalancesInput,
  LeaveStatus,
  UpdateEmployeeInput,
} from '@/modules/hr/api/hr.api'
import type { PaginationParams } from '@/shared/lib/pagination/pagination.types'
import { usePaginatedDataQuery } from '@/shared/hooks/useDataTable'

function useCompanyId(): string | null {
  return useAuthStore((state) =>
    state.activeContext?.type === 'company'
      ? state.activeContext.companyId
      : null,
  )
}

export function hrQueryKeys(companyId: string | null) {
  return {
    all: ['tenant', companyId, 'hr'] as const,
    employees: ['tenant', companyId, 'hr', 'employees'] as const,
    employeeOptions: ['tenant', companyId, 'hr', 'employee-options'] as const,
    shifts: ['tenant', companyId, 'hr', 'shifts'] as const,
    policy: ['tenant', companyId, 'hr', 'policy'] as const,
    attendance: ['tenant', companyId, 'hr', 'attendance'] as const,
    myAttendance: ['tenant', companyId, 'hr', 'attendance', 'me'] as const,
    leaveRequests: ['tenant', companyId, 'hr', 'leave-requests'] as const,
    myLeaveRequests: ['tenant', companyId, 'hr', 'leave-requests', 'me'] as const,
    payroll: ['tenant', companyId, 'hr', 'payroll'] as const,
    myPayslips: ['tenant', companyId, 'hr', 'payroll', 'me'] as const,
  }
}

export function useHrEmployeesQuery(enabled = true) {
  const companyId = useCompanyId()
  return useQuery({
    queryKey: hrQueryKeys(companyId).employeeOptions,
    queryFn: hrApi.listEmployeeOptions,
    enabled: Boolean(companyId && enabled),
  })
}

export function useHrEmployeesPageQuery(
  params: PaginationParams,
  enabled = true,
) {
  const companyId = useCompanyId()
  return usePaginatedDataQuery({
    queryKey: hrQueryKeys(companyId).employees,
    params,
    queryFn: hrApi.listEmployees,
    enabled: Boolean(companyId && enabled),
  })
}

export function useHrShiftsQuery(activeOnly = true) {
  const companyId = useCompanyId()
  return useQuery({
    queryKey: [...hrQueryKeys(companyId).shifts, activeOnly],
    queryFn: () => hrApi.listShifts(activeOnly),
    enabled: Boolean(companyId),
  })
}

function invalidateEmployeeData(companyId: string | null, queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({
      queryKey: hrQueryKeys(companyId).employees,
    }),
    queryClient.invalidateQueries({
      queryKey: hrQueryKeys(companyId).employeeOptions,
    }),
  ])
}

export function useCreateEmployeeMutation() {
  const companyId = useCompanyId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateEmployeeInput) => hrApi.createEmployee(input),
    onSuccess: () => invalidateEmployeeData(companyId, queryClient),
  })
}

export function useUpdateEmployeeMutation() {
  const companyId = useCompanyId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string
      input: UpdateEmployeeInput
    }) => hrApi.updateEmployee(id, input),
    onSuccess: () => invalidateEmployeeData(companyId, queryClient),
  })
}

export function useDeactivateEmployeeMutation() {
  const companyId = useCompanyId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => hrApi.deactivateEmployee(id),
    onSuccess: () => invalidateEmployeeData(companyId, queryClient),
  })
}

export function useCreateHrShiftMutation() {
  const companyId = useCompanyId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: HrShiftInput) => hrApi.createShift(input),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: hrQueryKeys(companyId).shifts }),
        queryClient.invalidateQueries({ queryKey: hrQueryKeys(companyId).employees }),
      ]),
  })
}

export function useUpdateHrShiftMutation() {
  const companyId = useCompanyId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: HrShiftInput }) =>
      hrApi.updateShift(id, input),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: hrQueryKeys(companyId).shifts }),
        queryClient.invalidateQueries({ queryKey: hrQueryKeys(companyId).employees }),
      ]),
  })
}

export function useReviewLegacyLeaveBalancesMutation() {
  const companyId = useCompanyId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      balances,
    }: {
      id: string
      balances: LegacyLeaveBalancesInput
    }) => hrApi.reviewLegacyLeaveBalances(id, balances),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: hrQueryKeys(companyId).employees,
      }),
  })
}

export function useUpdateHrPolicyMutation() {
  const companyId = useCompanyId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: HrPolicyInput) => hrApi.updatePolicy(input),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: hrQueryKeys(companyId).policy }),
        queryClient.invalidateQueries({ queryKey: hrQueryKeys(companyId).payroll }),
      ]),
  })
}

export function useHrPolicyQuery() {
  const companyId = useCompanyId()
  return useQuery({
    queryKey: hrQueryKeys(companyId).policy,
    queryFn: hrApi.getPolicy,
    enabled: Boolean(companyId),
  })
}

export function useAttendanceQuery(
  start: string,
  end: string,
  selfOnly = false,
) {
  const companyId = useCompanyId()
  return useQuery({
    queryKey: [
      ...(selfOnly
        ? hrQueryKeys(companyId).myAttendance
        : hrQueryKeys(companyId).attendance),
      start,
      end,
    ],
    queryFn: () =>
      selfOnly
        ? hrApi.listMyAttendance(start, end)
        : hrApi.listAttendance(start, end),
    enabled: Boolean(companyId && start && end),
  })
}

export function useUpsertAttendanceMutation() {
  const companyId = useCompanyId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (entries: AttendanceInput[]) =>
      hrApi.upsertAttendance(entries),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: hrQueryKeys(companyId).attendance,
      }),
  })
}

export function useMyLeaveRequestsQuery(enabled = true) {
  const companyId = useCompanyId()
  return useQuery({
    queryKey: hrQueryKeys(companyId).myLeaveRequests,
    queryFn: hrApi.listMyLeaveRequests,
    enabled: Boolean(companyId && enabled),
  })
}

export function useLeaveRequestsQuery(
  status?: LeaveStatus,
  enabled = true,
) {
  const companyId = useCompanyId()
  return useQuery({
    queryKey: [...hrQueryKeys(companyId).leaveRequests, status ?? 'all'],
    queryFn: () => hrApi.listLeaveRequests(status),
    enabled: Boolean(companyId && enabled),
  })
}

export function useCreateLeaveRequestMutation() {
  const companyId = useCompanyId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: hrApi.createLeaveRequest,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: hrQueryKeys(companyId).myLeaveRequests,
        }),
        queryClient.invalidateQueries({
          queryKey: hrQueryKeys(companyId).leaveRequests,
        }),
      ]),
  })
}

export function useReviewLeaveRequestMutation() {
  const companyId = useCompanyId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      decision,
    }: {
      id: string
      decision: 'APPROVED' | 'REJECTED'
    }) => hrApi.reviewLeaveRequest(id, decision),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: hrQueryKeys(companyId).leaveRequests,
        }),
        queryClient.invalidateQueries({
          queryKey: hrQueryKeys(companyId).myLeaveRequests,
        }),
        queryClient.invalidateQueries({
          queryKey: hrQueryKeys(companyId).attendance,
        }),
        queryClient.invalidateQueries({
          queryKey: hrQueryKeys(companyId).myAttendance,
        }),
      ]),
  })
}

export function usePayrollPreviewQuery(month: string) {
  const companyId = useCompanyId()
  return useQuery({
    queryKey: [...hrQueryKeys(companyId).payroll, 'preview', month],
    queryFn: () => hrApi.previewPayroll(month),
    enabled: Boolean(companyId && /^\d{4}-(0[1-9]|1[0-2])$/.test(month)),
  })
}

export function useGeneratePayrollMutation() {
  const companyId = useCompanyId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: hrApi.generatePayroll,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: hrQueryKeys(companyId).payroll,
        }),
        queryClient.invalidateQueries({
          queryKey: hrQueryKeys(companyId).myPayslips,
        }),
      ]),
  })
}

export function useMyPayslipsQuery(enabled = true) {
  const companyId = useCompanyId()
  return useQuery({
    queryKey: hrQueryKeys(companyId).myPayslips,
    queryFn: hrApi.listMyPayslips,
    enabled: Boolean(companyId && enabled),
  })
}

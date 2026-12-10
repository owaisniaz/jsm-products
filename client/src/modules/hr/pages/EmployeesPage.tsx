import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import { useAuthStore } from '@/modules/auth/store/useAuthStore'
import type { EmployeeListItem } from '@/modules/hr/api/hr.api'
import { EmployeeFormDialog } from '@/modules/hr/components/EmployeeFormDialog'
import { createEmployeeColumns } from '@/modules/hr/components/employee-columns'
import {
  useDeactivateEmployeeMutation,
  useHrEmployeesPageQuery,
  useHrShiftsQuery,
  useReviewLegacyLeaveBalancesMutation,
} from '@/modules/hr/hooks/useHr'
import { useDataTable } from '@/shared/hooks/useDataTable'
import { DataTable } from '@/shared/components/data-table'
import type {
  DataTableBulkAction,
  DataTableFilterField,
} from '@/shared/components/data-table'
import {
  legacyLeaveReviewFormSchema,
  type LegacyLeaveReviewFormValues,
} from '@/modules/hr/schemas/hr.schemas'
import { HrPage } from '@/modules/hr/components/hr-ui'
import { RHFInput } from '@/shared/components/form/rhf-input'
import { Button } from '@/shared/components/ui/button'
import {
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'

export function EmployeesPage() {
  const table = useDataTable(10, [{ id: 'status', value: 'active' }])
  const employees = useHrEmployeesPageQuery(table.request)
  const shifts = useHrShiftsQuery(false)
  const identityRole = useAuthStore((state) => state.identityRole)
  const permissions = useAuthStore((state) => state.permissions)
  const canCreate =
    identityRole === 'SUPER_ADMIN' || permissions.includes('employee:create')
  const deactivate = useDeactivateEmployeeMutation()
  const [dialog, setDialog] = useState<
    { mode: 'create' } | { mode: 'edit'; employee: EmployeeListItem } | null
  >(null)
  const [deactivateTarget, setDeactivateTarget] =
    useState<EmployeeListItem | null>(null)
  const [reviewTarget, setReviewTarget] = useState<EmployeeListItem | null>(null)
  const columns = useMemo(
    () =>
      createEmployeeColumns({
        canManage: canCreate,
        onEdit: (employee) => setDialog({ mode: 'edit', employee }),
        onDeactivate: (employee) => {
          deactivate.reset()
          setDeactivateTarget(employee)
        },
        onReviewLeave: (employee) => setReviewTarget(employee),
      }),
    [canCreate, deactivate],
  )
  const pagination = table.pagination
  const onPaginationChange = table.onPaginationChange

  useEffect(() => {
    const totalPages = employees.data?.meta.totalPages
    if (
      totalPages !== undefined &&
      pagination.pageIndex + 1 > Math.max(totalPages, 1)
    ) {
      onPaginationChange({
        ...pagination,
        pageIndex: Math.max(totalPages - 1, 0),
      })
    }
  }, [
    employees.data?.meta.totalPages,
    onPaginationChange,
    pagination,
  ])

  const filterFields = useMemo<DataTableFilterField<EmployeeListItem>[]>(
    () => [
      {
        id: 'employmentType',
        label: 'Employment type',
        options: [
          { value: 'PROBATION', label: 'Probation' },
          { value: 'PERMANENT', label: 'Permanent' },
          { value: 'DAILY_WAGE', label: 'Daily wage' },
        ],
      },
      {
        id: 'status',
        label: 'Status',
        allValue: 'all',
        options: [
          { value: 'active', label: 'Active' },
          { value: 'inactive', label: 'Inactive' },
          { value: 'all', label: 'All statuses' },
        ],
      },
      {
        id: 'shiftId',
        label: 'Shift',
        options: (shifts.data ?? []).map((shift) => ({
          value: shift.id,
          label: shift.name,
        })),
      },
    ],
    [shifts.data],
  )
  const bulkActions = useMemo<DataTableBulkAction<EmployeeListItem>[]>(
    () => [{
      label: 'Export selected',
      icon: Download,
      onClick: (employees) => exportEmployeesCsv(employees),
    }],
    [],
  )
  return (
    <HrPage
      title="People"
      description="Search and manage company employees with server-calculated attendance summaries."
    >
      <DataTable
        columns={columns}
        data={employees.data?.data ?? []}
        state={table.state}
        onPaginationChange={table.onPaginationChange}
        onSortingChange={table.onSortingChange}
        onColumnFiltersChange={table.onColumnFiltersChange}
        onGlobalFilterChange={table.onGlobalFilterChange}
        onColumnVisibilityChange={table.onColumnVisibilityChange}
        onRowSelectionChange={table.onRowSelectionChange}
        manualPagination
        manualSorting
        manualFiltering
        enableMultiSort={false}
        pageCount={employees.data?.meta.totalPages ?? 0}
        totalRows={employees.data?.meta.totalRecords}
        isLoading={employees.isLoading}
        isFetching={employees.isFetching}
        error={employees.error}
        onRetry={() => void employees.refetch()}
        onRefresh={() => void employees.refetch()}
        filterFields={filterFields}
        enableRowSelection
        bulkActions={bulkActions}
        rightActions={canCreate && (
          <Button type="button" onClick={() => setDialog({ mode: 'create' })}>
            Add employee
          </Button>
        )}
        onResetFilters={() =>
          table.onColumnFiltersChange([{ id: 'status', value: 'all' }])
        }
        getRowId={(employee) => employee.id}
        emptyTitle="No employees found"
        emptyDescription="No employees match your search or filters."
      />
      {shifts.error && (
        <p className="text-sm text-destructive" role="alert">
          Shift filters are unavailable: {shifts.error.message}
        </p>
      )}
      {canCreate && dialog && (
        <EmployeeFormDialog
          key={dialog.mode === 'edit'
            ? `edit-${dialog.employee.id ?? dialog.employee._id ?? dialog.employee.userId}`
            : 'create'}
          employee={dialog.mode === 'edit' ? dialog.employee : null}
          onClose={() => setDialog(null)}
        />
      )}
      {deactivateTarget && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !deactivate.isPending) setDeactivateTarget(null)
          }}
        >
          <DialogContent
            onEscapeKeyDown={(event) => event.preventDefault()}
            onInteractOutside={(event) => event.preventDefault()}
          >
            <DialogHeader className="pr-10">
              <DialogTitle>Delete employee?</DialogTitle>
              <DialogDescription>
                {deactivateTarget.fullName} will be deactivated and lose access
                to this company. Attendance, leave, and payroll history will be
                retained.
              </DialogDescription>
            </DialogHeader>
            <DialogCloseButton
              disabled={deactivate.isPending}
              aria-label="Close delete confirmation"
            />
            {deactivate.error && (
              <p className="text-sm text-destructive" role="alert">
                {deactivate.error.message}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={deactivate.isPending}
                onClick={() => setDeactivateTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={deactivate.isPending}
                onClick={() =>
                  deactivate.mutate(deactivateTarget.id, {
                    onSuccess: () => setDeactivateTarget(null),
                  })
                }
              >
                {deactivate.isPending ? 'Deleting...' : 'Deactivate employee'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
      {reviewTarget && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setReviewTarget(null)
          }}
        >
          <DialogContent
            onEscapeKeyDown={(event) => event.preventDefault()}
            onInteractOutside={(event) => event.preventDefault()}
          >
            <DialogHeader className="pr-10">
              <DialogTitle>Review leave balances</DialogTitle>
              <DialogDescription>
                Confirm the legacy leave balances for {reviewTarget.fullName}.
              </DialogDescription>
            </DialogHeader>
            <DialogCloseButton aria-label="Close leave balance review" />
            <LegacyLeaveReviewForm
              employee={reviewTarget}
              employeeId={reviewTarget.id}
              onReviewed={() => setReviewTarget(null)}
            />
          </DialogContent>
        </Dialog>
      )}
    </HrPage>
  )
}

function exportEmployeesCsv(employees: EmployeeListItem[]) {
  const columns: Array<[string, (employee: EmployeeListItem) => string]> = [
    ['Employee ID', (employee) => employee.employeeCode],
    ['Name', (employee) => employee.fullName],
    ['Email', (employee) => employee.email ?? ''],
    ['Department', (employee) => employee.department ?? ''],
    ['Designation', (employee) => employee.designation],
    ['Employment type', (employee) => employee.employmentType],
  ]
  const escape = (value: string) => `"${value.replaceAll('"', '""')}"`
  const rows = [
    columns.map(([label]) => escape(label)).join(','),
    ...employees.map((employee) =>
      columns.map(([, getValue]) => escape(getValue(employee))).join(','),
    ),
  ]
  const url = URL.createObjectURL(
    new Blob([rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = 'selected-employees.csv'
  link.click()
  URL.revokeObjectURL(url)
}

function LegacyLeaveReviewForm({
  employee,
  employeeId,
  onReviewed,
}: {
  employee: EmployeeListItem
  employeeId: string
  onReviewed: () => void
}) {
  const mutation = useReviewLegacyLeaveBalancesMutation()
  const form = useForm<
    z.input<typeof legacyLeaveReviewFormSchema>,
    unknown,
    LegacyLeaveReviewFormValues
  >({
    resolver: zodResolver(legacyLeaveReviewFormSchema),
    defaultValues: { annual: '', casual: '', sick: '' },
  })

  function submit(values: LegacyLeaveReviewFormValues) {
    mutation.mutate(
      { id: employeeId, balances: values },
      { onSuccess: onReviewed },
    )
  }

  return (
    <div>
      <h3 className="font-semibold">Review legacy leave balances</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Existing values are preserved and shown for reference only. Confirm the
        annual, casual, and sick balances below; no automatic field mapping is
        applied.
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        Legacy: annual {employee.leaves?.annual ?? 0}, paid {employee.leaves?.paid ?? 0},
        bonus {employee.leaves?.bonus ?? 0}
      </p>
      <form
        className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={form.handleSubmit(submit)}
      >
        <RHFInput
          control={form.control}
          name="annual"
          label="Reviewed annual balance"
          type="number"
          min="0"
          step="0.5"
          disabled={mutation.isPending}
        />
        <RHFInput
          control={form.control}
          name="casual"
          label="Reviewed casual balance"
          type="number"
          min="0"
          step="0.5"
          disabled={mutation.isPending}
        />
        <RHFInput
          control={form.control}
          name="sick"
          label="Reviewed sick balance"
          type="number"
          min="0"
          step="0.5"
          disabled={mutation.isPending}
        />
        <div className="flex items-end justify-end">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving review...' : 'Confirm balances'}
          </Button>
        </div>
        {mutation.error && (
          <p className="text-sm text-destructive sm:col-span-2 lg:col-span-4" role="alert">
            {mutation.error.message}
          </p>
        )}
      </form>
    </div>
  )
}

import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import type { ReactNode } from 'react'
import { useAuthStore } from '@/modules/auth/store/useAuthStore'
import type { HrEmployee } from '@/modules/hr/api/hr.api'
import {
  useCreateEmployeeMutation,
  useHrEmployeesQuery,
  useReviewLegacyLeaveBalancesMutation,
  useUpdateEmployeeMutation,
} from '@/modules/hr/hooks/useHr'
import {
  createEmployeeFormSchema,
  type CreateEmployeeFormValues,
  updateEmployeeFormSchema,
  type UpdateEmployeeFormValues,
  legacyLeaveReviewFormSchema,
  type LegacyLeaveReviewFormValues,
} from '@/modules/hr/schemas/hr.schemas'
import { HrLoading, HrPage, HrQueryError } from '@/modules/hr/components/hr-ui'
import { Button } from '@/shared/components/ui/button'
import { Card } from '@/shared/components/ui/card'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'

const fieldClass = 'space-y-1.5'

export function EmployeesPage() {
  const employees = useHrEmployeesQuery()
  const identityRole = useAuthStore((state) => state.identityRole)
  const permissions = useAuthStore((state) => state.permissions)
  const canCreate =
    identityRole === 'SUPER_ADMIN' || permissions.includes('employee:create')
  const [formOpen, setFormOpen] = useState(false)

  return (
    <HrPage
      title="People"
      description="Manage employee records, employment details, and compensation for the active company."
    >
      {canCreate && (
        <div className="flex justify-end">
          <Button type="button" onClick={() => setFormOpen((open) => !open)}>
            {formOpen ? 'Close form' : 'Add employee'}
          </Button>
        </div>
      )}
      {formOpen && canCreate && (
        <CreateEmployeeForm onCreated={() => setFormOpen(false)} />
      )}
      {employees.isLoading ? (
        <HrLoading label="Loading employees..." />
      ) : employees.error ? (
        <HrQueryError
          message={employees.error.message}
          onRetry={() => void employees.refetch()}
        />
      ) : employees.data?.length ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Employee</th>
                  <th className="px-4 py-3 font-medium">Code</th>
                  <th className="px-4 py-3 font-medium">Designation</th>
                  <th className="px-4 py-3 font-medium">Employment</th>
                  <th className="px-4 py-3 text-right font-medium">Salary / rate</th>
                  {canCreate && <th className="px-4 py-3 text-right font-medium">Manage</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {employees.data.map((employee) => (
                  <EmployeeRow
                    key={employee.id ?? employee._id ?? employee.userId}
                    employee={employee}
                    canEdit={canCreate}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card className="p-8 text-center">
          <h2 className="font-medium">No employees yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Create an employee record to begin managing your team.
          </p>
        </Card>
      )}
    </HrPage>
  )
}

function EmployeeRow({
  employee,
  canEdit,
}: {
  employee: HrEmployee
  canEdit: boolean
}) {
  const [editing, setEditing] = useState(false)
  const [reviewingLegacyBalances, setReviewingLegacyBalances] = useState(false)
  const id = employee.id ?? employee._id ?? ''
  const needsLegacyReview = Boolean(
    employee.leaves && !employee.legacyLeavesReviewedAt,
  )
  return (
    <>
      <tr>
        <td className="px-4 py-3">
          <p className="font-medium text-foreground">{employee.fullName}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{employee.phoneNumber}</p>
        </td>
        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
          {employee.employeeCode}
        </td>
        <td className="px-4 py-3 text-muted-foreground">{employee.designation}</td>
        <td className="px-4 py-3">
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
            {employee.employmentType.replace('_', ' ')}
          </span>
        </td>
        <td className="px-4 py-3 text-right tabular-nums">
          {employee.employmentType === 'DAILY_WAGE'
            ? `${employee.compensation.dailyWageRate.toLocaleString()} / day`
            : employee.compensation.monthlySalary.toLocaleString()}
        </td>
        {canEdit && (
          <td className="px-4 py-3 text-right">
            <div className="flex flex-wrap justify-end gap-2">
              {needsLegacyReview && (
                <Button
                  type="button"
                  variant="secondary"
                  className="h-8 px-3"
                  onClick={() => {
                    setEditing(false)
                    setReviewingLegacyBalances((value) => !value)
                  }}
                >
                  {reviewingLegacyBalances ? 'Close review' : 'Review leave'}
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                className="h-8 px-3"
                onClick={() => {
                  setReviewingLegacyBalances(false)
                  setEditing((value) => !value)
                }}
              >
                {editing ? 'Close' : 'Edit'}
              </Button>
            </div>
          </td>
        )}
      </tr>
      {needsLegacyReview && reviewingLegacyBalances && (
        <tr>
          <td colSpan={6} className="bg-warning/5 p-4">
            <LegacyLeaveReviewForm
              employee={employee}
              employeeId={id}
              onReviewed={() => setReviewingLegacyBalances(false)}
            />
          </td>
        </tr>
      )}
      {editing && canEdit && (
        <tr>
          <td colSpan={6} className="bg-muted/20 p-4">
            <EditEmployeeForm
              employee={employee}
              employeeId={id}
              onSaved={() => setEditing(false)}
            />
          </td>
        </tr>
      )}
    </>
  )
}

function LegacyLeaveReviewForm({
  employee,
  employeeId,
  onReviewed,
}: {
  employee: HrEmployee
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
      <form className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={form.handleSubmit(submit)}>
        <FormField label="Reviewed annual balance" error={form.formState.errors.annual?.message}>
          <Input type="number" min="0" step="0.5" {...form.register('annual')} />
        </FormField>
        <FormField label="Reviewed casual balance" error={form.formState.errors.casual?.message}>
          <Input type="number" min="0" step="0.5" {...form.register('casual')} />
        </FormField>
        <FormField label="Reviewed sick balance" error={form.formState.errors.sick?.message}>
          <Input type="number" min="0" step="0.5" {...form.register('sick')} />
        </FormField>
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

function EditEmployeeForm({
  employee,
  employeeId,
  onSaved,
}: {
  employee: HrEmployee
  employeeId: string
  onSaved: () => void
}) {
  const mutation = useUpdateEmployeeMutation()
  const form = useForm<
    z.input<typeof updateEmployeeFormSchema>,
    unknown,
    UpdateEmployeeFormValues
  >({
    resolver: zodResolver(updateEmployeeFormSchema),
    defaultValues: {
      fullName: employee.fullName,
      designation: employee.designation,
      monthlySalary: employee.compensation.monthlySalary,
      dailyWageRate: employee.compensation.dailyWageRate,
      overtimeEnabled: employee.compensation.overtimeEnabled,
      overtimeRateType: employee.compensation.overtimeRateType,
      overtimeRateValue: employee.compensation.overtimeRateValue,
      workingDaysPerMonth: employee.policyOverrides.workingDaysPerMonth,
      annual: employee.policyOverrides.annual,
      casual: employee.policyOverrides.casual,
      sick: employee.policyOverrides.sick,
    },
  })

  function submit(values: UpdateEmployeeFormValues) {
    mutation.mutate({
      id: employeeId,
      input: {
        fullName: values.fullName,
        designation: values.designation,
        compensation: {
          monthlySalary: values.monthlySalary,
          dailyWageRate: values.dailyWageRate,
          overtimeEnabled: values.overtimeEnabled,
          overtimeRateType: values.overtimeRateType,
          overtimeRateValue: values.overtimeRateValue,
        },
        policyOverrides: {
          workingDaysPerMonth: values.workingDaysPerMonth,
          annual: values.annual,
          casual: values.casual,
          sick: values.sick,
        },
      },
    }, { onSuccess: onSaved })
  }

  return (
    <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={form.handleSubmit(submit)}>
      <FormField label="Full name" error={form.formState.errors.fullName?.message}>
        <Input {...form.register('fullName')} />
      </FormField>
      <FormField label="Designation" error={form.formState.errors.designation?.message}>
        <Input {...form.register('designation')} />
      </FormField>
      <FormField label="Monthly salary" error={form.formState.errors.monthlySalary?.message}>
        <Input type="number" min="0" step="0.01" {...form.register('monthlySalary', { valueAsNumber: true })} />
      </FormField>
      <FormField label="Daily wage rate" error={form.formState.errors.dailyWageRate?.message}>
        <Input type="number" min="0" step="0.01" {...form.register('dailyWageRate', { valueAsNumber: true })} />
      </FormField>
      <FormField label="Working days per month override" error={form.formState.errors.workingDaysPerMonth?.message}>
        <Input
          type="number"
          min="1"
          max="31"
          {...form.register('workingDaysPerMonth', {
            setValueAs: (value: string) => value === '' ? null : Number(value),
          })}
        />
      </FormField>
      <FormField label="Annual leave quota override" error={form.formState.errors.annual?.message}>
        <Input type="number" min="0" {...form.register('annual', {
          setValueAs: (value: string) => value === '' ? null : Number(value),
        })} />
      </FormField>
      <FormField label="Casual leave quota override" error={form.formState.errors.casual?.message}>
        <Input type="number" min="0" {...form.register('casual', {
          setValueAs: (value: string) => value === '' ? null : Number(value),
        })} />
      </FormField>
      <FormField label="Sick leave quota override" error={form.formState.errors.sick?.message}>
        <Input type="number" min="0" {...form.register('sick', {
          setValueAs: (value: string) => value === '' ? null : Number(value),
        })} />
      </FormField>
      <FormField label="Overtime rate type" error={form.formState.errors.overtimeRateType?.message}>
        <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" {...form.register('overtimeRateType')}>
          <option value="MULTIPLIER">Policy multiplier</option>
          <option value="FIXED_HOURLY">Fixed hourly</option>
        </select>
      </FormField>
      <FormField label="Overtime rate value" error={form.formState.errors.overtimeRateValue?.message}>
        <Input type="number" min="0" step="0.01" {...form.register('overtimeRateValue', {
          setValueAs: (value: string) => value === '' ? null : Number(value),
        })} />
      </FormField>
      <label className="flex items-center gap-2 self-end text-sm">
        <input type="checkbox" className="h-4 w-4 accent-primary" {...form.register('overtimeEnabled')} />
        Overtime enabled
      </label>
      <div className="flex items-end justify-end gap-2 sm:col-span-2 lg:col-span-4">
        {mutation.error && <p className="mr-auto text-sm text-destructive" role="alert">{mutation.error.message}</p>}
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving...' : 'Save employee'}
        </Button>
      </div>
    </form>
  )
}

function CreateEmployeeForm({ onCreated }: { onCreated: () => void }) {
  const mutation = useCreateEmployeeMutation()
  const form = useForm<
    z.input<typeof createEmployeeFormSchema>,
    unknown,
    CreateEmployeeFormValues
  >({
    resolver: zodResolver(createEmployeeFormSchema),
    defaultValues: {
      email: '',
      employeeCode: '',
      fullName: '',
      nic: '',
      phoneNumber: '',
      dateOfBirth: '',
      designation: '',
      employmentType: 'PROBATION',
      joiningDate: new Date().toISOString().slice(0, 10),
      monthlySalary: 0,
      dailyWageRate: 0,
      overtimeEnabled: false,
      overtimeRateType: 'MULTIPLIER',
      overtimeRateValue: null,
    },
  })

  function submit(values: CreateEmployeeFormValues) {
    mutation.mutate(
      {
        email: values.email,
        employeeCode: values.employeeCode,
        fullName: values.fullName,
        nic: values.nic,
        phoneNumber: values.phoneNumber,
        dateOfBirth: values.dateOfBirth,
        designation: values.designation,
        employmentType: values.employmentType,
        joiningDate: values.joiningDate,
        roleIds: [],
        compensation: {
          monthlySalary: values.monthlySalary,
          dailyWageRate: values.dailyWageRate,
          overtimeEnabled: values.overtimeEnabled,
          overtimeRateType: values.overtimeRateType,
          overtimeRateValue: values.overtimeRateValue,
        },
      },
      {
        onSuccess: () => {
          form.reset()
          onCreated()
        },
      },
    )
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-5">
        <h2 className="font-semibold">New employee</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          The employee receives an invitation after the record is saved.
        </p>
      </div>
      <form
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        onSubmit={form.handleSubmit(submit)}
        aria-busy={mutation.isPending}
      >
        <FormField label="Work email" error={form.formState.errors.email?.message}>
          <Input id="employee-email" type="email" autoComplete="email" {...form.register('email')} />
        </FormField>
        <FormField label="Employee code" error={form.formState.errors.employeeCode?.message}>
          <Input id="employee-code" {...form.register('employeeCode')} />
        </FormField>
        <FormField label="Full name" error={form.formState.errors.fullName?.message}>
          <Input id="employee-name" {...form.register('fullName')} />
        </FormField>
        <FormField label="National ID" error={form.formState.errors.nic?.message}>
          <Input id="employee-nic" {...form.register('nic')} />
        </FormField>
        <FormField label="Phone number" error={form.formState.errors.phoneNumber?.message}>
          <Input id="employee-phone" type="tel" {...form.register('phoneNumber')} />
        </FormField>
        <FormField label="Date of birth" error={form.formState.errors.dateOfBirth?.message}>
          <Input id="employee-date-of-birth" type="date" {...form.register('dateOfBirth')} />
        </FormField>
        <FormField label="Designation" error={form.formState.errors.designation?.message}>
          <Input id="employee-designation" {...form.register('designation')} />
        </FormField>
        <FormField label="Employment type" error={form.formState.errors.employmentType?.message}>
          <select
            id="employee-employment-type"
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            {...form.register('employmentType')}
          >
            <option value="PROBATION">Probation</option>
            <option value="PERMANENT">Permanent</option>
            <option value="DAILY_WAGE">Daily wage</option>
          </select>
        </FormField>
        <FormField label="Joining date" error={form.formState.errors.joiningDate?.message}>
          <Input id="employee-joining-date" type="date" {...form.register('joiningDate')} />
        </FormField>
        <FormField label="Monthly salary" error={form.formState.errors.monthlySalary?.message}>
          <Input
            id="employee-monthly-salary"
            type="number"
            min="0"
            step="0.01"
            {...form.register('monthlySalary', { valueAsNumber: true })}
          />
        </FormField>
        <FormField label="Daily wage rate" error={form.formState.errors.dailyWageRate?.message}>
          <Input
            id="employee-daily-wage"
            type="number"
            min="0"
            step="0.01"
            {...form.register('dailyWageRate', { valueAsNumber: true })}
          />
        </FormField>
        <FormField label="Overtime rate type" error={form.formState.errors.overtimeRateType?.message}>
          <select
            id="employee-overtime-rate-type"
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            {...form.register('overtimeRateType')}
          >
            <option value="MULTIPLIER">Policy multiplier</option>
            <option value="FIXED_HOURLY">Fixed hourly rate</option>
          </select>
        </FormField>
        <FormField label="Overtime rate value" error={form.formState.errors.overtimeRateValue?.message}>
          <Input
            id="employee-overtime-rate-value"
            type="number"
            min="0"
            step="0.01"
            {...form.register('overtimeRateValue', {
              setValueAs: (value: string) => value === '' ? null : Number(value),
            })}
          />
        </FormField>
        <label className="flex min-h-10 items-center gap-2 self-end text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary"
            {...form.register('overtimeEnabled')}
          />
          Overtime enabled
        </label>
        {mutation.error && (
          <p className="sm:col-span-2 lg:col-span-3 text-sm text-destructive" role="alert">
            {mutation.error.message}
          </p>
        )}
        <div className="flex justify-end sm:col-span-2 lg:col-span-3">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Creating employee...' : 'Create employee'}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function FormField({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: ReactNode
}) {
  return (
    <Label className={`block ${fieldClass}`}>
      {label}
      {children}
      {error && <span className="block text-xs text-destructive">{error}</span>}
    </Label>
  )
}

import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import type { HrEmployee } from '@/modules/hr/api/hr.api'
import {
  useCreateEmployeeMutation,
  useHrShiftsQuery,
  useUpdateEmployeeMutation,
} from '@/modules/hr/hooks/useHr'
import {
  createEmployeeFormSchema,
  updateEmployeeFormSchema,
} from '@/modules/hr/schemas/hr.schemas'
import {
  HrCheckboxField,
  HrSelectField,
} from '@/modules/hr/components/hr-form-fields'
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

const employeeFormSchema = z.discriminatedUnion('mode', [
  createEmployeeFormSchema.extend({ mode: z.literal('create') }),
  updateEmployeeFormSchema.extend({ mode: z.literal('edit') }),
])

type EmployeeFormInput = z.input<typeof employeeFormSchema>
type EmployeeFormValues = z.output<typeof employeeFormSchema>

function createDefaults(today: string) {
  return {
    mode: 'create' as const,
    email: '',
    employeeCode: '',
    fullName: '',
    nic: '',
    phoneNumber: '',
    dateOfBirth: '',
    designation: '',
    department: '',
    shiftId: '__none',
    employmentType: 'PROBATION' as const,
    joiningDate: today,
    monthlySalary: 0,
    dailyWageRate: 0,
    overtimeEnabled: false,
    overtimeRateType: 'MULTIPLIER' as const,
    overtimeRateValue: null,
  }
}

function editDefaults(employee: HrEmployee) {
  return {
    mode: 'edit' as const,
    fullName: employee.fullName,
    designation: employee.designation,
    department: employee.department ?? '',
    shiftId: employee.shift?.id ?? '__none',
    monthlySalary: employee.compensation.monthlySalary,
    dailyWageRate: employee.compensation.dailyWageRate,
    overtimeEnabled: employee.compensation.overtimeEnabled,
    overtimeRateType: employee.compensation.overtimeRateType,
    overtimeRateValue: employee.compensation.overtimeRateValue,
    workingDaysPerMonth: employee.policyOverrides.workingDaysPerMonth,
    annual: employee.policyOverrides.annual,
    casual: employee.policyOverrides.casual,
    sick: employee.policyOverrides.sick,
  }
}

export function EmployeeFormDialog({
  employee,
  onClose,
}: {
  employee: HrEmployee | null
  onClose: () => void
}) {
  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  const createMutation = useCreateEmployeeMutation()
  const updateMutation = useUpdateEmployeeMutation()
  const shifts = useHrShiftsQuery(false)
  const isPending = createMutation.isPending || updateMutation.isPending
  const form = useForm<EmployeeFormInput, unknown, EmployeeFormValues>({
    resolver: zodResolver(employeeFormSchema),
    defaultValues: employee ? editDefaults(employee) : createDefaults(today),
  })
  const { reset } = form

  useEffect(() => {
    reset(employee ? editDefaults(employee) : createDefaults(today))
  }, [employee, reset, today])

  function submit(values: EmployeeFormValues) {
    if (values.mode === 'create') {
      createMutation.mutate(
        {
          email: values.email,
          employeeCode: values.employeeCode,
          fullName: values.fullName,
          nic: values.nic,
          phoneNumber: values.phoneNumber,
          dateOfBirth: values.dateOfBirth,
          designation: values.designation,
          department: values.department || null,
          shiftId: values.shiftId,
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
            form.reset(createDefaults(today))
            onClose()
          },
        },
      )
      return
    }

    updateMutation.mutate(
      {
        id: employee?.id ?? employee?._id ?? '',
        input: {
          fullName: values.fullName,
          designation: values.designation,
          department: values.department || null,
          shiftId: values.shiftId,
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
      },
      { onSuccess: onClose },
    )
  }

  function requestClose() {
    if (!isPending) onClose()
  }

  const mutationError = employee ? updateMutation.error : createMutation.error

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) requestClose()
      }}
    >
      <DialogContent
        className="max-w-4xl"
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader className="pr-10">
          <DialogTitle>{employee ? 'Edit employee' : 'Add employee'}</DialogTitle>
          <DialogDescription>
            {employee
              ? 'Update this employee’s personal, employment, and compensation details.'
              : 'Create an employee record and send an invitation.'}
          </DialogDescription>
        </DialogHeader>
        <DialogCloseButton disabled={isPending} aria-label="Close employee form" />
        <form
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          onSubmit={form.handleSubmit(submit)}
          aria-busy={isPending}
        >
          {!employee && (
            <>
              <RHFInput control={form.control} name="email" label="Work email" type="email" autoComplete="email" disabled={isPending} />
              <RHFInput control={form.control} name="employeeCode" label="Employee code" disabled={isPending} />
            </>
          )}
          <RHFInput control={form.control} name="fullName" label="Full name" disabled={isPending} />
          {!employee && (
            <>
              <RHFInput control={form.control} name="nic" label="National ID" disabled={isPending} />
              <RHFInput control={form.control} name="phoneNumber" label="Phone number" type="tel" disabled={isPending} />
              <RHFInput control={form.control} name="dateOfBirth" label="Date of birth" type="date" disabled={isPending} />
            </>
          )}
          <RHFInput control={form.control} name="designation" label="Designation" disabled={isPending} />
          <RHFInput control={form.control} name="department" label="Department" disabled={isPending} />
          <HrSelectField
            control={form.control}
            name="shiftId"
            label="Shift assignment"
            placeholder="No shift assigned"
            disabled={isPending || shifts.isLoading || Boolean(shifts.error)}
            options={[
              { value: '__none', label: 'No shift' },
              ...(shifts.data ?? [])
                .filter((shift) => shift.isActive || shift.id === employee?.shift?.id)
                .map((shift) => ({
                  value: shift.id,
                  label: `${shift.name} (${shift.startTime}–${shift.endTime})${shift.isActive ? '' : ' — inactive'}`,
                })),
            ]}
          />
          {shifts.error && (
            <p className="text-sm text-destructive sm:col-span-2 lg:col-span-3" role="alert">
              Unable to load company shifts: {shifts.error.message}
            </p>
          )}
          {!employee && (
            <>
              <HrSelectField
                control={form.control}
                name="employmentType"
                label="Employment type"
                placeholder="Select employment type"
                disabled={isPending}
                options={[
                  { value: 'PROBATION', label: 'Probation' },
                  { value: 'PERMANENT', label: 'Permanent' },
                  { value: 'DAILY_WAGE', label: 'Daily wage' },
                ]}
              />
              <RHFInput control={form.control} name="joiningDate" label="Joining date" type="date" disabled={isPending} />
            </>
          )}
          <RHFInput control={form.control} name="monthlySalary" label="Monthly salary" type="number" min="0" step="0.01" valueAsNumber disabled={isPending} />
          <RHFInput control={form.control} name="dailyWageRate" label="Daily wage rate" type="number" min="0" step="0.01" valueAsNumber disabled={isPending} />
          <HrSelectField
            control={form.control}
            name="overtimeRateType"
            label="Overtime rate type"
            placeholder="Select overtime rate type"
            disabled={isPending}
            options={[
              { value: 'MULTIPLIER', label: 'Policy multiplier' },
              { value: 'FIXED_HOURLY', label: 'Fixed hourly rate' },
            ]}
          />
          <RHFInput
            control={form.control}
            name="overtimeRateValue"
            label="Overtime rate value"
            type="number"
            min="0"
            step="0.01"
            setValueAs={(value) => value === '' ? null : Number(value)}
            disabled={isPending}
          />
          <HrCheckboxField control={form.control} name="overtimeEnabled" label="Overtime enabled" disabled={isPending} />
          {employee && (
            <>
              <RHFInput
                control={form.control}
                name="workingDaysPerMonth"
                label="Working days per month override"
                type="number"
                min="1"
                max="31"
                setValueAs={(value) => value === '' ? null : Number(value)}
                disabled={isPending}
              />
              <RHFInput control={form.control} name="annual" label="Annual leave quota override" type="number" min="0" setValueAs={(value) => value === '' ? null : Number(value)} disabled={isPending} />
              <RHFInput control={form.control} name="casual" label="Casual leave quota override" type="number" min="0" setValueAs={(value) => value === '' ? null : Number(value)} disabled={isPending} />
              <RHFInput control={form.control} name="sick" label="Sick leave quota override" type="number" min="0" setValueAs={(value) => value === '' ? null : Number(value)} disabled={isPending} />
            </>
          )}
          {mutationError && (
            <p className="text-sm text-destructive sm:col-span-2 lg:col-span-3" role="alert">
              {mutationError.message}
            </p>
          )}
          <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
            <Button type="button" variant="secondary" disabled={isPending} onClick={requestClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending
                ? employee ? 'Saving employee...' : 'Creating employee...'
                : employee ? 'Save employee' : 'Create employee'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

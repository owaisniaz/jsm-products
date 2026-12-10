import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2 } from 'lucide-react'
import { useEffect } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { useAuthStore } from '@/modules/auth/store/useAuthStore'
import type { PolicyFormValues } from '@/modules/hr/schemas/hr.schemas'
import { policyFormSchema } from '@/modules/hr/schemas/hr.schemas'
import {
  useHrPolicyQuery,
  useUpdateHrPolicyMutation,
} from '@/modules/hr/hooks/useHr'
import { HrLoading, HrPage, HrQueryError } from '@/modules/hr/components/hr-ui'
import { HrCheckboxField } from '@/modules/hr/components/hr-form-fields'
import { RHFInput } from '@/shared/components/form/rhf-input'
import { Button } from '@/shared/components/ui/button'
import { Card } from '@/shared/components/ui/card'
import { CompanyTimezoneForm } from '@/modules/hr/components/CompanyTimezoneForm'
import { ShiftManagementCard } from '@/modules/hr/components/ShiftManagementCard'

const weekDays = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
]

const defaultValues: PolicyFormValues = {
  workingDaysPerMonth: 26,
  standardShiftHours: 8,
  defaultProbationDays: 90,
  allowCasualLeaveInProbation: true,
  allowSickLeaveInProbation: true,
  defaultQuotas: { annual: 14, casual: 10, sick: 8 },
  defaultOvertimeMultiplier: 1.5,
  allowNegativeLeaveBalance: false,
  applySandwichRule: false,
  graceLateMinutes: 15,
  weeklyOffDays: [5, 6],
  scheduleOverrides: [],
  publicHolidays: [],
}

function dateInputValue(value: string): string {
  return value.slice(0, 10)
}

export function HrPolicyPage() {
  const identityRole = useAuthStore((state) => state.identityRole)
  const policy = useHrPolicyQuery()
  const update = useUpdateHrPolicyMutation()
  const form = useForm<PolicyFormValues>({
    resolver: zodResolver(policyFormSchema),
    defaultValues,
  })
  const overrides = useFieldArray({
    control: form.control,
    name: 'scheduleOverrides',
  })
  const holidays = useFieldArray({
    control: form.control,
    name: 'publicHolidays',
  })

  useEffect(() => {
    if (!policy.data) return
    form.reset({
      workingDaysPerMonth: policy.data.workingDaysPerMonth,
      standardShiftHours: policy.data.standardShiftHours,
      defaultProbationDays: policy.data.defaultProbationDays,
      allowCasualLeaveInProbation: policy.data.allowCasualLeaveInProbation,
      allowSickLeaveInProbation: policy.data.allowSickLeaveInProbation,
      defaultQuotas: policy.data.defaultQuotas,
      defaultOvertimeMultiplier: policy.data.defaultOvertimeMultiplier,
      allowNegativeLeaveBalance: policy.data.allowNegativeLeaveBalance,
      applySandwichRule: policy.data.applySandwichRule,
      graceLateMinutes: policy.data.graceLateMinutes,
      weeklyOffDays: policy.data.weeklyOffDays,
      scheduleOverrides: policy.data.scheduleOverrides.map((entry) => ({
        ...entry,
        startDate: dateInputValue(entry.startDate),
        endDate: dateInputValue(entry.endDate),
      })),
      publicHolidays: policy.data.publicHolidays.map((holiday) => ({
        ...holiday,
        date: dateInputValue(holiday.date),
      })),
    })
  }, [form, policy.data])

  if (policy.isLoading) return (
    <HrPage title="HR policy" description="Configure company-wide HR rules.">
      <HrLoading label="Loading company policy..." />
    </HrPage>
  )

  if (policy.error) return (
    <HrPage title="HR policy" description="Configure company-wide HR rules.">
      <HrQueryError
        message={policy.error.message}
        onRetry={() => void policy.refetch()}
      />
    </HrPage>
  )

  function submit(values: PolicyFormValues) {
    update.mutate(values)
  }

  return (
    <HrPage
      title="HR policy"
      description="Set the working calendar, leave balances, probation rules, and effective-dated seasonal shift and overtime policies."
    >
      <form className="space-y-5" onSubmit={form.handleSubmit(submit)}>
        {identityRole === 'SUPER_ADMIN' && <CompanyTimezoneForm />}
        <ShiftManagementCard />
        <Card className="p-5">
          <h2 className="font-semibold">Work schedule</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <RHFInput control={form.control} name="workingDaysPerMonth" label="Working days per month" type="number" min="1" max="31" valueAsNumber disabled={update.isPending} />
            <RHFInput control={form.control} name="standardShiftHours" label="Standard shift hours" type="number" min="1" max="24" step="0.5" valueAsNumber disabled={update.isPending} />
            <RHFInput control={form.control} name="defaultOvertimeMultiplier" label="Default overtime multiplier" type="number" min="0" max="10" step="0.1" valueAsNumber disabled={update.isPending} />
            <RHFInput control={form.control} name="graceLateMinutes" label="Late grace (minutes)" type="number" min="0" max="1440" valueAsNumber disabled={update.isPending} />
          </div>
          <fieldset className="mt-5">
            <legend className="text-sm font-medium">Weekly off-days</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {weekDays.map((day) => (
                <HrCheckboxField
                  key={day.value}
                  control={form.control}
                  name="weeklyOffDays"
                  id={`weekly-off-day-${day.value}`}
                  checkedValue={day.value}
                  label={day.label}
                  variant="chip"
                  disabled={update.isPending}
                />
              ))}
            </div>
          </fieldset>
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold">Probation and leave</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <RHFInput control={form.control} name="defaultProbationDays" label="Probation days" type="number" min="0" max="365" valueAsNumber disabled={update.isPending} />
            <RHFInput control={form.control} name="defaultQuotas.annual" label="Annual leave quota" type="number" min="0" valueAsNumber disabled={update.isPending} />
            <RHFInput control={form.control} name="defaultQuotas.casual" label="Casual leave quota" type="number" min="0" valueAsNumber disabled={update.isPending} />
            <RHFInput control={form.control} name="defaultQuotas.sick" label="Sick leave quota" type="number" min="0" valueAsNumber disabled={update.isPending} />
          </div>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
            <HrCheckboxField control={form.control} name="allowCasualLeaveInProbation" label="Allow casual leave during probation" disabled={update.isPending} />
            <HrCheckboxField control={form.control} name="allowSickLeaveInProbation" label="Allow sick leave during probation" disabled={update.isPending} />
            <HrCheckboxField control={form.control} name="allowNegativeLeaveBalance" label="Allow negative paid leave balances" disabled={update.isPending} />
            <HrCheckboxField control={form.control} name="applySandwichRule" label="Apply sandwich rule to weekly off-days" disabled={update.isPending} />
          </div>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            Public holidays remain paid. The sandwich rule applies only when explicitly enabled.
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Seasonal schedules</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Effective date ranges override shift hours and overtime multipliers.
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              className="gap-2"
              disabled={update.isPending}
              onClick={() => overrides.append({
                name: '',
                startDate: '',
                endDate: '',
                standardShiftHours: 8,
                overtimeMultiplier: 1.5,
              })}
            >
              <Plus aria-hidden="true" size={16} /> Add schedule
            </Button>
          </div>
          <div className="mt-4 space-y-3">
            {overrides.fields.map((field, index) => (
              <div key={field.id} className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-2 lg:grid-cols-6">
                <RHFInput control={form.control} name={`scheduleOverrides.${index}.name`} label="Name" disabled={update.isPending} />
                <RHFInput control={form.control} name={`scheduleOverrides.${index}.startDate`} label="Starts" type="date" disabled={update.isPending} />
                <RHFInput control={form.control} name={`scheduleOverrides.${index}.endDate`} label="Ends" type="date" disabled={update.isPending} />
                <RHFInput control={form.control} name={`scheduleOverrides.${index}.standardShiftHours`} label="Shift hours" type="number" min="1" max="24" step="0.5" valueAsNumber disabled={update.isPending} />
                <RHFInput control={form.control} name={`scheduleOverrides.${index}.overtimeMultiplier`} label="OT multiplier" type="number" min="0" max="10" step="0.1" valueAsNumber disabled={update.isPending} />
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full gap-2"
                    aria-label={`Remove ${field.name || 'schedule'} override`}
                    disabled={update.isPending}
                    onClick={() => overrides.remove(index)}
                  >
                    <Trash2 aria-hidden="true" size={15} /> Remove
                  </Button>
                </div>
              </div>
            ))}
            {form.formState.errors.scheduleOverrides?.root?.message && (
              <p className="text-sm text-destructive" role="alert">
                {form.formState.errors.scheduleOverrides.root.message}
              </p>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Public holidays</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Holidays are excluded from working-day leave and unpaid absence deductions.
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              className="gap-2"
              disabled={update.isPending}
              onClick={() => holidays.append({ date: '', name: '' })}
            >
              <Plus aria-hidden="true" size={16} /> Add holiday
            </Button>
          </div>
          <div className="mt-4 space-y-3">
            {holidays.fields.map((field, index) => (
              <div key={field.id} className="grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
                <RHFInput control={form.control} name={`publicHolidays.${index}.date`} label="Date" type="date" disabled={update.isPending} />
                <RHFInput control={form.control} name={`publicHolidays.${index}.name`} label="Holiday name" disabled={update.isPending} />
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="secondary"
                    aria-label={`Remove ${field.name || 'holiday'}`}
                    disabled={update.isPending}
                    onClick={() => holidays.remove(index)}
                  >
                    <Trash2 aria-hidden="true" size={15} />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {update.error && (
          <p className="text-sm text-destructive" role="alert">
            {update.error.message}
          </p>
        )}
        {form.formState.errors.scheduleOverrides && (
          <p className="text-sm text-destructive" role="alert">
            Check seasonal schedule dates and ensure they do not overlap.
          </p>
        )}
        <div className="flex justify-end">
          <Button type="submit" disabled={update.isPending}>
            {update.isPending ? 'Saving policy...' : 'Save policy'}
          </Button>
        </div>
      </form>
    </HrPage>
  )
}

import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2 } from 'lucide-react'
import { useEffect } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import type {
  InputHTMLAttributes,
} from 'react'
import type { UseFormRegisterReturn } from 'react-hook-form'
import type { PolicyFormValues } from '@/modules/hr/schemas/hr.schemas'
import { policyFormSchema } from '@/modules/hr/schemas/hr.schemas'
import {
  useHrPolicyQuery,
  useUpdateHrPolicyMutation,
} from '@/modules/hr/hooks/useHr'
import { HrLoading, HrPage, HrQueryError } from '@/modules/hr/components/hr-ui'
import { Button } from '@/shared/components/ui/button'
import { Card } from '@/shared/components/ui/card'
import { Input } from '@/shared/components/ui/input'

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

  function toggleWeekDay(day: number, checked: boolean) {
    const selected = form.getValues('weeklyOffDays')
    form.setValue(
      'weeklyOffDays',
      checked ? [...selected, day].sort() : selected.filter((item) => item !== day),
      { shouldDirty: true, shouldValidate: true },
    )
  }

  return (
    <HrPage
      title="HR policy"
      description="Set the working calendar, leave balances, probation rules, and effective-dated seasonal shift and overtime policies."
    >
      <form className="space-y-5" onSubmit={form.handleSubmit(submit)}>
        <Card className="p-5">
          <h2 className="font-semibold">Work schedule</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <NumberField
              label="Working days per month"
              min={1}
              max={31}
              register={form.register('workingDaysPerMonth', { valueAsNumber: true })}
            />
            <NumberField
              label="Standard shift hours"
              min={1}
              max={24}
              step="0.5"
              register={form.register('standardShiftHours', { valueAsNumber: true })}
            />
            <NumberField
              label="Default overtime multiplier"
              min={0}
              max={10}
              step="0.1"
              register={form.register('defaultOvertimeMultiplier', { valueAsNumber: true })}
            />
            <NumberField
              label="Late grace (minutes)"
              min={0}
              max={1440}
              register={form.register('graceLateMinutes', { valueAsNumber: true })}
            />
          </div>
          <fieldset className="mt-5">
            <legend className="text-sm font-medium">Weekly off-days</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {weekDays.map((day) => {
                const checked = form.watch('weeklyOffDays').includes(day.value)
                return (
                  <label
                    key={day.value}
                    className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm transition-colors ${
                      checked
                        ? 'border-primary/30 bg-accent text-accent-foreground'
                        : 'border-border text-muted-foreground hover:bg-muted/50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(event) => toggleWeekDay(day.value, event.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    {day.label}
                  </label>
                )
              })}
            </div>
          </fieldset>
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold">Probation and leave</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <NumberField
              label="Probation days"
              min={0}
              max={365}
              register={form.register('defaultProbationDays', { valueAsNumber: true })}
            />
            <NumberField
              label="Annual leave quota"
              min={0}
              register={form.register('defaultQuotas.annual', { valueAsNumber: true })}
            />
            <NumberField
              label="Casual leave quota"
              min={0}
              register={form.register('defaultQuotas.casual', { valueAsNumber: true })}
            />
            <NumberField
              label="Sick leave quota"
              min={0}
              register={form.register('defaultQuotas.sick', { valueAsNumber: true })}
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
            <CheckboxField label="Allow casual leave during probation" {...form.register('allowCasualLeaveInProbation')} />
            <CheckboxField label="Allow sick leave during probation" {...form.register('allowSickLeaveInProbation')} />
            <CheckboxField label="Allow negative paid leave balances" {...form.register('allowNegativeLeaveBalance')} />
            <CheckboxField label="Apply sandwich rule to weekly off-days" {...form.register('applySandwichRule')} />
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
                <TextField label="Name" {...form.register(`scheduleOverrides.${index}.name`)} />
                <TextField label="Starts" type="date" {...form.register(`scheduleOverrides.${index}.startDate`)} />
                <TextField label="Ends" type="date" {...form.register(`scheduleOverrides.${index}.endDate`)} />
                <NumberField
                  label="Shift hours"
                  min={1}
                  max={24}
                  step="0.5"
                  register={form.register(`scheduleOverrides.${index}.standardShiftHours`, { valueAsNumber: true })}
                />
                <NumberField
                  label="OT multiplier"
                  min={0}
                  max={10}
                  step="0.1"
                  register={form.register(`scheduleOverrides.${index}.overtimeMultiplier`, { valueAsNumber: true })}
                />
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full gap-2"
                    aria-label={`Remove ${field.name || 'schedule'} override`}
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
              onClick={() => holidays.append({ date: '', name: '' })}
            >
              <Plus aria-hidden="true" size={16} /> Add holiday
            </Button>
          </div>
          <div className="mt-4 space-y-3">
            {holidays.fields.map((field, index) => (
              <div key={field.id} className="grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
                <TextField label="Date" type="date" {...form.register(`publicHolidays.${index}.date`)} />
                <TextField label="Holiday name" {...form.register(`publicHolidays.${index}.name`)} />
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="secondary"
                    aria-label={`Remove ${field.name || 'holiday'}`}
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

function NumberField({
  label,
  register,
  min,
  max,
  step,
}: {
  label: string
  register: UseFormRegisterReturn
  min?: number
  max?: number
  step?: string
}) {
  return (
    <label className="space-y-1.5 text-sm font-medium">
      {label}
      <Input
        type="number"
        min={min}
        max={max}
        step={step}
        {...register}
      />
    </label>
  )
}

function TextField({
  label,
  type = 'text',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="space-y-1.5 text-sm font-medium">
      {label}
      <Input type={type} {...props} />
    </label>
  )
}

function CheckboxField({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-foreground">
      <input type="checkbox" className="h-4 w-4 accent-primary" {...props} />
      {label}
    </label>
  )
}

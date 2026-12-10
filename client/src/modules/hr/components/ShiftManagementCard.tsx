import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import type { HrShift, HrShiftInput } from '@/modules/hr/api/hr.api'
import {
  useCreateHrShiftMutation,
  useHrShiftsQuery,
  useUpdateHrShiftMutation,
} from '@/modules/hr/hooks/useHr'
import { HrCheckboxField } from '@/modules/hr/components/hr-form-fields'
import { Button } from '@/shared/components/ui/button'
import { Card } from '@/shared/components/ui/card'
import { RHFInput } from '@/shared/components/form/rhf-input'
import {
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'

const shiftFormSchema = z.object({
  name: z.string().trim().min(1).max(100),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour HH:mm time.'),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour HH:mm time.'),
  breakDurationMinutes: z.number().int().min(0).max(1439),
  workingDays: z.array(z.number().int().min(0).max(6)).min(1, 'Select at least one working day.'),
  gracePeriodMinutes: z.number().int().min(0).max(1440),
  isActive: z.boolean(),
}).refine((value) => value.startTime !== value.endTime, {
  message: 'Shift start and end times must be different.',
  path: ['endTime'],
}).refine((value) => {
  const [startHour, startMinute] = value.startTime.split(':').map(Number)
  const [endHour, endMinute] = value.endTime.split(':').map(Number)
  const duration = (endHour * 60 + endMinute - (startHour * 60 + startMinute) + 1440) % 1440
  return value.breakDurationMinutes < duration
}, {
  message: 'Break duration must be shorter than the shift.',
  path: ['breakDurationMinutes'],
}).refine((value) => new Set(value.workingDays).size === value.workingDays.length, {
  message: 'Working days must not contain duplicates.',
  path: ['workingDays'],
})

type ShiftFormValues = z.infer<typeof shiftFormSchema>
type ShiftDialogState = { shift: HrShift | null } | null

const weekdays = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
]

function getDefaults(shift: HrShift | null): ShiftFormValues {
  return shift
    ? {
        name: shift.name,
        startTime: shift.startTime,
        endTime: shift.endTime,
        breakDurationMinutes: shift.breakDurationMinutes,
        workingDays: shift.workingDays,
        gracePeriodMinutes: shift.gracePeriodMinutes,
        isActive: shift.isActive,
      }
    : {
        name: '',
        startTime: '',
        endTime: '',
        breakDurationMinutes: 0,
        workingDays: [],
        gracePeriodMinutes: 0,
        isActive: true,
      }
}

function toInput(values: ShiftFormValues): HrShiftInput {
  return {
    name: values.name,
    startTime: values.startTime,
    endTime: values.endTime,
    breakDurationMinutes: values.breakDurationMinutes,
    workingDays: values.workingDays,
    gracePeriodMinutes: values.gracePeriodMinutes,
    isActive: values.isActive,
  }
}

export function ShiftManagementCard() {
  const shifts = useHrShiftsQuery(false)
  const create = useCreateHrShiftMutation()
  const update = useUpdateHrShiftMutation()
  const [dialog, setDialog] = useState<ShiftDialogState>(null)
  const isPending = create.isPending || update.isPending
  const form = useForm<ShiftFormValues>({
    resolver: zodResolver(shiftFormSchema),
    defaultValues: getDefaults(null),
  })
  const { reset } = form

  useEffect(() => {
    if (dialog) reset(getDefaults(dialog.shift))
  }, [dialog, reset])

  function submit(values: ShiftFormValues) {
    const input = toInput(values)
    if (dialog?.shift) {
      update.mutate(
        { id: dialog.shift.id, input },
        { onSuccess: () => setDialog(null) },
      )
    } else {
      create.mutate(input, { onSuccess: () => setDialog(null) })
    }
  }

  function toggleActive(shift: HrShift) {
    update.mutate({
      id: shift.id,
      input: { ...shift, isActive: !shift.isActive },
    })
  }

  const mutationError = dialog?.shift ? update.error : create.error

  return (
    <>
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Weekly shifts</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Configure company-specific shift times, breaks, working days, and grace periods.
            </p>
          </div>
          <Button type="button" onClick={() => setDialog({ shift: null })}>
            Add shift
          </Button>
        </div>
        {shifts.isLoading ? (
          <p className="mt-4 text-sm text-muted-foreground" role="status">Loading shifts...</p>
        ) : shifts.error ? (
          <p className="mt-4 text-sm text-destructive" role="alert">
            {shifts.error.message}
          </p>
        ) : shifts.data?.length ? (
          <ul className="mt-4 divide-y divide-border">
            {shifts.data.map((shift) => (
              <li key={shift.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">
                    {shift.name}
                    {!shift.isActive && (
                      <span className="ml-2 text-xs text-muted-foreground">Inactive</span>
                    )}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {shift.startTime}–{shift.endTime} · {shift.breakDurationMinutes} min break · {shift.gracePeriodMinutes} min grace
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {weekdays.filter((day) => shift.workingDays.includes(day.value)).map((day) => day.label).join(', ')}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" onClick={() => setDialog({ shift })}>
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={update.isPending}
                    onClick={() => toggleActive(shift)}
                  >
                    {shift.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">
            No shifts are configured for this company.
          </p>
        )}
      </Card>
      {dialog && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !isPending) setDialog(null)
          }}
        >
          <DialogContent
            onEscapeKeyDown={(event) => event.preventDefault()}
            onInteractOutside={(event) => event.preventDefault()}
          >
            <DialogHeader className="pr-10">
              <DialogTitle>{dialog.shift ? 'Edit shift' : 'Add shift'}</DialogTitle>
              <DialogDescription>
                Times are interpreted in the active company timezone. Shifts repeat weekly.
              </DialogDescription>
            </DialogHeader>
            <DialogCloseButton disabled={isPending} aria-label="Close shift form" />
            <form
              className="space-y-4"
              onSubmit={form.handleSubmit(submit)}
              aria-busy={isPending}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <RHFInput control={form.control} name="name" label="Shift name" disabled={isPending} />
                <RHFInput control={form.control} name="startTime" label="Start time" type="time" disabled={isPending} />
                <RHFInput control={form.control} name="endTime" label="End time" type="time" disabled={isPending} />
                <RHFInput control={form.control} name="breakDurationMinutes" label="Break duration (minutes)" type="number" min="0" max="1439" valueAsNumber disabled={isPending} />
                <RHFInput control={form.control} name="gracePeriodMinutes" label="Grace period (minutes)" type="number" min="0" max="1440" valueAsNumber disabled={isPending} />
              </div>
              <fieldset>
                <legend className="text-sm font-medium">Weekly working days</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {weekdays.map((day) => (
                    <HrCheckboxField
                      key={day.value}
                      control={form.control}
                      name="workingDays"
                      id={`shift-working-day-${day.value}`}
                      checkedValue={day.value}
                      label={day.label}
                      variant="chip"
                      disabled={isPending}
                    />
                  ))}
                </div>
                {form.formState.errors.workingDays?.message && (
                  <p className="mt-2 text-sm text-destructive" role="alert">
                    {form.formState.errors.workingDays.message}
                  </p>
                )}
              </fieldset>
              <HrCheckboxField
                control={form.control}
                name="isActive"
                label="Shift is active"
                disabled={isPending}
              />
              {mutationError && (
                <p className="text-sm text-destructive" role="alert">
                  {mutationError.message}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" disabled={isPending} onClick={() => setDialog(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? 'Saving shift...' : 'Save shift'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}

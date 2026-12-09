import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useAuthStore } from '@/modules/auth/store/useAuthStore'
import type { HrEmployee } from '@/modules/hr/api/hr.api'
import {
  useAttendanceQuery,
  useHrEmployeesQuery,
  useMyPayslipsQuery,
  useUpsertAttendanceMutation,
} from '@/modules/hr/hooks/useHr'
import { HrLoading, HrPage, HrQueryError } from '@/modules/hr/components/hr-ui'
import { Button } from '@/shared/components/ui/button'
import { Card } from '@/shared/components/ui/card'
import { Input } from '@/shared/components/ui/input'
import { z } from 'zod'

const attendanceFormSchema = z.object({
  employeeId: z.string().min(1, 'Select an employee'),
  date: z.string().min(1, 'Select a date'),
  status: z.enum(['PRESENT', 'ABSENT', 'HALF_DAY', 'LATE', 'HOLIDAY']),
  arrivingTime: z.string(),
  leftTime: z.string(),
  overtimeHours: z.coerce.number().min(0).max(24),
  remarks: z.string().max(1000),
})

type AttendanceFormValues = z.infer<typeof attendanceFormSchema>

function employeeId(employee: HrEmployee): string {
  return employee.id ?? employee._id ?? ''
}

function monthStart(date: Date): string {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), 1))
    .toISOString()
    .slice(0, 10)
}

function monthEnd(date: Date): string {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth() + 1, 0))
    .toISOString()
    .slice(0, 10)
}

export function AttendancePage() {
  const identityRole = useAuthStore((state) => state.identityRole)
  const permissions = useAuthStore((state) => state.permissions)
  const selfOnly = identityRole === 'EMPLOYEE'
  const canManage = identityRole === 'SUPER_ADMIN' || permissions.includes('employee:create')
  const [period, setPeriod] = useState(() => new Date())
  const start = monthStart(period)
  const end = monthEnd(period)
  const attendance = useAttendanceQuery(start, end, selfOnly)
  const payslips = useMyPayslipsQuery(selfOnly)
  const employees = useHrEmployeesQuery(!selfOnly)
  const employeeNames = useMemo(
    () => new Map((employees.data ?? []).map((employee) => [
      employeeId(employee),
      employee.fullName,
    ])),
    [employees.data],
  )

  function changeMonth(offset: number) {
    setPeriod((current) =>
      new Date(current.getFullYear(), current.getMonth() + offset, 1),
    )
  }

  return (
    <HrPage
      title={selfOnly ? 'My attendance' : 'Attendance'}
      description={
        selfOnly
          ? 'Review your recorded attendance for the active company.'
          : 'Review and record daily attendance and overtime for employees.'
      }
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium">
          {period.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={() => changeMonth(-1)}>
            Previous
          </Button>
          <Button type="button" variant="secondary" onClick={() => changeMonth(1)}>
            Next
          </Button>
        </div>
      </div>
      {canManage && !selfOnly && (
        <AttendanceEntryForm employees={employees.data ?? []} />
      )}
      {!selfOnly && employees.error && (
        <HrQueryError
          message={employees.error.message}
          onRetry={() => void employees.refetch()}
        />
      )}
      {attendance.isLoading ? (
        <HrLoading label="Loading attendance..." />
      ) : attendance.error ? (
        <HrQueryError
          message={attendance.error.message}
          onRetry={() => void attendance.refetch()}
        />
      ) : attendance.data?.length ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  {!selfOnly && <th className="px-4 py-3 font-medium">Employee</th>}
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Time</th>
                  <th className="px-4 py-3 text-right font-medium">Overtime</th>
                  <th className="px-4 py-3 font-medium">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {attendance.data.map((record) => (
                  <tr key={record.id ?? record._id ?? `${record.employeeId}:${record.date}`}>
                    {!selfOnly && (
                      <td className="px-4 py-3 font-medium">
                        {employeeNames.get(record.employeeId) ?? record.employeeId}
                      </td>
                    )}
                    <td className="px-4 py-3">
                      {new Date(record.date).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
                        {record.status.replace('_', ' ')}
                        {record.leaveType ? ` · ${record.leaveType.toLowerCase()}` : ''}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {[record.arrivingTime, record.leftTime].filter(Boolean).join(' – ') || '—'}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {record.overtimeHours ?? 0} h
                    </td>
                    <td className="max-w-56 truncate px-4 py-3 text-muted-foreground">
                      {record.remarks || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          No attendance records in this period.
        </Card>
      )}
      {selfOnly && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">My payslips</h2>
          {payslips.isLoading ? (
            <HrLoading label="Loading payslips..." />
          ) : payslips.error ? (
            <HrQueryError
              message={payslips.error.message}
              onRetry={() => void payslips.refetch()}
            />
          ) : payslips.data?.length ? (
            <Card className="divide-y divide-border">
              {payslips.data.map((payslip) => (
                <div
                  key={payslip.id ?? payslip._id ?? payslip.month}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <p className="font-medium">{payslip.month}</p>
                    <p className="text-xs text-muted-foreground">
                      Base {payslip.basePay.toLocaleString()} · overtime {payslip.overtimePay.toLocaleString()}
                    </p>
                  </div>
                  <p className="text-lg font-semibold tabular-nums">
                    {payslip.netPay.toLocaleString()}
                  </p>
                </div>
              ))}
            </Card>
          ) : (
            <Card className="p-5 text-sm text-muted-foreground">
              No payslips have been generated for your account.
            </Card>
          )}
        </section>
      )}
    </HrPage>
  )
}

function AttendanceEntryForm({ employees }: { employees: HrEmployee[] }) {
  const mutation = useUpsertAttendanceMutation()
  const form = useForm<
    z.input<typeof attendanceFormSchema>,
    unknown,
    AttendanceFormValues
  >({
    resolver: zodResolver(attendanceFormSchema),
    defaultValues: {
      employeeId: '',
      date: new Date().toISOString().slice(0, 10),
      status: 'PRESENT',
      arrivingTime: '',
      leftTime: '',
      overtimeHours: 0,
      remarks: '',
    },
  })

  function submit(values: AttendanceFormValues) {
    mutation.mutate([{
      ...values,
      arrivingTime: values.arrivingTime || null,
      leftTime: values.leftTime || null,
    }], {
      onSuccess: () => form.reset({
        ...form.getValues(),
        employeeId: '',
        arrivingTime: '',
        leftTime: '',
        overtimeHours: 0,
        remarks: '',
      }),
    })
  }

  return (
    <Card className="p-5">
      <h2 className="mb-4 font-semibold">Record a day</h2>
      <form className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={form.handleSubmit(submit)}>
        <label className="space-y-1.5 text-sm font-medium">
          Employee
          <select
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm font-normal"
            {...form.register('employeeId')}
          >
            <option value="">Select employee</option>
            {employees.map((employee) => (
              <option key={employeeId(employee)} value={employeeId(employee)}>
                {employee.fullName} · {employee.employeeCode}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5 text-sm font-medium">
          Date
          <Input type="date" {...form.register('date')} />
        </label>
        <label className="space-y-1.5 text-sm font-medium">
          Status
          <select
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm font-normal"
            {...form.register('status')}
          >
            <option value="PRESENT">Present</option>
            <option value="LATE">Late</option>
            <option value="HALF_DAY">Half day</option>
            <option value="ABSENT">Absent</option>
            <option value="HOLIDAY">Holiday</option>
          </select>
        </label>
        <label className="space-y-1.5 text-sm font-medium">
          Overtime hours
          <Input
            type="number"
            min="0"
            max="24"
            step="0.25"
            {...form.register('overtimeHours', { valueAsNumber: true })}
          />
        </label>
        <label className="space-y-1.5 text-sm font-medium">
          Arrival time
          <Input type="time" {...form.register('arrivingTime')} />
        </label>
        <label className="space-y-1.5 text-sm font-medium">
          Leaving time
          <Input type="time" {...form.register('leftTime')} />
        </label>
        <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
          Remarks
          <Input {...form.register('remarks')} />
        </label>
        <div className="flex items-end sm:col-span-2 lg:col-span-4">
          {mutation.error && (
            <p className="mr-auto text-sm text-destructive" role="alert">
              {mutation.error.message}
            </p>
          )}
          <Button type="submit" className="ml-auto" disabled={mutation.isPending || employees.length === 0}>
            {mutation.isPending ? 'Saving...' : 'Save attendance'}
          </Button>
        </div>
      </form>
    </Card>
  )
}

import { Pencil, Trash2 } from 'lucide-react'
import { DataTableColumnHeader } from '@/shared/components/data-table/DataTableColumnHeader'
import type { DataTableColumn } from '@/shared/components/data-table/types'
import type { EmployeeListItem } from '@/modules/hr/api/hr.api'
import { Button } from '@/shared/components/ui/button'

function formatTime(value: string | null, timeZone: string): string {
  if (!value) return '—'
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(new Date(value))
}

function formatDuration(minutes: number | null): string {
  if (minutes === null) return '—'
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  if (hours && remainder) return `${hours}h ${remainder}m`
  if (hours) return `${hours}h`
  return `${remainder} min`
}

export function createEmployeeColumns({
  onEdit,
  onDeactivate,
  onReviewLeave,
  canManage,
}: {
  onEdit: (employee: EmployeeListItem) => void
  onDeactivate: (employee: EmployeeListItem) => void
  onReviewLeave: (employee: EmployeeListItem) => void
  canManage: boolean
}): DataTableColumn<EmployeeListItem>[] {
  const columns: DataTableColumn<EmployeeListItem>[] = [
    {
      accessorKey: 'fullName',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Employee" />
      ),
      cell: ({ row }) => {
        const employee = row.original
        return (
          <div className="flex min-w-40 items-center gap-3">
            {employee.pictureUrl ? (
              <img
                src={employee.pictureUrl}
                alt=""
                className="size-9 rounded-full object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold"
              >
                {employee.fullName.slice(0, 2).toUpperCase()}
              </span>
            )}
            <div>
              <p className="font-medium">{employee.fullName}</p>
              <p className="text-xs text-muted-foreground">{employee.phoneNumber}</p>
            </div>
          </div>
        )
      },
    },
    {
      accessorKey: 'employeeCode',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Employee ID" />
      ),
      cell: ({ row }) => (
        <span className="font-mono text-xs">{row.original.employeeCode}</span>
      ),
    },
    {
      accessorKey: 'email',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Email" />
      ),
      cell: ({ row }) => row.original.email ?? '—',
    },
    {
      accessorKey: 'department',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Department" />
      ),
      cell: ({ row }) => row.original.department ?? '—',
    },
    {
      accessorKey: 'designation',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Designation" />
      ),
      cell: ({ row }) => row.original.designation,
    },
    {
      accessorKey: 'employmentType',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Employment type" />
      ),
      cell: ({ row }) => row.original.employmentType.replaceAll('_', ' '),
    },
    {
      accessorKey: 'reportingManagerName',
      header: 'Reporting manager',
      cell: ({ row }) => row.original.reportingManagerName ?? '—',
      enableSorting: false,
    },
    {
      id: 'shiftId',
      accessorFn: (employee) => employee.shift?.id ?? '',
      header: 'Shift',
      cell: ({ row }) => {
        const shift = row.original.shift
        return shift
          ? `${shift.name} (${shift.startTime}–${shift.endTime})`
          : '—'
      },
      enableSorting: false,
    },
    {
      id: 'checkIn',
      header: 'Check-in',
      meta: { tabularNums: true },
      cell: ({ row }) =>
        formatTime(
          row.original.todayAttendance.arrivingAt,
          row.original.todayAttendance.timeZone,
        ),
      enableSorting: false,
    },
    {
      id: 'checkOut',
      header: 'Check-out',
      meta: { tabularNums: true },
      cell: ({ row }) =>
        formatTime(
          row.original.todayAttendance.leftAt,
          row.original.todayAttendance.timeZone,
        ),
      enableSorting: false,
    },
    {
      id: 'status',
      accessorFn: (employee) => employee.isActive ? 'active' : 'inactive',
      header: 'Employment status',
      cell: ({ row }) => (
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
          {row.original.isActive ? 'Active' : 'Inactive'}
        </span>
      ),
      enableSorting: false,
    },
    {
      id: 'attendanceStatus',
      header: 'Attendance',
      cell: ({ row }) => (
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
          {row.original.todayAttendance.status.replaceAll('_', ' ')}
        </span>
      ),
      enableSorting: false,
    },
    {
      id: 'lateMinutes',
      header: 'Late by',
      meta: { tabularNums: true, align: 'right' },
      cell: ({ row }) => {
        const minutes = row.original.todayAttendance.lateMinutes
        if (minutes === null) return '—'
        return minutes ? `${minutes} min late` : 'On time'
      },
      enableSorting: false,
    },
    {
      id: 'actualWorkMinutes',
      header: 'Working hours',
      meta: { tabularNums: true, align: 'right' },
      cell: ({ row }) =>
        formatDuration(row.original.todayAttendance.actualWorkMinutes),
      enableSorting: false,
    },
    {
      id: 'overtime',
      header: 'Overtime',
      meta: { tabularNums: true, align: 'right' },
      cell: ({ row }) => {
        const summary = row.original.todayAttendance
        if (summary.arrivingAt && !summary.leftAt) return 'Pending checkout'
        if (summary.calculatedOvertimeMinutes === null) return '—'
        if (
          summary.calculatedOvertimeMinutes === 0 &&
          summary.approvedOvertimeMinutes === 0
        ) {
          return 'No overtime'
        }
        return (
          <span>
            {formatDuration(summary.calculatedOvertimeMinutes)} calculated
            {summary.approvedOvertimeMinutes > 0 && (
              <span className="block text-xs text-muted-foreground">
                {formatDuration(summary.approvedOvertimeMinutes)} approved
              </span>
            )}
            {summary.recordedOvertimeMinutes > 0 &&
              summary.approvedOvertimeMinutes === 0 && (
                <span className="block text-xs text-muted-foreground">
                  {formatDuration(summary.recordedOvertimeMinutes)} recorded
                </span>
              )}
          </span>
        )
      },
      enableSorting: false,
    },
  ]
  if (canManage) {
    columns.push({
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => {
        const employee = row.original
        return (
          <div className="flex flex-wrap gap-2">
            {employee.leaves && !employee.legacyLeavesReviewedAt && (
              <Button
                type="button"
                variant="secondary"
                className="h-8 px-3"
                onClick={() => onReviewLeave(employee)}
              >
                Review leave
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label={`Edit ${employee.fullName}`}
              title={`Edit ${employee.fullName}`}
              onClick={() => onEdit(employee)}
            >
              <Pencil aria-hidden="true" size={18} className="shrink-0" />
            </Button>
            {employee.isActive && (
              <Button
                type="button"
                variant="danger"
                size="icon"
                aria-label={`Delete ${employee.fullName}`}
                title={`Delete ${employee.fullName}`}
                onClick={() => onDeactivate(employee)}
              >
                <Trash2 aria-hidden="true" size={18} className="shrink-0" />
              </Button>
            )}
          </div>
        )
      },
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'Actions', sticky: 'right' },
    })
  }
  return columns
}

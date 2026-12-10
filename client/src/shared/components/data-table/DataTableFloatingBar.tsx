import { X } from 'lucide-react'
import type { RowData } from '@tanstack/react-table'
import { Button } from '@/shared/components/ui/button'
import type {
  DataTableBulkAction,
  DataTableInstance,
} from '@/shared/components/data-table/types'

export function DataTableFloatingBar<TData extends RowData>({
  table,
  actions = [],
}: {
  table: DataTableInstance<TData>
  actions?: DataTableBulkAction<TData>[]
}) {
  const selectedRows = table.getFilteredSelectedRowModel().rows
  const selectedIds = selectedRows.map((row) => row.id)
  const count = selectedRows.length

  if (!count) return null

  return (
    <div
      role="region"
      aria-label="Bulk row actions"
      className="fixed bottom-5 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 shadow-none"
    >
      <span className="whitespace-nowrap px-1 text-sm font-medium tabular-nums">
        {count} selected
      </span>
      <span aria-hidden="true" className="h-5 w-px bg-border" />
      {actions.map((action) => {
        const Icon = action.icon
        return (
          <Button
            key={action.label}
            type="button"
            variant={action.variant ?? 'secondary'}
            className="h-9 gap-2 px-3"
            disabled={action.disabled}
            onClick={() =>
              action.onClick(
                selectedRows.map((row) => row.original),
                selectedIds,
              )
            }
          >
            {Icon && <Icon aria-hidden="true" size={15} />}
            {action.label}
          </Button>
        )
      })}
      <Button
        type="button"
        variant="secondary"
        className="size-9 border-0 bg-transparent p-0 hover:bg-muted"
        aria-label="Clear selected rows"
        onClick={() => table.resetRowSelection()}
      >
        <X aria-hidden="true" size={16} />
      </Button>
    </div>
  )
}

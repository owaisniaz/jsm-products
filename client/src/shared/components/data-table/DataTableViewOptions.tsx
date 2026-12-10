import { Columns3 } from 'lucide-react'
import type { RowData } from '@tanstack/react-table'
import { Button } from '@/shared/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu'
import type { DataTableInstance } from '@/shared/components/data-table/types'

export function DataTableViewOptions<TData extends RowData>({
  table,
}: {
  table: DataTableInstance<TData>
}) {
  const columns = table.getAllLeafColumns()
  const hideableColumns = columns.filter((column) => column.getCanHide())
  const pinnableColumns = columns.filter((column) => column.getCanPin())
  if (!hideableColumns.length && !pinnableColumns.length) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          className="h-10 gap-2 px-3"
          aria-label="View table options"
        >
          <Columns3 aria-hidden="true" size={15} />
          <span className="hidden sm:inline">View</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto">
        {hideableColumns.length > 0 && (
          <>
            <DropdownMenuLabel>Visible columns</DropdownMenuLabel>
            {hideableColumns.map((column) => (
              <DropdownMenuCheckboxItem
                key={column.id}
                checked={column.getIsVisible()}
                onCheckedChange={(visible) => column.toggleVisibility(visible)}
                onSelect={(event) => event.preventDefault()}
              >
                {column.columnDef.meta?.label ?? column.id.replaceAll('_', ' ')}
              </DropdownMenuCheckboxItem>
            ))}
          </>
        )}
        {hideableColumns.length > 0 && pinnableColumns.length > 0 && (
          <DropdownMenuSeparator />
        )}
        {pinnableColumns.length > 0 && (
          <>
            <DropdownMenuLabel>Pin columns</DropdownMenuLabel>
            {pinnableColumns.map((column) => (
              <DropdownMenuCheckboxItem
                key={`pin-${column.id}`}
                checked={column.getIsPinned() === 'right'}
                onCheckedChange={(pinned) =>
                  column.pin(pinned ? 'right' : false)
                }
                onSelect={(event) => event.preventDefault()}
              >
                Pin {column.columnDef.meta?.label ?? column.id.replaceAll('_', ' ')} to right
              </DropdownMenuCheckboxItem>
            ))}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

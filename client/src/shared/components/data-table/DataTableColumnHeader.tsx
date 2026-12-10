import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  EyeOff,
  MoreHorizontal,
} from 'lucide-react'
import type { Column, RowData } from '@tanstack/react-table'
import { Button } from '@/shared/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu'

export function DataTableColumnHeader<TData extends RowData, TValue>({
  column,
  title,
  align,
  hideable = true,
}: {
  column: Column<TData, TValue>
  title: string
  align?: 'left' | 'right'
  hideable?: boolean
}) {
  const resolvedAlign = align ?? column.columnDef.meta?.align ?? 'left'
  const sorted = column.getIsSorted()
  return (
    <div className={`flex items-center gap-1 ${resolvedAlign === 'right' ? 'justify-end' : ''}`}>
      {column.getCanSort() ? (
        <Button
          type="button"
          variant="secondary"
          className={`h-8 gap-2 border-0 bg-transparent px-2 font-medium shadow-none hover:bg-muted/50 ${resolvedAlign === 'right' ? 'flex-row-reverse' : ''}`}
          aria-label={`Sort by ${title}${sorted ? `, currently ${sorted}` : ''}`}
          onClick={(event) => {
            if (sorted === 'desc') column.clearSorting()
            else column.toggleSorting(sorted === 'asc', event.shiftKey)
          }}
        >
          {title}
          {sorted === 'asc' ? (
            <ArrowUp aria-hidden="true" size={14} />
          ) : sorted === 'desc' ? (
            <ArrowDown aria-hidden="true" size={14} />
          ) : (
            <ArrowUpDown aria-hidden="true" size={14} className="opacity-50" />
          )}
        </Button>
      ) : (
        <span className="px-2">{title}</span>
      )}
      {hideable && column.getCanHide() && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="secondary"
              className="h-7 w-7 border-0 bg-transparent p-0 hover:bg-muted"
              aria-label={`More options for ${title}`}
            >
              <MoreHorizontal aria-hidden="true" size={15} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onSelect={() => column.toggleVisibility(false)}>
              <EyeOff aria-hidden="true" size={14} />
              Hide column
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}

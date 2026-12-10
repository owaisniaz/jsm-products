import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react'
import type { RowData } from '@tanstack/react-table'
import { Button } from '@/shared/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import type { DataTableInstance } from '@/shared/components/data-table/types'

function getVisiblePages(pageCount: number, currentPage: number) {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => index + 1)
  }
  if (currentPage <= 4) return [1, 2, 3, 4, 5, 'right', pageCount] as const
  if (currentPage >= pageCount - 3) {
    return [
      1,
      'left',
      pageCount - 4,
      pageCount - 3,
      pageCount - 2,
      pageCount - 1,
      pageCount,
    ] as const
  }
  return [
    1,
    'left',
    currentPage - 1,
    currentPage,
    currentPage + 1,
    'right',
    pageCount,
  ] as const
}

export function DataTablePagination<TData extends RowData>({
  table,
  totalRows,
  manualPagination = false,
}: {
  table: DataTableInstance<TData>
  totalRows?: number
  manualPagination?: boolean
}) {
  const pageIndex = table.getState().pagination.pageIndex
  const pageSize = table.getState().pagination.pageSize
  const pageCount = Math.max(0, table.getPageCount())
  const rowCount =
    totalRows ??
    (manualPagination
      ? table.getRowCount()
      : table.getFilteredRowModel().rows.length)
  const start = rowCount ? pageIndex * pageSize + 1 : 0
  const end = Math.min(rowCount, pageIndex * pageSize + table.getRowModel().rows.length)
  const selectedCount = table.getFilteredSelectedRowModel().rows.length
  const pages = getVisiblePages(pageCount, pageIndex + 1)

  return (
    <footer className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Showing <span className="font-medium tabular-nums text-foreground">{start}–{end}</span>
          {' '}of <span className="font-medium tabular-nums text-foreground">{rowCount.toLocaleString()}</span> results
        </p>
        {selectedCount > 0 && (
          <p className="text-xs text-muted-foreground">
            {selectedCount} of {table.getFilteredRowModel().rows.length} visible rows selected
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">Rows per page</span>
        <Select
          value={String(pageSize)}
          onValueChange={(value) => table.setPageSize(Number(value))}
        >
          <SelectTrigger className="h-9 w-[4.5rem]" aria-label="Rows per page">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="shadow-none">
            {[10, 20, 50, 100].map((size) => (
              <SelectItem key={size} value={String(size)}>
                {size}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-1" aria-label="Pagination">
          <Button
            type="button"
            variant="secondary"
            className="size-9 p-0"
            aria-label="Go to first page"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.setPageIndex(0)}
          >
            <ChevronsLeft aria-hidden="true" size={16} />
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="size-9 p-0"
            aria-label="Go to previous page"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
          >
            <ChevronLeft aria-hidden="true" size={16} />
          </Button>
          {pages.map((page, index) =>
            typeof page === 'number' ? (
              <Button
                key={page}
                type="button"
                variant={page === pageIndex + 1 ? 'primary' : 'secondary'}
                className="size-9 p-0 tabular-nums"
                aria-label={`Go to page ${page}`}
                aria-current={page === pageIndex + 1 ? 'page' : undefined}
                onClick={() => table.setPageIndex(page - 1)}
              >
                {page}
              </Button>
            ) : (
              <span
                key={`${page}-${index}`}
                aria-hidden="true"
                className="grid size-9 place-items-center text-muted-foreground"
              >
                …
              </span>
            ),
          )}
          <Button
            type="button"
            variant="secondary"
            className="size-9 p-0"
            aria-label="Go to next page"
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
          >
            <ChevronRight aria-hidden="true" size={16} />
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="size-9 p-0"
            aria-label="Go to last page"
            disabled={!pageCount || pageIndex >= pageCount - 1}
            onClick={() => table.setPageIndex(pageCount - 1)}
          >
            <ChevronsRight aria-hidden="true" size={16} />
          </Button>
        </div>
      </div>
    </footer>
  )
}

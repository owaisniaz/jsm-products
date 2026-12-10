'use client'

import * as React from 'react'
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
  type FilterFn,
  type RowData,
} from '@tanstack/react-table'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns3,
  Filter,
  Inbox,
  RefreshCw,
  Rows3,
  Search,
  X,
} from 'lucide-react'
import { Checkbox as UICheckbox } from '@/shared/components/ui/checkbox'
import { Input } from '@/shared/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import type {
  DataTableBulkAction,
  DataTableDensity,
  DataTableFilterField,
  DataTableProps,
} from './types'

const cx = (...c: Array<string | false | null | undefined>) =>
  c.filter(Boolean).join(' ')

const DENSITY: Record<DataTableDensity, string> = {
  compact: 'px-3 py-1.5',
  default: 'px-4 py-2.5',
  comfortable: 'px-4 py-4',
}

const PAGE_SIZES = [10, 20, 50, 100]

const looseFilter: FilterFn<any> = (row, columnId, value) => {
  const cell = row.getValue(columnId)
  if (Array.isArray(value)) return !value.length || value.includes(String(cell))
  return String(cell ?? '').toLowerCase().includes(String(value ?? '').toLowerCase())
}

/* ---------- small primitives ---------- */

const ring =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50'

const ghostBtn = cx(
  'inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 transition-colors',
  'hover:bg-zinc-50 disabled:pointer-events-none disabled:opacity-50',
  'dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900',
  ring,
)

const iconBtn = cx(
  'inline-flex size-8 items-center justify-center rounded-md text-zinc-600 transition-colors',
  'hover:bg-zinc-100 disabled:pointer-events-none disabled:opacity-40',
  'dark:text-zinc-400 dark:hover:bg-zinc-800',
  ring,
)

function Checkbox({
  checked,
  indeterminate,
  onChange,
  label,
}: {
  checked: boolean
  indeterminate?: boolean
  onChange: (v: boolean) => void
  label: string
}) {
  return (
    <UICheckbox
      aria-label={label}
      checked={indeterminate && !checked ? 'indeterminate' : checked}
      onCheckedChange={(v) => onChange(v === true)}
      onClick={(e) => e.stopPropagation()}
    />
  )
}

function Popover({
  trigger,
  children,
  align = 'left',
}: {
  trigger: (p: { open: boolean; toggle: () => void }) => React.ReactNode
  children: React.ReactNode
  align?: 'left' | 'right'
}) {
  const [open, setOpen] = React.useState(false)
  const ref = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', down)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div
          className={cx(
            'absolute z-30 mt-2 min-w-56 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-xl shadow-zinc-900/5',
            'dark:border-zinc-800 dark:bg-zinc-950 dark:shadow-black/40',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {children}
        </div>
      )}
    </div>
  )
}

function MenuItem({
  active,
  onClick,
  children,
}: {
  active?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-zinc-700 transition-colors',
        'hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800',
        ring,
      )}
    >
      <span className="flex size-4 items-center justify-center text-indigo-600 dark:text-indigo-400">
        {active && <Check className="size-4" />}
      </span>
      {children}
    </button>
  )
}

/* ---------- filter chip ---------- */

function FilterMenu<TData extends RowData>({
  field,
  value,
  onChange,
}: {
  field: DataTableFilterField<TData>
  value: string[]
  onChange: (next: string[]) => void
}) {
  const Icon = field.icon ?? Filter
  const pick = (v: string) => {
    if (v === field.allValue) return onChange([])
    if (field.multiple)
      return onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])
    onChange(value.includes(v) ? [] : [v])
  }
  return (
    <Popover
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          className={cx(
            ghostBtn,
            'border-dashed',
            value.length > 0 &&
              'border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/40 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/10',
          )}
        >
          <Icon className="size-4" />
          {field.label}
          {value.length > 0 && (
            <span className="rounded-md bg-indigo-600 px-1.5 text-xs font-semibold tabular-nums text-white">
              {value.length}
            </span>
          )}
        </button>
      )}
    >
      <div className="max-h-72 overflow-auto">
        {field.options.map((o) => {
          const OptIcon = o.icon
          return (
            <MenuItem key={o.value} active={value.includes(o.value)} onClick={() => pick(o.value)}>
              {OptIcon && <OptIcon className="size-4 text-zinc-500" />}
              <span className="flex-1 truncate">{o.label}</span>
              {o.count != null && (
                <span className="text-xs tabular-nums text-zinc-400">{o.count}</span>
              )}
            </MenuItem>
          )
        })}
      </div>
      {value.length > 0 && (
        <button
          type="button"
          onClick={() => onChange([])}
          className="mt-1 w-full rounded-lg border-t border-zinc-100 px-2.5 py-2 text-center text-sm text-zinc-500 hover:text-zinc-900 dark:border-zinc-800 dark:hover:text-zinc-100"
        >
          Clear {field.label.toLowerCase()}
        </button>
      )}
    </Popover>
  )
}

/* ---------- bulk bar ---------- */

const bulkVariant: Record<NonNullable<DataTableBulkAction<any>['variant']>, string> = {
  primary: 'bg-indigo-500 text-white hover:bg-indigo-400',
  secondary: 'bg-white/10 text-white hover:bg-white/20',
  danger: 'bg-red-500/90 text-white hover:bg-red-500',
}

/* ---------- main component ---------- */

export function DataTable<TData extends RowData, TValue = unknown>({
  columns,
  data,
  state,
  initialState,
  onPaginationChange,
  onSortingChange,
  onColumnFiltersChange,
  onGlobalFilterChange,
  onColumnVisibilityChange,
  onRowSelectionChange,
  onColumnPinningChange,
  manualPagination,
  manualSorting,
  manualFiltering,
  pageCount,
  totalRows,
  filterFields = [],
  bulkActions = [],
  enableRowSelection,
  enableMultiSort,
  stickyActionColumn,
  density: densityProp,
  onDensityChange,
  isLoading,
  isFetching,
  error,
  onRetry,
  onRefresh,
  onRowClick,
  rightActions,
  onResetFilters,
  emptyTitle = 'No results',
  emptyDescription = 'Nothing matches your current view.',
  getRowId,
  className,
}: DataTableProps<TData, TValue>) {
  const [localDensity, setLocalDensity] = React.useState<DataTableDensity>('default')
  const density = densityProp ?? localDensity
  const setDensity = (d: DataTableDensity) => {
    setLocalDensity(d)
    onDensityChange?.(d)
  }

  const allColumns = React.useMemo(() => {
    const getters = new Map(
      filterFields.filter((f) => f.getValue).map((f) => [f.id, f.getValue!] as const),
    )
    const base = columns.map((c) => {
      const id = c.id ?? (c as { accessorKey?: string }).accessorKey
      const get = id ? getters.get(id) : undefined
      return get
        ? ({
            ...c,
            filterFn: (row, _id, v: string[]) => !v?.length || v.includes(get(row.original)),
          } as ColumnDef<TData, any>)
        : (c as ColumnDef<TData, any>)
    })
    if (!enableRowSelection) return base
    const select: ColumnDef<TData, any> = {
      id: 'select',
      size: 44,
      enableSorting: false,
      enableHiding: false,
      header: ({ table }) => (
        <Checkbox
          label="Select all rows on this page"
          checked={table.getIsAllPageRowsSelected()}
          indeterminate={table.getIsSomePageRowsSelected()}
          onChange={(v) => table.toggleAllPageRowsSelected(v)}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          label="Select row"
          checked={row.getIsSelected()}
          onChange={(v) => row.toggleSelected(v)}
        />
      ),
    }
    return [select, ...base]
  }, [columns, filterFields, enableRowSelection])

  const table = useReactTable({
    data,
    columns: allColumns,
    getRowId,
    state,
    initialState: { pagination: { pageIndex: 0, pageSize: 20 }, ...initialState },
    defaultColumn: { filterFn: looseFilter, minSize: 60 },
    enableRowSelection: !!enableRowSelection,
    enableMultiSort,
    manualPagination,
    manualSorting,
    manualFiltering,
    pageCount:
      pageCount ??
      (manualPagination && totalRows != null
        ? Math.ceil(
            totalRows /
              (state?.pagination?.pageSize ?? initialState?.pagination?.pageSize ?? 20),
          )
        : undefined),
    onPaginationChange,
    onSortingChange,
    onColumnFiltersChange,
    onGlobalFilterChange,
    onColumnVisibilityChange,
    onRowSelectionChange,
    onColumnPinningChange,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  /* sticky offsets */
  const leaf = table.getVisibleLeafColumns()
  const sideOf = (c: Column<TData, unknown>) =>
    c.getIsPinned() ||
    c.columnDef.meta?.sticky ||
    (c.id === 'select' ? 'left' : stickyActionColumn && c.id === 'actions' ? 'right' : undefined)
  const offsets: Record<string, number> = {}
  let l = 0
  for (const c of leaf) if (sideOf(c) === 'left') (offsets[c.id] = l), (l += c.getSize())
  let r = 0
  for (const c of [...leaf].reverse())
    if (sideOf(c) === 'right') (offsets[c.id] = r), (r += c.getSize())
  const stick = (c: Column<TData, unknown>, z: string) => {
    const side = sideOf(c)
    return {
      className: side ? cx('sticky bg-inherit', z) : undefined,
      style: {
        width: c.getSize(),
        ...(side ? { [side]: offsets[c.id] } : {}),
      } as React.CSSProperties,
    }
  }

  const tableState = table.getState()
  const globalFilter = (tableState.globalFilter as string) ?? ''
  const filtersActive = tableState.columnFilters.length > 0 || globalFilter !== ''
  const rows = table.getRowModel().rows
  const { pageIndex, pageSize } = tableState.pagination
  const total = manualPagination
    ? (totalRows ?? data.length)
    : table.getFilteredRowModel().rows.length
  const from = total === 0 ? 0 : pageIndex * pageSize + 1
  const to = Math.min(total, (pageIndex + 1) * pageSize)
  const selected = table.getSelectedRowModel().rows
  const colSpan = Math.max(leaf.length, 1)
  const showSkeleton = isLoading && rows.length === 0

  const clearAll = () => {
    table.resetColumnFilters()
    table.setGlobalFilter('')
    onResetFilters?.()
  }

  return (
    <div className={cx('flex w-full flex-col gap-3', className)}>
      {/* toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
          <Input
            value={globalFilter}
            onChange={(e) => table.setGlobalFilter(e.target.value)}
            placeholder="Search…"
            aria-label="Search table"
            className="h-9 pl-9 pr-8"
          />
          {globalFilter && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => table.setGlobalFilter('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:text-zinc-700"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {filterFields.map((f) => (
          <FilterMenu
            key={f.id}
            field={f}
            value={(tableState.columnFilters.find((x) => x.id === f.id)?.value as string[]) ?? []}
            onChange={(next) =>
              table.setColumnFilters((prev) => [
                ...prev.filter((x) => x.id !== f.id),
                ...(next.length ? [{ id: f.id, value: next }] : []),
              ])
            }
          />
        ))}

        {filtersActive && (
          <button
            type="button"
            onClick={clearAll}
            className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            Reset <X className="size-3.5" />
          </button>
        )}

        <div className="ml-auto flex items-center gap-2">
          {onRefresh && (
            <button
              type="button"
              aria-label="Refresh"
              onClick={onRefresh}
              className={cx(ghostBtn, 'px-2.5')}
            >
              <RefreshCw className={cx('size-4', isFetching && 'animate-spin')} />
            </button>
          )}
          <Popover
            align="right"
            trigger={({ toggle }) => (
              <button type="button" aria-label="Row density" onClick={toggle} className={cx(ghostBtn, 'px-2.5')}>
                <Rows3 className="size-4" />
              </button>
            )}
          >
            {(['compact', 'default', 'comfortable'] as const).map((d) => (
              <MenuItem key={d} active={density === d} onClick={() => setDensity(d)}>
                <span className="capitalize">{d}</span>
              </MenuItem>
            ))}
          </Popover>
          <Popover
            align="right"
            trigger={({ toggle }) => (
              <button type="button" onClick={toggle} className={ghostBtn}>
                <Columns3 className="size-4" />
                <span className="hidden sm:inline">Columns</span>
              </button>
            )}
          >
            <div className="max-h-72 overflow-auto">
              {table
                .getAllLeafColumns()
                .filter((c) => c.getCanHide())
                .map((c) => (
                  <MenuItem key={c.id} active={c.getIsVisible()} onClick={() => c.toggleVisibility()}>
                    {c.columnDef.meta?.label ??
                      (typeof c.columnDef.header === 'string' ? c.columnDef.header : c.id)}
                  </MenuItem>
                ))}
            </div>
          </Popover>
          {rightActions}
        </div>
      </div>

      {/* table */}
      <div className="relative overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        {isFetching && (
          <div className="absolute inset-x-0 top-0 z-30 h-0.5 animate-pulse bg-indigo-500" />
        )}
        <div className="max-h-[70vh] overflow-auto">
          <table className="w-full border-separate border-spacing-0 text-sm" style={{ minWidth: table.getTotalSize() }}>
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id} className="bg-zinc-50 dark:bg-zinc-900">
                  {hg.headers.map((h) => {
                    const c = h.column
                    const s = stick(c, 'z-20')
                    const align = c.columnDef.meta?.align ?? 'left'
                    const sorted = c.getIsSorted()
                    const SortIcon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown
                    return (
                      <th
                        key={h.id}
                        scope="col"
                        aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                        style={s.style}
                        className={cx(
                          'sticky top-0 z-10 border-b border-zinc-200 bg-inherit px-4 py-2.5 text-xs font-medium text-zinc-500 dark:border-zinc-800',
                          align === 'right' && 'text-right',
                          align === 'center' && 'text-center',
                          s.className,
                        )}
                      >
                        {h.isPlaceholder ? null : c.getCanSort() ? (
                          <button
                            type="button"
                            onClick={c.getToggleSortingHandler()}
                            className={cx(
                              '-mx-1.5 inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 transition-colors hover:text-zinc-900 dark:hover:text-zinc-100',
                              sorted && 'text-zinc-900 dark:text-zinc-100',
                              align === 'right' && 'flex-row-reverse',
                              ring,
                            )}
                          >
                            {flexRender(c.columnDef.header, h.getContext())}
                            <SortIcon className={cx('size-3.5', !sorted && 'opacity-40')} />
                          </button>
                        ) : (
                          flexRender(c.columnDef.header, h.getContext())
                        )}
                      </th>
                    )
                  })}
                </tr>
              ))}
            </thead>

            <tbody className={cx('transition-opacity', isFetching && !showSkeleton && 'opacity-60')}>
              {showSkeleton &&
                Array.from({ length: Math.min(pageSize, 8) }).map((_, i) => (
                  <tr key={i} className="bg-white dark:bg-zinc-950">
                    {leaf.map((c) => (
                      <td key={c.id} className={cx(DENSITY[density], 'border-b border-zinc-100 dark:border-zinc-900')}>
                        <div className="h-4 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" style={{ width: `${55 + ((i * 17 + c.getIndex() * 23) % 40)}%` }} />
                      </td>
                    ))}
                  </tr>
                ))}

              {!showSkeleton && error && (
                <tr>
                  <td colSpan={colSpan}>
                    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
                      <div className="flex size-10 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400">
                        <AlertTriangle className="size-5" />
                      </div>
                      <div>
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">Couldn’t load data</p>
                        <p className="mt-1 max-w-sm text-sm text-zinc-500">{error.message}</p>
                      </div>
                      {onRetry && (
                        <button type="button" onClick={onRetry} className={ghostBtn}>
                          Try again
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}

              {!showSkeleton && !error && rows.length === 0 && (
                <tr>
                  <td colSpan={colSpan}>
                    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
                      <div className="flex size-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-900">
                        <Inbox className="size-5" />
                      </div>
                      <div>
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">{emptyTitle}</p>
                        <p className="mt-1 text-sm text-zinc-500">{emptyDescription}</p>
                      </div>
                      {filtersActive && (
                        <button type="button" onClick={clearAll} className={ghostBtn}>
                          Clear filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}

              {!showSkeleton &&
                !error &&
                rows.map((row) => (
                  <tr
                    key={row.id}
                    data-selected={row.getIsSelected()}
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={
                      onRowClick
                        ? (e) => {
                            if ((e.target as HTMLElement).closest('button,a,input,label,[role=menuitem]')) return
                            onRowClick(row.original)
                          }
                        : undefined
                    }
                    onKeyDown={
                      onRowClick
                        ? (e) => e.key === 'Enter' && e.target === e.currentTarget && onRowClick(row.original)
                        : undefined
                    }
                    className={cx(
                      'transition-colors',
                      row.getIsSelected()
                        ? 'bg-indigo-50 dark:bg-indigo-500/10'
                        : 'bg-white hover:bg-zinc-50 dark:bg-zinc-950 dark:hover:bg-zinc-900',
                      onRowClick && 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500/50',
                    )}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const c = cell.column
                      const s = stick(c, 'z-[5]')
                      const m = c.columnDef.meta
                      return (
                        <td
                          key={cell.id}
                          style={s.style}
                          className={cx(
                            DENSITY[density],
                            'border-b border-zinc-100 text-zinc-700 dark:border-zinc-900 dark:text-zinc-300',
                            m?.align === 'right' && 'text-right',
                            m?.align === 'center' && 'text-center',
                            m?.tabularNums && 'tabular-nums',
                            s.className,
                          )}
                        >
                          {flexRender(c.columnDef.cell, cell.getContext())}
                        </td>
                      )
                    })}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 px-4 py-2.5 text-sm text-zinc-500 dark:border-zinc-800">
          <p className="tabular-nums">
            {enableRowSelection && selected.length > 0
              ? `${selected.length} selected · `
              : ''}
            {from}–{to} of {total.toLocaleString()}
          </p>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline">Rows</span>
              <Select
                value={String(pageSize)}
                onValueChange={(v) => table.setPageSize(Number(v))}
              >
                <SelectTrigger className="h-8 w-[76px]" aria-label="Rows per page">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent side="top">
                  {[...new Set([...PAGE_SIZES, pageSize])]
                    .sort((a, b) => a - b)
                    .map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <span className="tabular-nums">
              Page {pageIndex + 1} of {Math.max(table.getPageCount(), 1)}
            </span>
            <div className="flex items-center">
              <button type="button" aria-label="First page" className={iconBtn} onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()}>
                <ChevronsLeft className="size-4" />
              </button>
              <button type="button" aria-label="Previous page" className={iconBtn} onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
                <ChevronLeft className="size-4" />
              </button>
              <button type="button" aria-label="Next page" className={iconBtn} onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
                <ChevronRight className="size-4" />
              </button>
              <button type="button" aria-label="Last page" className={iconBtn} onClick={() => table.setPageIndex(table.getPageCount() - 1)} disabled={!table.getCanNextPage()}>
                <ChevronsRight className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* floating bulk bar */}
      {enableRowSelection && selected.length > 0 && bulkActions.length > 0 && (
        <div
          role="toolbar"
          aria-label="Bulk actions"
          className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-zinc-900 p-2 pl-4 text-sm text-white shadow-2xl ring-1 ring-white/10 dark:bg-zinc-800"
        >
          <span className="pr-2 font-medium tabular-nums">{selected.length} selected</span>
          {bulkActions.map((a) => {
            const Icon = a.icon
            return (
              <button
                key={a.label}
                type="button"
                disabled={a.disabled}
                onClick={() => a.onClick(selected.map((s) => s.original), selected.map((s) => s.id))}
                className={cx(
                  'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-medium transition-colors disabled:opacity-50',
                  bulkVariant[a.variant ?? 'secondary'],
                  ring,
                )}
              >
                {Icon && <Icon className="size-4" />}
                {a.label}
              </button>
            )
          })}
          <button
            type="button"
            aria-label="Clear selection"
            onClick={() => table.resetRowSelection()}
            className="ml-1 rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
    </div>
  )
}

export default DataTable
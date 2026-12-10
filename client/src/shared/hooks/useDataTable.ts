import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type {
  ColumnFiltersState,
  TableState,
  VisibilityState,
  OnChangeFn,
  PaginationState,
  RowSelectionState,
  SortingState,
} from '@tanstack/react-table'
import { useCallback, useMemo, useState } from 'react'
import type { PaginationParams, PaginatedResponse } from '@/shared/lib/pagination/pagination.types'

export interface DataTableState {
  pagination: PaginationState
  sorting: SortingState
  columnFilters: ColumnFiltersState
  globalFilter: string
  columnVisibility: VisibilityState
  rowSelection: RowSelectionState
  state: Pick<
    TableState,
    | 'pagination'
    | 'sorting'
    | 'columnFilters'
    | 'globalFilter'
    | 'columnVisibility'
    | 'rowSelection'
  >
  request: PaginationParams
  onPaginationChange: OnChangeFn<PaginationState>
  onSortingChange: OnChangeFn<SortingState>
  onColumnFiltersChange: OnChangeFn<ColumnFiltersState>
  onGlobalFilterChange: OnChangeFn<string>
  onColumnVisibilityChange: OnChangeFn<VisibilityState>
  onRowSelectionChange: OnChangeFn<RowSelectionState>
}

export function useDataTable(
  initialPageSize = 10,
  initialFilters: ColumnFiltersState = [],
): DataTableState {
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: initialPageSize,
  })
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnFilters, setColumnFilters] =
    useState<ColumnFiltersState>(initialFilters)
  const [globalFilter, setGlobalFilter] = useState('')
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})

  const onPaginationChange: OnChangeFn<PaginationState> = useCallback((updater) => {
    setPagination((current) => {
      const next = typeof updater === 'function' ? updater(current) : updater
      return next.pageSize === current.pageSize
        ? next
        : { ...next, pageIndex: 0 }
    })
  }, [])
  const onSortingChange: OnChangeFn<SortingState> = useCallback((updater) => {
    setSorting(updater)
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }, [])
  const onColumnFiltersChange: OnChangeFn<ColumnFiltersState> = useCallback((updater) => {
    setColumnFilters(updater)
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }, [])
  const onGlobalFilterChange: OnChangeFn<string> = useCallback((updater) => {
    setGlobalFilter(updater)
    setPagination((current) =>
      current.pageIndex === 0 ? current : { ...current, pageIndex: 0 },
    )
  }, [])
  const request = useMemo<PaginationParams>(() => {
    const filters = Object.fromEntries(
      columnFilters
        .filter(({ value }) => value !== '' && value !== undefined && value !== null)
        .map(({ id, value }) => [id, value]),
    )
    const sort = sorting[0]
    return {
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      ...(globalFilter.trim()
        ? { search: globalFilter.trim() }
        : {}),
      ...(sort ? { sortBy: sort.id, sortOrder: sort.desc ? 'desc' : 'asc' } : {}),
      ...(Object.keys(filters).length ? { filters } : {}),
    }
  }, [
    columnFilters,
    globalFilter,
    pagination.pageIndex,
    pagination.pageSize,
    sorting,
  ])
  const state = useMemo<DataTableState['state']>(
    () => ({
      pagination,
      sorting,
      columnFilters,
      globalFilter,
      columnVisibility,
      rowSelection,
    }),
    [
      columnFilters,
      columnVisibility,
      globalFilter,
      pagination,
      rowSelection,
      sorting,
    ],
  )

  return {
    pagination,
    sorting,
    columnFilters,
    globalFilter,
    columnVisibility,
    rowSelection,
    state,
    request,
    onPaginationChange,
    onSortingChange,
    onColumnFiltersChange,
    onGlobalFilterChange,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
  }
}

export function usePaginatedDataQuery<TData>({
  queryKey,
  params,
  queryFn,
  enabled = true,
}: {
  queryKey: readonly unknown[]
  params: PaginationParams
  queryFn: (params: PaginationParams) => Promise<PaginatedResponse<TData>>
  enabled?: boolean
}) {
  return useQuery({
    queryKey: [...queryKey, params],
    queryFn: () => queryFn(params),
    enabled,
    placeholderData: keepPreviousData,
  })
}

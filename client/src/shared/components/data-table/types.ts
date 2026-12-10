import type { ComponentType, ReactNode } from 'react'
import type {
  Column,
  ColumnDef,
  ColumnFiltersState,
  ColumnPinningState,
  OnChangeFn,
  PaginationState,
  RowData,
  RowSelectionState,
  SortingState,
  Table,
  TableState,
  VisibilityState,
} from '@tanstack/react-table'

export type DataTableDensity = 'compact' | 'default' | 'comfortable'

export type DataTableIcon = ComponentType<{
  className?: string
  size?: number
}>

export interface DataTableFilterOption {
  value: string
  label: string
  count?: number
  icon?: DataTableIcon
}

export interface DataTableFilterField<TData extends RowData> {
  id: string
  label: string
  options: DataTableFilterOption[]
  placeholder?: string
  icon?: DataTableIcon
  multiple?: boolean
  allValue?: string
  getValue?: (row: TData) => string
}

export interface DataTableBulkAction<TData extends RowData> {
  label: string
  icon?: DataTableIcon
  variant?: 'primary' | 'secondary' | 'danger'
  disabled?: boolean
  onClick: (selectedRows: TData[], selectedRowIds: string[]) => void
}

export interface DataTableColumnMeta {
  label?: string
  align?: 'left' | 'center' | 'right'
  tabularNums?: boolean
  sticky?: 'left' | 'right'
}

declare module '@tanstack/react-table' {
  interface ColumnMeta<TData extends RowData, TValue>
    extends DataTableColumnMeta {}
}

export type DataTableColumn<TData extends RowData, TValue = unknown> =
  ColumnDef<TData, TValue>

export type DataTableInstance<TData extends RowData> = Table<TData>

export interface DataTableProps<
  TData extends RowData,
  TValue = unknown,
> {
  columns: DataTableColumn<TData, TValue>[]
  data: TData[]
  state?: Partial<TableState>
  initialState?: Partial<TableState>
  onPaginationChange?: OnChangeFn<PaginationState>
  onSortingChange?: OnChangeFn<SortingState>
  onColumnFiltersChange?: OnChangeFn<ColumnFiltersState>
  onGlobalFilterChange?: OnChangeFn<string>
  onColumnVisibilityChange?: OnChangeFn<VisibilityState>
  onRowSelectionChange?: OnChangeFn<RowSelectionState>
  onColumnPinningChange?: OnChangeFn<ColumnPinningState>
  manualPagination?: boolean
  manualSorting?: boolean
  manualFiltering?: boolean
  pageCount?: number
  totalRows?: number
  filterFields?: DataTableFilterField<TData>[]
  bulkActions?: DataTableBulkAction<TData>[]
  enableRowSelection?: boolean
  enableMultiSort?: boolean
  stickyActionColumn?: boolean
  density?: DataTableDensity
  onDensityChange?: (density: DataTableDensity) => void
  isLoading?: boolean
  isFetching?: boolean
  error?: Error | null
  onRetry?: () => void
  onRefresh?: () => void
  onRowClick?: (row: TData) => void
  rightActions?: ReactNode
  onResetFilters?: () => void
  emptyTitle?: string
  emptyDescription?: string
  getRowId?: (row: TData, index: number) => string
  className?: string
}

export type DataTableColumnInstance<
  TData extends RowData,
  TValue = unknown,
> = Column<TData, TValue>

import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { RowData } from '@tanstack/react-table'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Badge } from '@/shared/components/ui/badge'
import { DataTableFacetedFilter } from '@/shared/components/data-table/DataTableFacetedFilter'
import { DataTableViewOptions } from '@/shared/components/data-table/DataTableViewOptions'
import type {
  DataTableDensity,
  DataTableFilterField,
  DataTableInstance,
} from '@/shared/components/data-table/types'

export function DataTableToolbar<TData extends RowData>({
  table,
  filterFields = [],
  rightActions,
  onRefresh,
  density,
  onDensityChange,
  manualFiltering = false,
  onResetFilters,
}: {
  table: DataTableInstance<TData>
  filterFields?: DataTableFilterField<TData>[]
  rightActions?: ReactNode
  onRefresh?: () => void
  density: DataTableDensity
  onDensityChange: (density: DataTableDensity) => void
  manualFiltering?: boolean
  onResetFilters?: () => void
}) {
  const globalFilter = String(table.getState().globalFilter ?? '')
  const [searchState, setSearchState] = useState({
    source: globalFilter,
    value: globalFilter,
  })
  const searchValue =
    searchState.source === globalFilter ? searchState.value : globalFilter

  function setSearchValue(value: string) {
    setSearchState({ source: globalFilter, value })
  }

  useEffect(() => {
    if (searchValue === globalFilter) return
    const timeout = window.setTimeout(() => {
      table.setGlobalFilter(searchValue)
      table.setPageIndex(0)
    }, 300)
    return () => window.clearTimeout(timeout)
  }, [globalFilter, searchValue, table])

  const activeColumnFilters = table
    .getState()
    .columnFilters.filter((filter) => {
      const field = filterFields.find(({ id }) => id === filter.id)
      const values = Array.isArray(filter.value)
        ? filter.value.map(String)
        : filter.value === '' || filter.value === undefined || filter.value === null
          ? []
          : [String(filter.value)]
      return !(
        field?.allValue &&
        values.length === 1 &&
        values[0] === field.allValue
      ) && values.length > 0
    })
  const hasActiveFilters = Boolean(globalFilter.trim() || activeColumnFilters.length)

  function resetFilters() {
    setSearchValue('')
    table.setGlobalFilter('')
    table.resetColumnFilters()
    table.setPageIndex(0)
    onResetFilters?.()
  }

  function removeFilterValue(id: string, value: string) {
    const column = table.getColumn(id)
    if (!column) return
    const current = column.getFilterValue()
    if (!Array.isArray(current)) {
      column.setFilterValue(undefined)
      return
    }
    const next = current.filter((entry) => String(entry) !== value)
    column.setFilterValue(next.length ? next : undefined)
  }

  function cycleDensity() {
    const densities: DataTableDensity[] = ['compact', 'default', 'comfortable']
    onDensityChange(densities[(densities.indexOf(density) + 1) % densities.length])
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div className="relative w-full sm:max-w-sm">
          <Search
            aria-hidden="true"
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            aria-label="Search table"
            placeholder="Search..."
            className="h-10 pr-9 pl-9"
            value={searchValue}
            onChange={(event) => setSearchValue(event.currentTarget.value)}
          />
          {searchValue && (
            <Button
              type="button"
              variant="secondary"
              aria-label="Clear search"
              className="absolute right-1 top-1 h-8 w-8 border-0 bg-transparent p-0 hover:bg-muted"
              onClick={() => {
                setSearchValue('')
                table.setGlobalFilter('')
                table.setPageIndex(0)
              }}
            >
              <X aria-hidden="true" size={15} />
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {filterFields.map((field) => {
            const column = table.getColumn(field.id)
            if (!column) return null
            return (
              <DataTableFacetedFilter
                key={field.id}
                column={column}
                field={field}
                showCounts={!manualFiltering}
              />
            )
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2 xl:ml-auto">
          {rightActions}
          <Button
            type="button"
            variant="secondary"
            className="h-10 gap-2 px-3"
            aria-label={`Change row density, currently ${density}`}
            title={`Density: ${density}`}
            onClick={cycleDensity}
          >
            <SlidersHorizontal aria-hidden="true" size={15} />
            <span className="hidden sm:inline">{density}</span>
          </Button>
          <DataTableViewOptions table={table} />
          {onRefresh && (
            <Button
              type="button"
              variant="secondary"
              className="h-10 px-3"
              onClick={onRefresh}
            >
              Refresh
            </Button>
          )}
        </div>
      </div>

      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
          {globalFilter.trim() && (
            <Badge className="gap-1.5 bg-muted text-foreground">
              Search: {globalFilter}
              <button
                type="button"
                aria-label="Remove search filter"
                className="rounded-full outline-none hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => {
                  setSearchValue('')
                  table.setGlobalFilter('')
                  table.setPageIndex(0)
                }}
              >
                <X aria-hidden="true" size={13} />
              </button>
            </Badge>
          )}
          {activeColumnFilters.flatMap((filter) => {
            const field = filterFields.find(({ id }) => id === filter.id)
            const values = Array.isArray(filter.value)
              ? filter.value.map(String)
              : [String(filter.value)]
            return values
              .filter((value) => value !== field?.allValue)
              .map((value) => {
              const label = field?.options.find((option) => option.value === value)?.label
              return (
                <Badge
                  key={`${filter.id}:${value}`}
                  className="gap-1.5 bg-muted text-foreground"
                >
                  {field?.label ?? filter.id}: {label ?? value}
                  <button
                    type="button"
                    aria-label={`Remove ${field?.label ?? filter.id} filter ${label ?? value}`}
                    className="rounded-full outline-none hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => removeFilterValue(filter.id, value)}
                  >
                    <X aria-hidden="true" size={13} />
                  </button>
                </Badge>
              )
            })
          })}
          <Button
            type="button"
            variant="secondary"
            className="h-7 border-0 bg-transparent px-2 text-xs hover:bg-muted"
            onClick={resetFilters}
          >
            Reset All
          </Button>
        </div>
      )}
    </div>
  )
}

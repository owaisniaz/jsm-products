import { useMemo, useState } from 'react'
import type { Column, RowData } from '@tanstack/react-table'
import { ChevronDown, Search, X } from 'lucide-react'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { Checkbox } from '@/shared/components/ui/checkbox'
import { Input } from '@/shared/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/shared/components/ui/popover'
import type { DataTableFilterField } from '@/shared/components/data-table/types'

export function DataTableFacetedFilter<TData extends RowData>({
  column,
  field,
  showCounts = true,
}: {
  column: Column<TData, unknown>
  field: DataTableFilterField<TData>
  showCounts?: boolean
}) {
  const [search, setSearch] = useState('')
  const value = column.getFilterValue()
  const selectedValues = useMemo(
    () =>
      new Set(
        Array.isArray(value)
          ? value.map(String)
          : value === undefined || value === null || value === ''
            ? []
            : [String(value)],
      ),
    [value],
  )
  const selectedCount =
    field.allValue && selectedValues.has(field.allValue)
      ? 0
      : selectedValues.size
  const options = field.options.filter((option) =>
    option.label.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  )
  const Icon = field.icon

  function toggle(valueToToggle: string) {
    if (field.allValue && valueToToggle === field.allValue) {
      column.setFilterValue(
        field.multiple === false ? field.allValue : [field.allValue],
      )
      return
    }
    if (field.multiple === false) {
      column.setFilterValue(
        selectedValues.has(valueToToggle) ? undefined : valueToToggle,
      )
      return
    }
    const next = new Set(selectedValues)
    if (field.allValue) next.delete(field.allValue)
    if (next.has(valueToToggle)) next.delete(valueToToggle)
    else next.add(valueToToggle)
    column.setFilterValue(next.size ? [...next] : undefined)
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          className="h-10 gap-2 px-3 font-medium"
          aria-label={`Filter by ${field.label}`}
        >
          {Icon && <Icon aria-hidden="true" size={15} />}
          {field.label}
          {selectedCount > 0 && (
            <>
              <span className="mx-0.5 h-4 w-px bg-border" />
              <Badge className="border-0 bg-primary/10 px-1.5 text-primary">
                {selectedCount}
              </Badge>
            </>
          )}
          <ChevronDown aria-hidden="true" size={14} className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <div className="border-b border-border p-3">
          <p className="mb-2 text-sm font-medium">{field.label}</p>
          <div className="relative">
            <Search
              aria-hidden="true"
              size={14}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
              placeholder={`Search ${field.label.toLocaleLowerCase()}...`}
              aria-label={`Search ${field.label}`}
              className="h-9 pl-8 pr-8"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear filter search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => setSearch('')}
              >
                <X aria-hidden="true" size={14} />
              </button>
            )}
          </div>
        </div>
        <div className="max-h-64 overflow-y-auto p-1.5">
          {options.length ? (
            options.map((option) => {
              const checked = selectedValues.has(option.value)
              const OptionIcon = option.icon
              const count =
                option.count ??
                (showCounts
                  ? column.getFacetedUniqueValues().get(option.value)
                  : undefined)
              return (
                <div
                  key={option.value}
                  className="flex items-center gap-2 rounded-sm px-2 py-2 text-sm hover:bg-muted/60"
                >
                  <Checkbox
                    aria-label={option.label}
                    checked={checked}
                    onCheckedChange={() => toggle(option.value)}
                  />
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-2 text-left outline-none"
                    aria-pressed={checked}
                    onClick={() => toggle(option.value)}
                  >
                    {OptionIcon && (
                      <OptionIcon
                        aria-hidden="true"
                        size={15}
                        className="text-muted-foreground"
                      />
                    )}
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  </button>
                  {typeof count === 'number' && (
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {count}
                    </span>
                  )}
                </div>
              )
            })
          ) : (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">
              No options found.
            </p>
          )}
        </div>
        {selectedCount > 0 && (
          <div className="border-t border-border p-2">
            <Button
              type="button"
              variant="secondary"
              className="h-8 w-full"
              onClick={() => column.setFilterValue(undefined)}
            >
              Clear filter
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

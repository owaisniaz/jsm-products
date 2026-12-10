import type { ColumnDef, RowData } from '@tanstack/react-table'
import { Checkbox } from '@/shared/components/ui/checkbox'

export function createSelectColumn<
  TData extends RowData,
  TValue = unknown,
>(): ColumnDef<TData, TValue> {
  return {
    id: 'select',
    enableHiding: false,
    enableSorting: false,
    enablePinning: false,
    size: 40,
    header: ({ table }) => (
      <Checkbox
        aria-label="Select all rows on this page"
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && 'indeterminate')
        }
        onCheckedChange={(checked) =>
          table.toggleAllPageRowsSelected(checked === true)
        }
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label={`Select row ${row.id}`}
        checked={row.getIsSelected()}
        onCheckedChange={(checked) => row.toggleSelected(checked === true)}
        onClick={(event) => event.stopPropagation()}
      />
    ),
  }
}

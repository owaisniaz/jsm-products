import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/components/ui/table'
import { Skeleton } from '@/shared/components/ui/skeleton'
import type { DataTableDensity } from '@/shared/components/data-table/types'

export function DataTableSkeleton({
  columns,
  rows = 6,
  density = 'default',
}: {
  columns: number
  rows?: number
  density?: DataTableDensity
}) {
  const cellPadding = {
    compact: 'py-2',
    default: 'py-3',
    comfortable: 'py-4',
  }[density]

  return (
    <div className="overflow-hidden rounded-md border border-border" role="status" aria-label="Loading table">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-muted/40 backdrop-blur-xs">
            <TableRow className="hover:bg-transparent">
              {Array.from({ length: columns }, (_, index) => (
                <TableHead key={index}>
                  <Skeleton className="h-3 w-20" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: rows }, (_, row) => (
              <TableRow key={row} className="hover:bg-transparent">
                {Array.from({ length: columns }, (_, column) => (
                  <TableCell key={column} className={cellPadding}>
                    <Skeleton className={`h-4 ${column % 3 ? 'w-3/4' : 'w-1/2'}`} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

import { Inbox, SearchX } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'

export function DataTableEmptyState({
  hasActiveFilters,
  onClearFilters,
  title,
  description,
}: {
  hasActiveFilters: boolean
  onClearFilters?: () => void
  title: string
  description: string
}) {
  const Icon = hasActiveFilters ? SearchX : Inbox
  return (
    <div className="flex min-h-56 flex-col items-center justify-center rounded-md border border-dashed border-border px-6 py-10 text-center">
      <span className="mb-3 grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
        <Icon aria-hidden="true" size={20} />
      </span>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
      {hasActiveFilters && onClearFilters && (
        <Button
          type="button"
          variant="secondary"
          className="mt-4 h-9"
          onClick={onClearFilters}
        >
          Clear filters
        </Button>
      )}
    </div>
  )
}

import type { ReactNode } from 'react'
import { AlertCircle, Building2, LoaderCircle } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Card } from '@/shared/components/ui/card'

export function HrPage({
  eyebrow = 'People operations',
  title,
  description,
  children,
}: {
  eyebrow?: string
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 lg:px-8">
      <header className="mb-7">
        <p className="text-sm font-medium text-primary">{eyebrow}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          {description}
        </p>
      </header>
      <div className="space-y-5">{children}</div>
    </div>
  )
}

export function HrLoading({ label = 'Loading HR data…' }: { label?: string }) {
  return (
    <div
      className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-5 text-sm text-muted-foreground"
      role="status"
    >
      <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
      {label}
    </div>
  )
}

export function HrQueryError({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <Card className="flex flex-col items-start gap-3 border-destructive/30 p-5 sm:flex-row sm:items-center sm:justify-between">
      <p className="flex items-start gap-2 text-sm text-destructive" role="alert">
        <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
        {message}
      </p>
      <Button type="button" variant="secondary" onClick={onRetry}>
        Retry
      </Button>
    </Card>
  )
}

export function CompanyContextRequired() {
  return (
    <Card className="flex items-start gap-3 p-5">
      <Building2 aria-hidden="true" className="mt-0.5 h-5 w-5 text-primary" />
      <div>
        <h2 className="font-medium">Choose a company context</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          HR records are company-scoped. Select an individual company from the
          organization switcher to continue.
        </p>
      </div>
    </Card>
  )
}

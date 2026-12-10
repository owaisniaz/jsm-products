import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/shared/components/ui/button'
import { RHFInput } from '@/shared/components/form/rhf-input'
import { companySchema, type CompanyValues } from '@/modules/organization/schemas/organization.schema'

interface CompanySetupFormProps {
  initialValues: CompanyValues
  onSubmit: (values: CompanyValues) => void
  onDraftChange: (values: CompanyValues) => void
  isPending: boolean
}

export function CompanySetupForm({
  initialValues,
  onSubmit,
  onDraftChange,
  isPending,
}: CompanySetupFormProps) {
  const form = useForm<z.input<typeof companySchema>, unknown, CompanyValues>({
    resolver: zodResolver(companySchema),
    defaultValues: { ...initialValues, timeZone: initialValues.timeZone ?? 'UTC' },
  })
  const { reset } = form
  const name = form.watch('name')
  const companyCode = form.watch('companyCode')
  const timeZone = form.watch('timeZone')

  useEffect(() => {
    reset({ ...initialValues, timeZone: initialValues.timeZone ?? 'UTC' })
  }, [initialValues, reset])

  useEffect(() => {
    onDraftChange({ name, companyCode, timeZone: timeZone ?? 'UTC' })
  }, [name, companyCode, onDraftChange, timeZone])

  return (
    <form className="space-y-6" onSubmit={form.handleSubmit(onSubmit)}>
      <div className="grid gap-4 sm:grid-cols-2">
        <RHFInput control={form.control} name="name" label="Company name" />
        <RHFInput control={form.control} name="companyCode" label="Company code" placeholder="ACME-01" />
        <RHFInput control={form.control} name="timeZone" label="Company timezone (IANA)" placeholder="Asia/Karachi" />
      </div>
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? 'Creating company...' : 'Create company'}
      </Button>
    </form>
  )
}

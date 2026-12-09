import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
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
  const form = useForm<CompanyValues>({
    resolver: zodResolver(companySchema),
    defaultValues: initialValues,
  })
  const { reset } = form
  const name = form.watch('name')
  const companyCode = form.watch('companyCode')

  useEffect(() => {
    reset(initialValues)
  }, [initialValues, reset])

  useEffect(() => {
    onDraftChange({ name, companyCode })
  }, [name, companyCode, onDraftChange])

  return (
    <form className="space-y-6" onSubmit={form.handleSubmit(onSubmit)}>
      <div className="grid gap-4 sm:grid-cols-2">
        <RHFInput control={form.control} name="name" label="Company name" />
        <RHFInput control={form.control} name="companyCode" label="Company code" placeholder="ACME-01" />
      </div>
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? 'Creating company...' : 'Create company'}
      </Button>
    </form>
  )
}

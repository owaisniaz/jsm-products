import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { useAuthStore } from '@/modules/auth/store/useAuthStore'
import { organizationApi } from '@/modules/organization/api/organization.api'
import { RHFInput } from '@/shared/components/form/rhf-input'
import { Button } from '@/shared/components/ui/button'
import { Card } from '@/shared/components/ui/card'

const companyTimezoneSchema = z.object({
  timeZone: z.string().trim().min(1).max(100).refine((value) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: value })
      return true
    } catch {
      return false
    }
  }, 'Enter a valid IANA timezone, such as Asia/Karachi.'),
})

type CompanyTimezoneValues = z.infer<typeof companyTimezoneSchema>

export function CompanyTimezoneForm() {
  const companyId = useAuthStore((state) =>
    state.activeContext?.type === 'company'
      ? state.activeContext.companyId
      : null,
  )
  const queryClient = useQueryClient()
  const company = useQuery({
    queryKey: ['tenant', companyId, 'company-settings'],
    queryFn: () => {
      if (!companyId) throw new Error('Select a company first')
      return organizationApi.getCompany(companyId)
    },
    enabled: Boolean(companyId),
  })
  const form = useForm<CompanyTimezoneValues>({
    resolver: zodResolver(companyTimezoneSchema),
    defaultValues: { timeZone: 'UTC' },
  })
  const { reset } = form
  const update = useMutation({
    mutationFn: (values: CompanyTimezoneValues) => {
      if (!companyId) throw new Error('Select a company first')
      return organizationApi.updateCompanyTimeZone(
        companyId,
        values.timeZone,
      )
    },
    onSuccess: async (updated) => {
      queryClient.setQueryData(
        ['tenant', companyId, 'company-settings'],
        updated,
      )
      await queryClient.invalidateQueries({
        queryKey: ['tenant', companyId, 'hr', 'employees'],
      })
    },
  })

  useEffect(() => {
    if (company.data) reset({ timeZone: company.data.timeZone })
  }, [company.data, reset])

  return (
    <Card className="p-5">
      <h2 className="font-semibold">Company timezone</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Shift schedules and attendance calculations use this IANA timezone;
        stored attendance instants remain UTC.
      </p>
      {company.isLoading ? (
        <p className="mt-4 text-sm text-muted-foreground" role="status">
          Loading company timezone...
        </p>
      ) : company.error ? (
        <p className="mt-4 text-sm text-destructive" role="alert">
          {company.error.message}
        </p>
      ) : (
        <form
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={form.handleSubmit((values) => update.mutate(values))}
        >
          <div className="w-full sm:max-w-sm">
            <RHFInput
              control={form.control}
              name="timeZone"
              label="IANA timezone"
              placeholder="Asia/Karachi"
              disabled={update.isPending}
            />
          </div>
          <Button type="submit" disabled={update.isPending}>
            {update.isPending ? 'Saving timezone...' : 'Save timezone'}
          </Button>
          {update.error && (
            <p className="text-sm text-destructive sm:self-center" role="alert">
              {update.error.message}
            </p>
          )}
        </form>
      )}
    </Card>
  )
}

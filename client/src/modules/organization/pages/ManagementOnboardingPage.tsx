import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Navigate, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/shared/components/ui/button'
import { Card } from '@/shared/components/ui/card'
import { RHFRadioCards } from '@/shared/components/form/rhf-radio-cards'
import { useSaveCompanyManagementMutation } from '@/modules/organization/hooks/useOrganization'
import {
  managementSchema,
  type ManagementValues,
} from '@/modules/organization/schemas/organization.schema'
import { useOrganizationOnboardingStore } from '@/modules/organization/store/useOrganizationOnboardingStore'
import { ORGANIZATION_LEVEL_ICONS } from '@/shared/config/role-icons'

export function ManagementOnboardingPage() {
  const navigate = useNavigate()
  const group = useOrganizationOnboardingStore((state) => state.group)
  const company = useOrganizationOnboardingStore((state) => state.company)
  const savedManagement = useOrganizationOnboardingStore((state) => state.management)
  const setManagement = useOrganizationOnboardingStore((state) => state.setManagement)
  const mutation = useSaveCompanyManagementMutation()
  const initialManagement =
    savedManagement === 'group' && !group
      ? 'independent'
      : savedManagement ?? (company?.groupId && group ? 'group' : 'independent')
  const form = useForm<ManagementValues>({
    resolver: zodResolver(managementSchema),
    defaultValues: { management: initialManagement },
  })
  const selectedManagement = form.watch('management')

  useEffect(() => {
    setManagement(selectedManagement)
  }, [selectedManagement, setManagement])

  if (!company) {
    return <Navigate to="/onboarding/company" replace />
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-24">
      <Card className="w-full max-w-xl p-7">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">Step 3 of 3 · Management</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">Choose how to manage your company</h1>
        <p className="mt-2 mb-6 text-sm text-muted-foreground">
          Select whether the company should remain associated with its group or operate independently.
        </p>
        <div className="mb-6 rounded-md border border-border bg-muted/30 p-4">
          <p className="font-medium text-foreground">{company.name}</p>
          <p className="mt-1 text-sm text-muted-foreground">{company.companyCode}</p>
          {group && (
            <p className="mt-2 text-sm text-muted-foreground">Available group: {group.name}</p>
          )}
        </div>
        <p className="mb-3 text-sm text-muted-foreground">
          The current API saves the company’s group association only; it does not expose separate group-level configuration settings.
        </p>
        <form
          className="space-y-6"
          onSubmit={form.handleSubmit(({ management }) => {
            if (management === 'group' && !group) {
              toast.error('Create a group before choosing group management')
              return
            }
            mutation.mutate({
              companyId: company.id,
              groupId: management === 'group' ? group?.id ?? null : null,
            })
          })}
        >
          <RHFRadioCards
            control={form.control}
            name="management"
            options={[
              {
                value: 'group',
                title: 'Managed by group',
                description: group
                  ? `Keep this company associated with ${group.name}.`
                  : 'Create a group in the previous step to enable this option.',
                icon: ORGANIZATION_LEVEL_ICONS.GROUP,
                disabled: !group,
              },
              {
                value: 'independent',
                title: 'Managed independently',
                description: 'Remove the group association and manage this company independently.',
                icon: ORGANIZATION_LEVEL_ICONS.STANDALONE,
              },
            ]}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => navigate('/onboarding/company')}
              disabled={mutation.isPending}
            >
              Back
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving...' : 'Save and finish'}
            </Button>
          </div>
        </form>
      </Card>
    </main>
  )
}

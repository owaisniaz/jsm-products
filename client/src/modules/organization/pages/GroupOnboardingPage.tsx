import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/shared/components/ui/button'
import { Card } from '@/shared/components/ui/card'
import { RHFInput } from '@/shared/components/form/rhf-input'
import { useCreateGroupMutation } from '@/modules/organization/hooks/useOrganization'
import { groupSchema, type GroupValues } from '@/modules/organization/schemas/organization.schema'
import { useOrganizationOnboardingStore } from '@/modules/organization/store/useOrganizationOnboardingStore'

export function GroupOnboardingPage() {
  const navigate = useNavigate()
  const group = useOrganizationOnboardingStore((state) => state.group)
  const groupNameDraft = useOrganizationOnboardingStore((state) => state.groupNameDraft)
  const setGroupNameDraft = useOrganizationOnboardingStore((state) => state.setGroupNameDraft)
  const setManagement = useOrganizationOnboardingStore((state) => state.setManagement)
  const mutation = useCreateGroupMutation()
  const form = useForm<GroupValues>({
    resolver: zodResolver(groupSchema),
    defaultValues: { name: groupNameDraft },
  })
  const name = form.watch('name')

  useEffect(() => setGroupNameDraft(name), [name, setGroupNameDraft])

  return (
    <main className="grid min-h-screen place-items-center px-4 py-24">
      <Card className="w-full max-w-xl p-7">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">Step 1 of 3 · Optional group</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
          {group ? 'Group created' : 'Create a group'}
        </h1>
        {group ? (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              This group has been saved and will be available when you create your company.
            </p>
            <div className="mt-6 rounded-md border border-border bg-muted/30 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Group name</p>
              <p className="mt-1 font-medium text-foreground">{group.name}</p>
            </div>
            <Button
              type="button"
              className="mt-6 w-full"
              onClick={() => navigate('/onboarding/company')}
            >
              Continue to company
            </Button>
          </>
        ) : (
          <>
            <p className="mt-2 mb-6 text-sm text-muted-foreground">
              Create a group now, or skip this step and set up an independent company.
            </p>
            <form
              className="space-y-6"
              onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
            >
              <RHFInput control={form.control} name="name" label="Group name" />
              <div className="grid gap-3 sm:grid-cols-2">
                <Button type="submit" disabled={mutation.isPending}>
                  {mutation.isPending ? 'Creating group...' : 'Create group'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={mutation.isPending}
                  onClick={() => {
                    setManagement('independent')
                    navigate('/onboarding/company')
                  }}
                >
                  Skip group
                </Button>
              </div>
            </form>
          </>
        )}
      </Card>
    </main>
  )
}

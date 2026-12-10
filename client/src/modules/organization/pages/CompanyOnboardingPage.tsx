import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AppApiError } from '@/shared/api/api-error'
import { Button } from '@/shared/components/ui/button'
import { Card } from '@/shared/components/ui/card'
import { RHFInput } from '@/shared/components/form/rhf-input'
import { CompanySetupForm } from '@/modules/organization/components/CompanySetupForm'
import {
  useCompleteCompanySetupMutation,
  useCreateCompanyMutation,
  useCreateGroupMutation,
  useGroupCompaniesQuery,
  useGroupsQuery,
} from '@/modules/organization/hooks/useOrganization'
import { useOrganizationOnboardingStore } from '@/modules/organization/store/useOrganizationOnboardingStore'
import { groupSchema, type GroupValues } from '@/modules/organization/schemas/organization.schema'

type SetupType = 'company' | 'group'

function getErrorMessage(error: unknown): string {
  if (error instanceof AppApiError) return error.message
  if (error instanceof Error) return error.message
  return 'Unable to load organization setup. Please try again.'
}

export function CompanyOnboardingPage() {
  const [setupType, setSetupType] = useState<SetupType>('group')
  const [isCreatingGroup, setIsCreatingGroup] = useState(false)
  const group = useOrganizationOnboardingStore((state) => state.group)
  const groupNameDraft = useOrganizationOnboardingStore((state) => state.groupNameDraft)
  const setGroupNameDraft = useOrganizationOnboardingStore((state) => state.setGroupNameDraft)
  const setGroup = useOrganizationOnboardingStore((state) => state.setGroup)
  const companyDraft = useOrganizationOnboardingStore((state) => state.companyDraft)
  const setCompanyDraft = useOrganizationOnboardingStore((state) => state.setCompanyDraft)
  const mutation = useCreateCompanyMutation()
  const groupMutation = useCreateGroupMutation()
  const groupsQuery = useGroupsQuery()
  const groups = groupsQuery.data ?? []
  const selectedGroup =
    groups.find((candidate) => candidate.id === group?.id) ?? groups[0] ?? null
  const groupCompaniesQuery = useGroupCompaniesQuery(
    setupType === 'group' ? selectedGroup?.id ?? null : null,
  )
  const companies = groupCompaniesQuery.data ?? []
  const finishSetup = useCompleteCompanySetupMutation(
    companies[0]?.id,
    companies[0]?.groupId ?? null,
  )
  const groupForm = useForm<GroupValues>({
    resolver: zodResolver(groupSchema),
    defaultValues: { name: groupNameDraft },
  })
  const groupName = groupForm.watch('name')

  useEffect(() => setGroupNameDraft(groupName), [groupName, setGroupNameDraft])
  useEffect(() => {
    if (selectedGroup && selectedGroup.id !== group?.id) {
      setCompanyDraft({ name: '', companyCode: '', timeZone: 'UTC' })
      setGroup(selectedGroup)
    }
  }, [group?.id, selectedGroup, setCompanyDraft, setGroup])

  const showGroupForm = groups.length === 0 || isCreatingGroup

  return (
    <main className="grid min-h-screen place-items-center px-4 py-24">
      <Card className="w-full max-w-2xl p-7">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          Company setup
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
          Set up your organization
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Create a group to organize multiple companies, or set up one standalone company.
          Your progress is saved as each item is created.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-2 rounded-md border border-border p-1">
          <Button
            type="button"
            variant={setupType === 'group' ? 'primary' : 'secondary'}
            aria-pressed={setupType === 'group'}
            onClick={() => {
              if (setupType !== 'group') setCompanyDraft({ name: '', companyCode: '', timeZone: 'UTC' })
              setSetupType('group')
            }}
          >
            Company group
          </Button>
          <Button
            type="button"
            variant={setupType === 'company' ? 'primary' : 'secondary'}
            aria-pressed={setupType === 'company'}
            onClick={() => {
              if (setupType !== 'company') setCompanyDraft({ name: '', companyCode: '', timeZone: 'UTC' })
              setSetupType('company')
            }}
          >
            Standalone company
          </Button>
        </div>

        {setupType === 'group' ? (
          <section className="mt-6 space-y-5" aria-labelledby="group-setup-title">
            <div>
              <h2 id="group-setup-title" className="font-semibold text-foreground">
                1. Create or select a group
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Each company you add will be associated with this group.
              </p>
            </div>

            {groupsQuery.isPending ? (
              <p className="text-sm text-muted-foreground" role="status" aria-busy="true">
                Restoring your saved groups...
              </p>
            ) : groupsQuery.isError && !groupsQuery.data ? (
              <div className="space-y-3 rounded-md border border-destructive/40 p-4">
                <p className="text-sm text-destructive">{getErrorMessage(groupsQuery.error)}</p>
                <Button type="button" variant="secondary" onClick={() => groupsQuery.refetch()}>
                  Retry loading groups
                </Button>
              </div>
            ) : (
              <>
                {groups.length > 0 && (
                  <div className="space-y-2" aria-label="Your company groups">
                    {groups.map((item) => (
                      <Button
                        key={item.id}
                        type="button"
                        variant={selectedGroup?.id === item.id ? 'primary' : 'secondary'}
                        className="w-full justify-start text-left"
                        aria-pressed={selectedGroup?.id === item.id}
                        onClick={() => setGroup(item)}
                      >
                        {item.name}
                      </Button>
                    ))}
                  </div>
                )}

                {showGroupForm ? (
                  <form
                    className="space-y-4 rounded-md border border-border p-4"
                    onSubmit={groupForm.handleSubmit((values) =>
                      groupMutation.mutate(values, {
                        onSuccess: () => setIsCreatingGroup(false),
                      }),
                    )}
                  >
                    <RHFInput control={groupForm.control} name="name" label="Group name" />
                    <div className="flex flex-col-reverse gap-3 sm:flex-row">
                      {groups.length > 0 && (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => setIsCreatingGroup(false)}
                          disabled={groupMutation.isPending}
                        >
                          Cancel
                        </Button>
                      )}
                      <Button type="submit" disabled={groupMutation.isPending}>
                        {groupMutation.isPending ? 'Creating group...' : 'Create group'}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setIsCreatingGroup(true)}
                  >
                    Create another group
                  </Button>
                )}

                {selectedGroup && !showGroupForm && (
                  <div className="space-y-5 border-t border-border pt-5">
                    <div>
                      <h2 className="font-semibold text-foreground">
                        2. Add companies to {selectedGroup.name}
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Add companies one at a time. Each successful company is saved immediately.
                      </p>
                    </div>

                    {groupCompaniesQuery.isPending ? (
                      <p className="text-sm text-muted-foreground" role="status" aria-busy="true">
                        Loading companies in this group...
                      </p>
                    ) : groupCompaniesQuery.isError ? (
                      <div className="space-y-3 rounded-md border border-destructive/40 p-4">
                        <p className="text-sm text-destructive">
                          {getErrorMessage(groupCompaniesQuery.error)}
                        </p>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => groupCompaniesQuery.refetch()}
                        >
                          Retry loading companies
                        </Button>
                      </div>
                    ) : (
                      <>
                        <ul className="space-y-2" aria-label="Companies in this group">
                          {companies.map((item) => (
                            <li
                              key={item.id}
                              className="flex flex-col gap-1 rounded-md border border-border bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <span className="font-medium text-foreground">{item.name}</span>
                              <span className="text-sm text-muted-foreground">
                                {item.companyCode}
                              </span>
                            </li>
                          ))}
                        </ul>

                        <CompanySetupForm
                          key={selectedGroup.id}
                          initialValues={companyDraft}
                          onSubmit={(values) =>
                            mutation.mutate({
                              values,
                              groupId: selectedGroup.id,
                              finishSetup: false,
                            })
                          }
                          onDraftChange={setCompanyDraft}
                          isPending={mutation.isPending}
                        />

                        {companies.length > 0 && (
                          <Button
                            type="button"
                            className="w-full"
                            onClick={() => finishSetup.mutate()}
                            disabled={finishSetup.isPending}
                          >
                            {finishSetup.isPending
                              ? 'Finishing setup...'
                              : 'Finish setup and open dashboard'}
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        ) : (
          <section className="mt-6 space-y-4" aria-labelledby="standalone-setup-title">
            <div>
              <h2 id="standalone-setup-title" className="font-semibold text-foreground">
                Create a standalone company
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                This company will not be associated with a group.
              </p>
            </div>
            <CompanySetupForm
              initialValues={companyDraft}
              onSubmit={(values) =>
                mutation.mutate({ values, groupId: null, finishSetup: true })
              }
              onDraftChange={setCompanyDraft}
              isPending={mutation.isPending}
            />
          </section>
        )}
      </Card>
    </main>
  )
}

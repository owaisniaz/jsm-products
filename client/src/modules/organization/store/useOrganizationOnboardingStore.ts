import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Company, Group } from '@/modules/organization/api/organization.api'
import type { ManagementMode } from '@/modules/organization/schemas/organization.schema'

interface CompanyDraft {
  name: string
  companyCode: string
  timeZone: string
}

interface OrganizationOnboardingState {
  ownerUserId: string | null
  group: Group | null
  groupNameDraft: string
  company: Company | null
  companyDraft: CompanyDraft
  management: ManagementMode | null
  initializeForUser: (ownerUserId: string) => void
  setGroupNameDraft: (name: string) => void
  setCompanyDraft: (draft: CompanyDraft) => void
  setGroup: (group: Group) => void
  setCompany: (company: Company) => void
  setManagement: (management: ManagementMode) => void
  clearDraft: () => void
}

const initialDraft = {
  group: null,
  groupNameDraft: '',
  company: null,
  companyDraft: { name: '', companyCode: '', timeZone: 'UTC' },
  management: null,
}

export const useOrganizationOnboardingStore = create<OrganizationOnboardingState>()(
  persist(
    (set) => ({
      ownerUserId: null,
      ...initialDraft,
      initializeForUser: (ownerUserId) =>
        set((state) =>
          state.ownerUserId === ownerUserId
            ? state
            : { ownerUserId, ...initialDraft },
        ),
      setGroupNameDraft: (groupNameDraft) =>
        set((state) =>
          state.groupNameDraft === groupNameDraft ? state : { groupNameDraft },
        ),
      setCompanyDraft: (companyDraft) =>
        set((state) =>
          state.companyDraft.name === companyDraft.name &&
          state.companyDraft.companyCode === companyDraft.companyCode &&
          state.companyDraft.timeZone === companyDraft.timeZone
            ? state
            : { companyDraft },
        ),
      setGroup: (group) =>
        set({
          group,
          groupNameDraft: group.name,
          management: 'group',
        }),
      setCompany: (company) =>
        set((state) => ({
          company,
          companyDraft: {
            name: company.name,
            companyCode: company.companyCode,
            timeZone: company.timeZone,
          },
          management: company.groupId
            ? 'group'
            : state.management ?? 'independent',
        })),
      setManagement: (management) => set({ management }),
      clearDraft: () => set((state) => ({ ownerUserId: state.ownerUserId, ...initialDraft })),
    }),
    { name: 'organization-onboarding-draft' },
  ),
)

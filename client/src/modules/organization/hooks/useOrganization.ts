import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { AppApiError } from '@/shared/api/api-error'
import { authApi } from '@/modules/auth/api/auth.api'
import { organizationApi } from '@/modules/organization/api/organization.api'
import type {
  CompanyValues,
  GroupValues,
} from '@/modules/organization/schemas/organization.schema'
import type {
  OrganizationContexts,
  SwitchOrganizationContext,
} from '@/modules/organization/api/organization.api'
import { useOrganizationOnboardingStore } from '@/modules/organization/store/useOrganizationOnboardingStore'
import { useAuthStore } from '@/modules/auth/store/useAuthStore'

export function useOrganizationContextsQuery() {
  const identityRole = useAuthStore((state) => state.identityRole)
  return useQuery({
    queryKey: ['contexts'],
    queryFn: organizationApi.listContexts,
    enabled: identityRole === 'SUPER_ADMIN',
  })
}

export function useSwitchOrganizationContextMutation() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const setActiveContext = useAuthStore((state) => state.setActiveContext)
  return useMutation({
    mutationFn: (target: SwitchOrganizationContext) =>
      organizationApi.switchContext(target),
    onSuccess: async (activeContext) => {
      setActiveContext(activeContext)
      queryClient.removeQueries({ queryKey: ['tenant'] })
      queryClient.setQueryData<OrganizationContexts>(
        ['contexts'],
        (current) => current ? { ...current, activeContext } : current,
      )
      toast.success(`Switched to ${activeContext.name}`)
      navigate('/dashboard', { replace: true })
    },
    onError: (error: AppApiError) => toast.error(error.message),
  })
}

export function useCreateGroupMutation() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const setGroup = useOrganizationOnboardingStore((state) => state.setGroup)
  return useMutation({
    mutationFn: (values: GroupValues) => organizationApi.createGroup(values),
    onSuccess: async (group) => {
      setGroup(group)
      await queryClient.invalidateQueries({ queryKey: ['tenant', 'groups'] })
      toast.success('Group created')
      navigate('/onboarding/company')
    },
    onError: (error: AppApiError) => toast.error(error.message),
  })
}

interface CreateCompanyVariables {
  values: CompanyValues
  groupId: string | null
  finishSetup?: boolean
}

export function useCreateCompanyMutation() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const setCompany = useOrganizationOnboardingStore((state) => state.setCompany)
  const setCompanyDraft = useOrganizationOnboardingStore((state) => state.setCompanyDraft)
  const clearDraft = useOrganizationOnboardingStore((state) => state.clearDraft)
  const completeCompanySetup = useAuthStore((state) => state.completeCompanySetup)
  const setActiveContext = useAuthStore((state) => state.setActiveContext)
  return useMutation({
    mutationFn: ({ values, groupId }: CreateCompanyVariables) =>
      organizationApi.createCompany(values, groupId),
    onSuccess: async (company, variables) => {
      setCompany(company)
      if (variables.finishSetup === false) {
        setCompanyDraft({ name: '', companyCode: '', timeZone: 'UTC' })
        await queryClient.invalidateQueries({
          queryKey: ['tenant', 'companies', variables.groupId],
        })
        toast.success('Company added to group')
        return
      }

      const activeContext = await organizationApi.switchContext({
        type: 'company',
        groupId: variables.groupId,
        companyId: company.id,
      })
      clearDraft()
      await authApi.completeCompanySetup()
      completeCompanySetup(company.id)
      setActiveContext(activeContext)
      await queryClient.invalidateQueries({ queryKey: ['tenant'] })
      toast.success('Company created')
      navigate('/dashboard', { replace: true })
    },
    onError: (error: AppApiError) => toast.error(error.message),
  })
}

interface SaveManagementVariables {
  companyId: string
  groupId: string | null
}

export function useSaveCompanyManagementMutation() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const completeCompanySetup = useAuthStore((state) => state.completeCompanySetup)
  const setActiveContext = useAuthStore((state) => state.setActiveContext)
  const setCompany = useOrganizationOnboardingStore((state) => state.setCompany)
  const clearDraft = useOrganizationOnboardingStore((state) => state.clearDraft)

  return useMutation({
    mutationFn: async ({ companyId, groupId }: SaveManagementVariables) => {
      const company = await organizationApi.updateCompanyGroup(companyId, groupId)
      const activeContext = await organizationApi.switchContext({
        type: 'company',
        groupId,
        companyId,
      })
      await authApi.completeCompanySetup()
      return { company, activeContext }
    },
    onSuccess: async ({ company, activeContext }) => {
      setCompany(company)
      completeCompanySetup(company.id)
      setActiveContext(activeContext)
      clearDraft()
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['tenant'] }),
        queryClient.invalidateQueries({ queryKey: ['user'] }),
      ])
      toast.success('Company setup completed')
      navigate('/dashboard', { replace: true })
    },
    onError: (error: AppApiError) => toast.error(error.message),
  })
}

export function useCompleteCompanySetupMutation(
  activeCompanyId?: string,
  groupId?: string | null,
) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const completeCompanySetup = useAuthStore((state) => state.completeCompanySetup)
  const setActiveContext = useAuthStore((state) => state.setActiveContext)
  const clearDraft = useOrganizationOnboardingStore((state) => state.clearDraft)
  return useMutation({
    mutationFn: async () => {
      if (!activeCompanyId) {
        throw new AppApiError({
          message: 'Create a company before completing setup.',
          statusCode: 400,
        })
      }
      const activeContext = await organizationApi.switchContext({
        type: 'company',
        groupId: groupId ?? null,
        companyId: activeCompanyId,
      })
      await authApi.completeCompanySetup()
      return activeContext
    },
    onSuccess: async (activeContext) => {
      completeCompanySetup(activeCompanyId)
      setActiveContext(activeContext)
      clearDraft()
      await queryClient.invalidateQueries({ queryKey: ['tenant'] })
      toast.success('Company setup completed')
      navigate('/dashboard', { replace: true })
    },
    onError: (error: AppApiError) => toast.error(error.message),
  })
}

export function useCompaniesQuery() {
  return useQuery({
    queryKey: ['tenant', 'companies', null],
    queryFn: () => organizationApi.listCompanies(),
  })
}

export function useGroupsQuery() {
  return useQuery({
    queryKey: ['tenant', 'groups'],
    queryFn: organizationApi.listGroups,
  })
}

export function useGroupCompaniesQuery(groupId: string | null) {
  return useQuery({
    queryKey: ['tenant', 'companies', groupId],
    queryFn: () => {
      if (!groupId) throw new Error('Select a group before loading its companies')
      return organizationApi.listCompaniesForGroup(groupId)
    },
    enabled: Boolean(groupId),
  })
}

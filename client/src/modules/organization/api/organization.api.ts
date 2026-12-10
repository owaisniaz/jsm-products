import { apiClient } from '@/shared/api/axios-instance'
import type {
  CompanyValues,
  GroupValues,
} from '@/modules/organization/schemas/organization.schema'
import type { ActiveOrganizationContext } from '@/modules/auth/store/useAuthStore'
import { AppApiError } from '@/shared/api/api-error'

export interface Company {
  id: string
  name: string
  companyCode: string
  groupId: string | null
  isActive: boolean
  timeZone: string
  createdAt: string
  updatedAt: string
}

export interface Group {
  id: string
  name: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface CompanyList {
  data: Company[]
  meta: { total: number; page: number; limit: number; totalPages: number }
}

export interface GroupList {
  data: Group[]
  meta: { total: number; page: number; limit: number; totalPages: number }
}

export interface OrganizationContexts {
  activeContext: ActiveOrganizationContext | null
  groups: ContextGroup[]
  standaloneCompanies: ContextCompany[]
}

interface ContextCompany {
  id: string
  name: string
  code: string
}

interface ContextGroup {
  id: string
  name: string
  companies: ContextCompany[]
}

export type SwitchOrganizationContext =
  | { type: 'group'; groupId: string }
  | { type: 'company'; groupId: string | null; companyId: string }

interface ListOptions {
  groupId?: string
  isActive?: boolean
  limit?: number
  page?: number
}

function queryString(options: ListOptions): string {
  const params = new URLSearchParams()
  Object.entries(options).forEach(([key, value]) => {
    if (value !== undefined) params.set(key, String(value))
  })
  const query = params.toString()
  return query ? `?${query}` : ''
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isContextCompany(value: unknown): value is ContextCompany {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.code === 'string'
  )
}

function parseActiveContext(value: unknown): ActiveOrganizationContext | null | undefined {
  if (value === null) return null
  if (
    !isRecord(value) ||
    typeof value.name !== 'string' ||
    (value.type !== 'group' && value.type !== 'company')
  ) {
    return undefined
  }
  if (value.type === 'group' && typeof value.groupId === 'string' && value.companyId === null) {
    return {
      type: 'group',
      groupId: value.groupId,
      companyId: null,
      name: value.name,
    }
  }
  if (
    value.type === 'company' &&
    typeof value.companyId === 'string' &&
    (typeof value.groupId === 'string' || value.groupId === null)
  ) {
    return {
      type: 'company',
      groupId: value.groupId,
      companyId: value.companyId,
      name: value.name,
    }
  }
  return undefined
}

function parseOrganizationContexts(value: unknown): OrganizationContexts {
  if (
    !isRecord(value) ||
    !Array.isArray(value.groups) ||
    !Array.isArray(value.standaloneCompanies)
  ) {
    throw new AppApiError({
      message: 'The server returned an invalid organization-context response.',
      statusCode: 502,
    })
  }
  const activeContext = parseActiveContext(value.activeContext)
  const groups: ContextGroup[] = []
  for (const candidate of value.groups) {
    if (
      !isRecord(candidate) ||
      typeof candidate.id !== 'string' ||
      typeof candidate.name !== 'string' ||
      !Array.isArray(candidate.companies) ||
      !candidate.companies.every(isContextCompany)
    ) {
      throw new AppApiError({
        message: 'The server returned an invalid organization-context response.',
        statusCode: 502,
      })
    }
    groups.push({
      id: candidate.id,
      name: candidate.name,
      companies: candidate.companies,
    })
  }
  if (activeContext === undefined || !value.standaloneCompanies.every(isContextCompany)) {
    throw new AppApiError({
      message: 'The server returned an invalid organization-context response.',
      statusCode: 502,
    })
  }
  return {
    activeContext,
    groups,
    standaloneCompanies: value.standaloneCompanies,
  }
}

function parseSwitchedContext(value: unknown): ActiveOrganizationContext {
  const context = parseActiveContext(value)
  if (!context) {
    throw new AppApiError({
      message: 'The server returned an invalid active organization context.',
      statusCode: 502,
    })
  }
  return context
}

async function loadAllPages<T>(
  loadPage: (page: number) => Promise<{
    data: T[]
    meta: { totalPages: number }
  }>,
): Promise<T[]> {
  const firstPage = await loadPage(1)
  const data = [...firstPage.data]
  for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
    const nextPage = await loadPage(page)
    data.push(...nextPage.data)
  }
  return data
}

export const organizationApi = {
  listContexts: async () =>
    parseOrganizationContexts(await apiClient.get<unknown>('/contexts')),
  switchContext: async (target: SwitchOrganizationContext) =>
    parseSwitchedContext(
      await apiClient.post<unknown, SwitchOrganizationContext>(
        '/contexts/switch',
        target,
      ),
    ),
  createGroup: (values: GroupValues): Promise<Group> =>
    apiClient.post<Group, { name: string; isActive: boolean }>('/groups', {
      name: values.name,
      isActive: true,
    }),
  createCompany: (
    values: CompanyValues,
    groupId: string | null,
  ): Promise<Company> =>
    apiClient.post<Company, CompanyValues & { groupId: string | null; isActive: boolean }>('/companies', {
      name: values.name,
      companyCode: values.companyCode,
      timeZone: values.timeZone,
      groupId,
      isActive: true,
    }),
  updateCompanyGroup: (companyId: string, groupId: string | null) =>
    apiClient.patch<Company, { groupId: string | null }>(`/companies/${companyId}`, { groupId }),
  getCompany: (companyId: string) =>
    apiClient.get<Company>(`/companies/${companyId}`),
  updateCompanyTimeZone: (companyId: string, timeZone: string) =>
    apiClient.patch<Company, { timeZone: string }>(
      `/companies/${companyId}`,
      { timeZone },
    ),
  listCompanies: (options: ListOptions = {}) =>
    apiClient.get<CompanyList>(`/companies${queryString(options)}`),
  listCompaniesForGroup: (groupId: string) =>
    loadAllPages((page) =>
      apiClient.get<CompanyList>(
        `/companies${queryString({ groupId, isActive: true, limit: 100, page })}`,
      ),
    ),
  listGroups: () =>
    loadAllPages((page) =>
      apiClient.get<GroupList>(
        `/groups${queryString({ isActive: true, limit: 100, page })}`,
      ),
    ),
}

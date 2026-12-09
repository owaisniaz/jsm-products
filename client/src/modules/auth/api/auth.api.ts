import { apiClient } from '@/shared/api/axios-instance'
import type {
  ActiveOrganizationContext,
  AuthNavigationItem,
  AuthUser,
} from '@/modules/auth/store/useAuthStore'
import type {
  ForgotPasswordValues,
  ResetPasswordOtpValues,
  SignUpRequest,
  SignInValues,
  UpdatePasswordValues,
} from '@/modules/auth/schemas/auth.schema'
import { AppApiError } from '@/shared/api/api-error'
import type { IdentityRole } from '@/modules/auth/store/useAuthStore'

export interface AuthResponse {
  user: AuthUser
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isIdentityRole(value: unknown): value is IdentityRole {
  return value === 'SUPER_ADMIN' || value === 'ADMIN' || value === 'EMPLOYEE'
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
  if (
    value.type === 'group' &&
    typeof value.groupId === 'string' &&
    value.companyId === null
  ) {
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

function parseNavigationItem(value: unknown): AuthNavigationItem | undefined {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.label !== 'string' ||
    !Array.isArray(value.children) ||
    !(value.path === undefined || typeof value.path === 'string') ||
    !(value.icon === undefined || typeof value.icon === 'string')
  ) {
    return undefined
  }
  const children: AuthNavigationItem[] = []
  for (const rawChild of value.children) {
    const child = parseNavigationItem(rawChild)
    if (!child) return undefined
    children.push(child)
  }
  if (value.path === undefined && children.length === 0) return undefined
  return {
    id: value.id,
    label: value.label,
    ...(typeof value.path === 'string' ? { path: value.path } : {}),
    ...(typeof value.icon === 'string' ? { icon: value.icon } : {}),
    children: children as AuthNavigationItem[],
  }
}

function parseNavigation(value: unknown): AuthNavigationItem[] | undefined {
  if (!Array.isArray(value)) return undefined
  const navigation: AuthNavigationItem[] = []
  for (const rawItem of value) {
    const item = parseNavigationItem(rawItem)
    if (!item) return undefined
    navigation.push(item)
  }
  return navigation
}

function parseAuthResponse(value: unknown): AuthResponse {
  const user = isRecord(value) && isRecord(value.user) ? value.user : null
  const activeContext = user ? parseActiveContext(user.activeContext) : undefined
  const navigation = user ? parseNavigation(user.navigation) : undefined
  if (
    !user ||
    typeof user.id !== 'string' ||
    typeof user.email !== 'string' ||
    !isIdentityRole(user.identityRole) ||
    !(typeof user.activeCompanyId === 'string' || user.activeCompanyId === null) ||
    !(typeof user.activeGroupId === 'string' || user.activeGroupId === null) ||
    activeContext === undefined ||
    navigation === undefined ||
    typeof user.hasCompletedCompanySetup !== 'boolean' ||
    !Array.isArray(user.permissions) ||
    !user.permissions.every((permission) => typeof permission === 'string') ||
    !(typeof user.avatarUrl === 'string' || user.avatarUrl === null) ||
    !(user.username === undefined || typeof user.username === 'string')
  ) {
    throw new AppApiError({
      message: 'The server returned an invalid authenticated-user response.',
      statusCode: 502,
    })
  }

  return {
    user: {
      id: user.id,
      email: user.email,
      ...(typeof user.username === 'string' ? { username: user.username } : {}),
      avatarUrl: user.avatarUrl,
      identityRole: user.identityRole,
      activeCompanyId: user.activeCompanyId,
      activeGroupId: user.activeGroupId,
      activeContext,
      hasCompletedCompanySetup: user.hasCompletedCompanySetup,
      permissions: user.permissions,
      navigation,
    },
  }
}

async function readAuthResponse(request: Promise<unknown>): Promise<AuthResponse> {
  return parseAuthResponse(await request)
}

interface MessageResponse {
  message: string
}

export const authApi = {
  signUp: (values: SignUpRequest) =>
    readAuthResponse(apiClient.post<unknown, SignUpRequest>('/auth/signup', values)),
  signIn: (values: SignInValues) =>
    readAuthResponse(apiClient.post<unknown, SignInValues>('/auth/signin', values)),
  acceptInvite: (values: { token: string; password: string }) =>
    readAuthResponse(
      apiClient.post<unknown, typeof values>('/auth/accept-invite', values),
    ),
  refresh: () =>
    readAuthResponse(apiClient.post<unknown, void>('/auth/refresh')),
  getMe: () => readAuthResponse(apiClient.get<unknown>('/auth/me')),
  completeCompanySetup: () =>
    apiClient.post<{ hasCompletedCompanySetup: boolean }, void>(
      '/auth/onboarding/complete',
    ),
  logout: () => apiClient.post<void, void>('/auth/logout'),
  forgotPassword: (values: ForgotPasswordValues) =>
    apiClient.post<MessageResponse, ForgotPasswordValues>('/auth/forgot-password', values),
  verifyResetOtp: (values: Pick<ResetPasswordOtpValues, 'email' | 'otp'>) =>
    apiClient.post<MessageResponse, Pick<ResetPasswordOtpValues, 'email' | 'otp'>>('/auth/verify-otp', values),
  resetPassword: ({ email, otp, newPassword }: ResetPasswordOtpValues) =>
    apiClient.post<MessageResponse, { email: string; otp: string; newPassword: string }>('/auth/reset-password', {
      email,
      otp,
      newPassword,
    }),
  updatePassword: ({ currentPassword, newPassword }: UpdatePasswordValues) =>
    readAuthResponse(
      apiClient.patch<
        AuthResponse,
        { currentPassword: string; newPassword: string }
      >('/auth/update-password', { currentPassword, newPassword }),
    ),
}

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type IdentityRole = 'SUPER_ADMIN' | 'ADMIN' | 'EMPLOYEE'

export type ActiveOrganizationContext =
  | {
      type: 'group'
      groupId: string
      companyId: null
      name: string
    }
  | {
      type: 'company'
      groupId: string | null
      companyId: string
      name: string
    }

export interface AuthNavigationItem {
  id: string
  label: string
  path?: string
  icon?: string
  children: AuthNavigationItem[]
}

export interface AuthUser {
  id: string
  username?: string
  email: string
  avatarUrl: string | null
  identityRole: IdentityRole
  activeCompanyId: string | null
  activeGroupId: string | null
  activeContext: ActiveOrganizationContext | null
  hasCompletedCompanySetup: boolean
  permissions: string[]
  navigation: AuthNavigationItem[]
}

export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated' | 'error'

interface AuthState {
  user: AuthUser | null
  isAuthenticated: boolean
  identityRole: IdentityRole | null
  activeCompanyId: string | null
  activeGroupId: string | null
  activeContext: ActiveOrganizationContext | null
  hasCompletedCompanySetup: boolean
  permissions: string[]
  authStatus: AuthStatus
  authInitializationError: string | null
  setSession: (user: AuthUser) => void
  setActiveContext: (context: ActiveOrganizationContext) => void
  completeCompanySetup: (activeCompanyId?: string) => void
  clearSession: () => void
  beginAuthInitialization: () => void
  setAuthInitializationError: (message: string) => void
}

export const selectIsAuthenticated = (state: AuthState) =>
  state.authStatus === 'authenticated' &&
  state.isAuthenticated &&
  Boolean(state.user?.id)

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      identityRole: null,
      activeCompanyId: null,
      activeGroupId: null,
      activeContext: null,
      hasCompletedCompanySetup: false,
      permissions: [],
      authStatus: 'initializing',
      authInitializationError: null,
      setSession: (user) => {
        set({
          user,
          isAuthenticated: true,
          identityRole: user.identityRole,
          activeCompanyId: user.activeCompanyId,
          activeGroupId: user.activeGroupId,
          activeContext: user.activeContext,
          hasCompletedCompanySetup: user.hasCompletedCompanySetup,
          permissions: user.permissions,
          authStatus: 'authenticated',
          authInitializationError: null,
        })
      },
      setActiveContext: (activeContext) =>
        set((state) => ({
          activeContext,
          activeCompanyId: activeContext.type === 'company' ? activeContext.companyId : null,
          activeGroupId: activeContext.type === 'group' ? activeContext.groupId : null,
          user: state.user
            ? {
                ...state.user,
                activeContext,
                activeCompanyId: activeContext.type === 'company' ? activeContext.companyId : null,
                activeGroupId: activeContext.type === 'group' ? activeContext.groupId : null,
              }
            : null,
        })),
      completeCompanySetup: (activeCompanyId) =>
        set((state) => ({
          user: state.user
            ? {
                ...state.user,
                hasCompletedCompanySetup: true,
                ...(activeCompanyId ? { activeCompanyId } : {}),
              }
            : null,
          ...(activeCompanyId ? { activeCompanyId } : {}),
          hasCompletedCompanySetup: true,
        })),
      clearSession: () =>
        set({
          user: null,
          isAuthenticated: false,
          identityRole: null,
          activeCompanyId: null,
          activeGroupId: null,
          activeContext: null,
          hasCompletedCompanySetup: false,
          permissions: [],
          authStatus: 'unauthenticated',
          authInitializationError: null,
        }),
      beginAuthInitialization: () =>
        set({ authStatus: 'initializing', authInitializationError: null }),
      setAuthInitializationError: (authInitializationError) =>
        set({ authStatus: 'error', authInitializationError }),
    }),
    {
      name: 'auth-session',
      partialize: ({
        user,
        isAuthenticated,
        identityRole,
        activeCompanyId,
        activeGroupId,
        activeContext,
        hasCompletedCompanySetup,
        permissions,
      }) => ({
        user,
        isAuthenticated,
        identityRole,
        activeCompanyId,
        activeGroupId,
        activeContext,
        hasCompletedCompanySetup,
        permissions,
      }),
    },
  ),
)

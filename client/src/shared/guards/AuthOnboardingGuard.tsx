import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { selectIsAuthenticated, useAuthStore } from '@/modules/auth/store/useAuthStore'

export function AuthOnboardingGuard() {
  const location = useLocation()
  const isAuthenticated = useAuthStore(selectIsAuthenticated)
  const identityRole = useAuthStore((state) => state.identityRole)
  const hasSetup = useAuthStore((state) => state.hasCompletedCompanySetup)
  const isCompanyOnboarding = location.pathname === '/onboarding/company'

  if (!isAuthenticated) {
    return <Navigate to="/auth/signin" replace state={{ from: location }} />
  }
  if (identityRole === 'SUPER_ADMIN' && !hasSetup) {
    if (!isCompanyOnboarding) {
      return <Navigate to="/onboarding/company" replace />
    }
    return <Outlet />
  }
  if (isCompanyOnboarding) {
    return <Navigate to="/dashboard" replace />
  }
  return <Outlet />
}

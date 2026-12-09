import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import {
  useAuthStore,
  type AuthNavigationItem,
} from '@/modules/auth/store/useAuthStore'
import { CompanyContextRequired } from '@/modules/hr/components/hr-ui'

function containsPath(
  items: AuthNavigationItem[],
  pathname: string,
): boolean {
  return items.some(
    (item) =>
      item.path === pathname || containsPath(item.children, pathname),
  )
}

export function HrRouteGuard({
  children,
}: {
  children: ReactNode
}) {
  const { pathname } = useLocation()
  const navigation = useAuthStore((state) => state.user?.navigation ?? [])
  const activeContext = useAuthStore((state) => state.activeContext)
  const allowed = containsPath(navigation, pathname)

  if (!allowed) return <Navigate to="/dashboard" replace />
  if (activeContext?.type !== 'company') {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 lg:px-8">
        <CompanyContextRequired />
      </div>
    )
  }
  return children
}

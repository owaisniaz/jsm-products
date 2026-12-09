import {
  Banknote,
  Building2,
  CalendarDays,
  ChevronDown,
  Clock,
  Circle,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useLogoutMutation } from '@/modules/auth/hooks/useAuthMutations'
import {
  useAuthStore,
  type AuthNavigationItem,
} from '@/modules/auth/store/useAuthStore'
import { OrganizationSwitcher } from '@/modules/organization/components/OrganizationSwitcher'
import { ThemeToggle } from '@/shared/components/theme/ThemeToggle'
import { RoleBadge } from '@/shared/components/ui/role-badge'

const navigationIcons: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  users: Users,
  clock: Clock,
  calendar: CalendarDays,
  banknote: Banknote,
  settings: Settings,
}

function isItemActive(item: AuthNavigationItem, pathname: string): boolean {
  return Boolean(
    (item.path && (pathname === item.path || pathname.startsWith(`${item.path}/`))) ||
      item.children.some((child) => isItemActive(child, pathname)),
  )
}

function NavigationEntry({
  item,
  depth = 0,
}: {
  item: AuthNavigationItem
  depth?: number
}) {
  const { pathname } = useLocation()
  const hasChildren = item.children.length > 0
  const isActive = item.path === pathname
  const containsActive = isItemActive(item, pathname)
  const [manuallyExpanded, setManuallyExpanded] = useState<boolean | null>(null)
  const expanded = manuallyExpanded ?? containsActive
  const Icon = (item.icon && navigationIcons[item.icon]) || Circle
  const itemClassName = `flex min-h-9 w-full items-center gap-2.5 rounded-md border px-3 text-left text-sm font-medium transition-colors ${
    depth > 0 ? 'pl-9' : ''
  } ${
    isActive
      ? 'border-border bg-muted/40 text-foreground'
      : 'border-transparent text-muted-foreground hover:bg-muted/40 hover:text-foreground'
  }`

  if (hasChildren) {
    return (
      <div>
        <button
          type="button"
          className={itemClassName}
          aria-expanded={expanded}
          onClick={() => setManuallyExpanded(!expanded)}
        >
          <Icon aria-hidden="true" size={16} strokeWidth={1.75} />
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
          />
        </button>
        {expanded && (
          <div role="group" aria-label={`${item.label} submenu`} className="mt-1 space-y-1">
            {item.children.map((child) => (
              <NavigationEntry key={child.id} item={child} depth={depth + 1} />
            ))}
          </div>
        )}
      </div>
    )
  }

  if (!item.path) return null
  return (
    <NavLink
      to={item.path}
      end
      className={({ isActive: routeIsActive }) =>
        `${itemClassName} ${routeIsActive ? 'border-border bg-muted/40 text-foreground' : ''}`
      }
    >
      <Icon aria-hidden="true" size={16} strokeWidth={1.75} />
      <span className="min-w-0 truncate">{item.label}</span>
    </NavLink>
  )
}

export function DashboardLayout() {
  const user = useAuthStore((state) => state.user)
  const identityRole = useAuthStore((state) => state.identityRole)
  const activeContext = useAuthStore((state) => state.activeContext)
  const navigation = useAuthStore((state) => state.user?.navigation ?? [])
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false)
  const logout = useLogoutMutation()
  useEffect(() => setAvatarLoadFailed(false), [user?.avatarUrl])
  const initials =
    (user?.username ?? 'User')
      .trim()
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'U'

  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-border bg-card lg:block">
        <div className="flex h-16 items-center border-b border-border px-5">
          <Building2 className="mr-2 h-5 w-5 text-primary" strokeWidth={1.75} />
          <span className="font-semibold tracking-tight text-foreground">JSM Workspace</span>
        </div>
        <nav aria-label="Main navigation" className="space-y-1 p-3">
          {navigation.length ? (
            navigation.map((item) => <NavigationEntry key={item.id} item={item} />)
          ) : (
            <p className="px-3 py-2 text-sm text-muted-foreground">
              No navigation available
            </p>
          )}
        </nav>
      </aside>
      <header className="fixed right-0 top-0 left-0 z-10 flex h-16 items-center justify-between border-b border-border bg-card px-4 lg:left-64 lg:px-7">
        <div className="flex items-center">
          <Menu className="mr-3 h-5 w-5 text-muted-foreground lg:hidden" strokeWidth={1.75} />
          {identityRole === 'SUPER_ADMIN' ? (
            <OrganizationSwitcher />
          ) : activeContext ? (
            <span className="max-w-[min(56vw,22rem)] truncate text-sm font-medium text-foreground" title={activeContext.name}>
              {activeContext.name} · {activeContext.type === 'group' ? 'Group' : 'Company'}
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          <div
            className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-border bg-muted text-xs font-semibold text-muted-foreground"
            role="img"
            aria-label={`${user?.username ?? 'User'} profile`}
          >
            {user?.avatarUrl && !avatarLoadFailed ? (
              <img
                src={user.avatarUrl}
                alt=""
                className="h-full w-full object-cover"
                onError={() => setAvatarLoadFailed(true)}
              />
            ) : (
              <span aria-hidden="true">{initials}</span>
            )}
          </div>
          <span className="hidden text-sm text-muted-foreground sm:block">{user?.username ?? user?.email}</span>
          {identityRole && <RoleBadge roleName={identityRole} />}
          <ThemeToggle />
          <button
            type="button"
            className="inline-flex h-9 items-center rounded-md border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted/40"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
          >
            <LogOut className="mr-2 h-4 w-4" strokeWidth={1.75} /> Sign out
          </button>
        </div>
      </header>
      <main className="pt-16 lg:pl-64">
        <Outlet />
      </main>
    </div>
  )
}

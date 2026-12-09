import { Navigate, Outlet } from 'react-router-dom'
import { ArrowUpRight, Layers3, ShieldCheck, UsersRound } from 'lucide-react'
import { selectIsAuthenticated, useAuthStore } from '@/modules/auth/store/useAuthStore'
import { ThemeToggle } from '@/shared/components/theme/ThemeToggle'

export function AuthLayout() {
  const isAuthenticated = useAuthStore(selectIsAuthenticated)
  const user = useAuthStore((state) => state.user)
  if (isAuthenticated) {
    const destination =
      user?.identityRole === 'SUPER_ADMIN' &&
      !user.hasCompletedCompanySetup
        ? '/onboarding/company'
        : '/dashboard'
    return <Navigate to={destination} replace />
  }
  return (
    <main className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -bottom-48 right-[-8rem] h-[32rem] w-[32rem] rounded-full bg-info/10 blur-3xl" />
        <div className="absolute inset-0 bg-gradient-to-br from-background/20 via-background/70 to-background/30" />
      </div>
      <ThemeToggle className="absolute right-4 top-4 z-10 sm:right-6 sm:top-6" />
      <div className="relative mx-auto grid min-h-screen w-full max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-8 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-20 lg:px-12">
        <section className="hidden max-w-xl lg:block" aria-label="Workspace introduction">
          <div className="mb-8 inline-flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-card/80 text-primary">
            <Layers3 aria-hidden="true" size={23} strokeWidth={1.8} />
          </div>
          <p className="mb-4 text-sm font-medium tracking-wide text-primary">
            A clearer way to work together
          </p>
          <h2 className="max-w-lg text-5xl font-semibold leading-[1.08] tracking-[-0.04em] text-foreground">
            Bring your people and work into focus.
          </h2>
          <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground">
            A thoughtful workspace for the teams building what comes next.
          </p>
          <div className="mt-10 space-y-4 border-t border-border/80 pt-6">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <ShieldCheck aria-hidden="true" className="h-4 w-4 text-primary" />
              Secure access to your workspace
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <UsersRound aria-hidden="true" className="h-4 w-4 text-primary" />
              Built around the people on your team
            </div>
          </div>
          <p className="mt-12 flex items-center gap-1 text-xs text-muted-foreground">
            Sign in to pick up where you left off
            <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
          </p>
        </section>
        <div className="flex w-full justify-center lg:justify-end">
          <Outlet />
        </div>
      </div>
    </main>
  )
}

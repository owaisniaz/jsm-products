import { useEffect, type ReactNode } from 'react'
import { RouterProvider } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { queryClient } from '@/app/query-client'
import { router } from '@/app/router'
import { AppApiError } from '@/shared/api/api-error'
import { Button } from '@/shared/components/ui/button'
import { ThemeProvider } from '@/shared/components/theme/ThemeProvider'
import { useTheme } from '@/shared/components/theme/useTheme'
import { authApi } from '@/modules/auth/api/auth.api'
import { useAuthStore } from '@/modules/auth/store/useAuthStore'

let authRestorePromise: Promise<void> | null = null

function restoreAuthSession(): Promise<void> {
  if (!authRestorePromise) {
    authRestorePromise = authApi
      .getMe()
      .then(({ user }) => {
        useAuthStore.getState().setSession(user)
      })
      .catch((error: unknown) => {
        const authStore = useAuthStore.getState()
        if (error instanceof AppApiError && error.statusCode === 401) {
          authStore.clearSession()
          return
        }
        authStore.setAuthInitializationError(
          error instanceof Error ? error.message : 'Unable to restore your session',
        )
      })
      .finally(() => {
        authRestorePromise = null
      })
  }
  return authRestorePromise
}

function AuthInitializationGate({ children }: { children: ReactNode }) {
  const status = useAuthStore((state) => state.authStatus)
  const error = useAuthStore((state) => state.authInitializationError)
  const beginAuthInitialization = useAuthStore((state) => state.beginAuthInitialization)

  useEffect(() => {
    if (status === 'initializing') void restoreAuthSession()
  }, [status])

  if (status === 'initializing') {
    return (
      <main className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">
        Restoring your session...
      </main>
    )
  }

  if (status === 'error') {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-4 text-foreground">
        <div className="max-w-md text-center">
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
          <Button
            type="button"
            className="mt-4"
            onClick={beginAuthInitialization}
          >
            Retry
          </Button>
        </div>
      </main>
    )
  }

  return children
}

function AppContent() {
  const { resolvedTheme } = useTheme()

  return (
    <QueryClientProvider client={queryClient}>
      <AuthInitializationGate>
        <RouterProvider router={router} />
      </AuthInitializationGate>
      <Toaster position="top-right" richColors closeButton theme={resolvedTheme} />
    </QueryClientProvider>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  )
}

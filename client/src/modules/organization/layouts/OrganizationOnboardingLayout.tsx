import { useEffect, useState } from 'react'
import { LogOut } from 'lucide-react'
import { Outlet, Navigate } from 'react-router-dom'
import { Button } from '@/shared/components/ui/button'
import { Modal } from '@/shared/components/ui/modal'
import { useLogoutMutation } from '@/modules/auth/hooks/useAuthMutations'
import { useAuthStore } from '@/modules/auth/store/useAuthStore'
import { useOrganizationOnboardingStore } from '@/modules/organization/store/useOrganizationOnboardingStore'

export function OrganizationOnboardingLayout() {
  const userId = useAuthStore((state) => state.user?.id)
  const ownerUserId = useOrganizationOnboardingStore((state) => state.ownerUserId)
  const initializeForUser = useOrganizationOnboardingStore((state) => state.initializeForUser)
  const [isLogoutConfirmationOpen, setIsLogoutConfirmationOpen] = useState(false)
  const logout = useLogoutMutation()

  useEffect(() => {
    if (userId) initializeForUser(userId)
  }, [initializeForUser, userId])

  if (!userId) return <Navigate to="/auth/signin" replace />
  if (ownerUserId !== userId) {
    return (
      <div
        className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground"
        role="status"
        aria-busy="true"
      >
        Restoring onboarding progress...
      </div>
    )
  }

  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <header className="absolute inset-x-0 top-0 z-10 flex justify-end px-4 py-4 sm:px-6 sm:py-6">
        <Button
          type="button"
          variant="secondary"
          className="h-9 px-3"
          onClick={() => setIsLogoutConfirmationOpen(true)}
          disabled={logout.isPending}
        >
          <LogOut aria-hidden="true" className="mr-2 h-4 w-4" strokeWidth={1.75} />
          Sign out
        </Button>
      </header>
      <Outlet />
      <Modal
        open={isLogoutConfirmationOpen}
        title="Confirm logout"
        description="Are you sure you want to log out?"
        onClose={() => setIsLogoutConfirmationOpen(false)}
      >
        <div className="mt-6 flex justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setIsLogoutConfirmationOpen(false)}
            disabled={logout.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
          >
            {logout.isPending ? 'Logging out...' : 'Logout'}
          </Button>
        </div>
      </Modal>
    </div>
  )
}

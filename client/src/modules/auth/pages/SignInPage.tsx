import { Link } from 'react-router-dom'
import { Card } from '@/shared/components/ui/card'
import { SignInForm } from '@/modules/auth/components/SignInForm'

export function SignInPage() {
  return (
    <Card className="auth-enter w-full max-w-[440px] rounded-2xl border-border/80 bg-card/95 p-6 sm:p-9">
      <div className="mb-7">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          Workspace access
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-[2rem]">
          Welcome back
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Sign in with your work account to continue.
        </p>
      </div>
      <SignInForm />
      <div className="my-6 border-t border-border" />
      <p className="text-center text-sm text-muted-foreground">
        New to the workspace?{' '}
        <Link
          className="rounded-sm font-semibold text-primary underline-offset-4 transition-colors hover:text-primary/80 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          to="/auth/signup"
        >
          Create an account
        </Link>
      </p>
    </Card>
  )
}

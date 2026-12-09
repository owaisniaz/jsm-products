import { Link } from 'react-router-dom'
import { Card } from '@/shared/components/ui/card'
import { SignUpForm } from '@/modules/auth/components/SignUpForm'

export function SignUpPage() {
  return (
    <Card className="auth-enter w-full max-w-[440px] rounded-2xl border-border/80 bg-card/95 p-6 sm:p-9">
      <div className="mb-7">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          Get started
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-[2rem]">
          Create your account
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Start with your details. You can set up your workspace next.
        </p>
      </div>
      <SignUpForm />
      <div className="my-6 border-t border-border" />
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link
          className="rounded-sm font-semibold text-primary underline-offset-4 transition-colors hover:text-primary/80 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          to="/auth/signin"
        >
          Sign in
        </Link>
      </p>
    </Card>
  )
}

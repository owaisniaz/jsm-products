import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router-dom'
import { Card } from '@/shared/components/ui/card'
import { Button } from '@/shared/components/ui/button'
import { RHFInput } from '@/shared/components/form/rhf-input'
import { useAcceptInviteMutation } from '@/modules/auth/hooks/useAuthMutations'
import {
  acceptInviteSchema,
  type AcceptInviteValues,
} from '@/modules/auth/schemas/auth.schema'

export function AcceptInvitePage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const mutation = useAcceptInviteMutation()
  const form = useForm<AcceptInviteValues>({
    resolver: zodResolver(acceptInviteSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })

  return (
    <Card className="auth-enter w-full max-w-[440px] rounded-2xl border-border/80 bg-card/95 p-6 sm:p-9">
      <div className="mb-7">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          Company invitation
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          Join your workspace
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Set a password to accept your invitation and continue to your dashboard.
        </p>
      </div>
      {!token ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive" role="alert">
          This invitation link is missing its token. Ask your company administrator for a new invite.
        </p>
      ) : (
        <form
          className="space-y-5"
          onSubmit={form.handleSubmit((values) =>
            mutation.mutate({ token, password: values.password }),
          )}
          aria-busy={mutation.isPending}
        >
          <RHFInput
            control={form.control}
            name="password"
            label="Password"
            type="password"
            autoComplete="new-password"
            disabled={mutation.isPending}
          />
          <RHFInput
            control={form.control}
            name="confirmPassword"
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            disabled={mutation.isPending}
          />
          {mutation.error && (
            <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive" role="alert">
              {mutation.error.message}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending ? 'Accepting invitation...' : 'Accept invitation'}
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link className="font-semibold text-primary hover:underline" to="/auth/signin">
          Sign in
        </Link>
      </p>
    </Card>
  )
}

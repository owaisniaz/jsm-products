import { LoaderCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { RHFInput } from '@/shared/components/form/rhf-input'
import { Button } from '@/shared/components/ui/button'
import { signInSchema, type SignInValues } from '@/modules/auth/schemas/auth.schema'
import { useSignInMutation } from '@/modules/auth/hooks/useAuthMutations'

export function SignInForm() {
  const mutation = useSignInMutation()
  const [useCompanyCode, setUseCompanyCode] = useState(false)
  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '', companyCode: '' },
  })
  return (
    <form
      className="space-y-5"
      onSubmit={form.handleSubmit((values) => {
        const companyCode = values.companyCode?.trim()
        mutation.mutate({
          email: values.email,
          password: values.password,
          ...(useCompanyCode && companyCode ? { companyCode } : {}),
        })
      })}
      aria-busy={mutation.isPending}
    >
      <RHFInput
        control={form.control}
        name="email"
        label="Work email"
        type="email"
        placeholder="you@company.com"
        autoComplete="email"
      />
      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        <input
          type="checkbox"
          checked={useCompanyCode}
          onChange={(event) => setUseCompanyCode(event.target.checked)}
          className="h-4 w-4 rounded border-border accent-primary"
        />
        Sign in with a company code
      </label>
      {useCompanyCode && (
        <RHFInput
          control={form.control}
          name="companyCode"
          label="Company code"
          placeholder="ACME-01"
          autoComplete="organization"
        />
      )}
      <div className="space-y-2">
        <RHFInput
          control={form.control}
          name="password"
          label="Password"
          type="password"
          placeholder="Enter your password"
          autoComplete="current-password"
        />
        <div className="text-right">
          <Link
            className="rounded-sm text-sm font-medium text-primary underline-offset-4 transition-colors hover:text-primary/80 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            to="/auth/forgot-password"
          >
            Forgot password?
          </Link>
        </div>
      </div>
      {mutation.error && (
        <p
          className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
          role="alert"
        >
          {mutation.error.message}
        </p>
      )}
      <Button
        type="submit"
        className="w-full gap-2 transition-transform hover:-translate-y-px active:translate-y-0"
        disabled={mutation.isPending}
      >
        {mutation.isPending && <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />}
        {mutation.isPending ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  )
}

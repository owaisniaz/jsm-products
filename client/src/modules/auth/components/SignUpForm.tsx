import { LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { RHFInput } from '@/shared/components/form/rhf-input'
import { Button } from '@/shared/components/ui/button'
import { RHFImageUploader, commitSignupAvatar } from '@/modules/media'
import {
  signUpSchema,
  type SignUpFormValues,
  type SignUpValues,
} from '@/modules/auth/schemas/auth.schema'
import { useSignUpMutation } from '@/modules/auth/hooks/useAuthMutations'

export function SignUpForm() {
  const mutation = useSignUpMutation()
  const [submissionStep, setSubmissionStep] = useState<'idle' | 'uploading' | 'creating'>('idle')
  const form = useForm<SignUpFormValues, unknown, SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      username: '',
      email: '',
      password: '',
      passwordConfirm: '',
      avatar: { kind: 'empty' },
    },
  })

  async function submit(values: SignUpValues): Promise<void> {
    form.clearErrors('avatar')
    let avatarAssetId: string | undefined
    if (values.avatar.kind === 'staged') {
      setSubmissionStep('uploading')
      try {
        avatarAssetId = await commitSignupAvatar(values.avatar)
      } catch (error: unknown) {
        form.setError('avatar', {
          type: 'server',
          message:
            error instanceof Error ? error.message : 'The profile photo could not be uploaded.',
        })
        setSubmissionStep('idle')
        return
      }
    }

    setSubmissionStep('creating')
    mutation.mutate(
      {
        username: values.username,
        email: values.email,
        password: values.password,
        passwordConfirm: values.passwordConfirm,
        ...(avatarAssetId ? { avatarAssetId } : {}),
      },
      { onSettled: () => setSubmissionStep('idle') },
    )
  }

  const isBusy = submissionStep !== 'idle' || mutation.isPending

  return (
    <form
      className="space-y-5"
      onSubmit={form.handleSubmit(submit)}
      aria-busy={isBusy}
    >
      <RHFImageUploader
        name="avatar"
        control={form.control}
        label="Profile Photo (Optional)"
        aspectRatio="square"
        maxSizeMb={2}
        disabled={isBusy}
      />
      <RHFInput
        control={form.control}
        name="username"
        label="Username"
        placeholder="Choose a username"
        autoComplete="username"
        disabled={isBusy}
      />
      <RHFInput
        control={form.control}
        name="email"
        label="Work email"
        type="email"
        placeholder="you@company.com"
        autoComplete="email"
        disabled={isBusy}
      />
      <RHFInput
        control={form.control}
        name="password"
        label="Password"
        type="password"
        placeholder="At least 8 characters"
        autoComplete="new-password"
        disabled={isBusy}
      />
      <RHFInput
        control={form.control}
        name="passwordConfirm"
        label="Confirm password"
        type="password"
        placeholder="Re-enter your password"
        autoComplete="new-password"
        disabled={isBusy}
      />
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
        {isBusy && <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />}
        {submissionStep === 'uploading'
          ? 'Uploading photo...'
          : isBusy
            ? 'Creating account...'
            : 'Create account'}
      </Button>
    </form>
  )
}

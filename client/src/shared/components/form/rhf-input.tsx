import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import type { FieldPath, FieldValues } from 'react-hook-form'
import { useController, type Control } from 'react-hook-form'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'

interface Props<T extends FieldValues> {
  control: Control<T>
  name: FieldPath<T>
  label: string
  type?: 'text' | 'email' | 'password'
  placeholder?: string
  autoComplete?: string
  disabled?: boolean
}

export function RHFInput<T extends FieldValues>({ control, name, label, ...props }: Props<T>) {
  const { field, fieldState } = useController({ control, name })
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)
  const isPassword = props.type === 'password'
  const errorId = `${name}-error`

  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <div className="relative">
        <Input
          id={name}
          {...field}
          {...props}
          type={isPassword && isPasswordVisible ? 'text' : props.type}
          className={isPassword ? 'pr-11' : undefined}
          aria-invalid={Boolean(fieldState.error)}
          aria-describedby={fieldState.error ? errorId : undefined}
        />
        {isPassword && (
          <button
            type="button"
            className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-r-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
            aria-pressed={isPasswordVisible}
            onClick={() => setIsPasswordVisible((visible) => !visible)}
          >
            {isPasswordVisible ? (
              <EyeOff aria-hidden="true" size={17} />
            ) : (
              <Eye aria-hidden="true" size={17} />
            )}
          </button>
        )}
      </div>
      {fieldState.error && (
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {fieldState.error.message}
        </p>
      )}
    </div>
  )
}

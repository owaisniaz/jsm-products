import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import type { InputHTMLAttributes } from 'react'
import type { FieldPath, FieldValues } from 'react-hook-form'
import { useController, type Control } from 'react-hook-form'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'

interface Props<T extends FieldValues, TTransformedValues = T>
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    'name' | 'value' | 'defaultValue' | 'onChange' | 'type'
  > {
  control: Control<T, unknown, TTransformedValues>
  name: FieldPath<T>
  label: string
  type?: InputHTMLAttributes<HTMLInputElement>['type']
  valueAsNumber?: boolean
  setValueAs?: (value: string) => unknown
}

export function RHFInput<T extends FieldValues, TTransformedValues = T>({
  control,
  name,
  label,
  id = name,
  type = 'text',
  valueAsNumber = false,
  setValueAs,
  className,
  ...props
}: Props<T, TTransformedValues>) {
  const { field, fieldState } = useController({ control, name })
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)
  const isPassword = type === 'password'
  const errorId = `${id}-error`

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          {...field}
          {...props}
          type={isPassword && isPasswordVisible ? 'text' : type}
          value={field.value ?? ''}
          onChange={(event) => {
            const value = event.currentTarget.value
            field.onChange(
              setValueAs
                ? setValueAs(value)
                : valueAsNumber
                  ? value === '' ? Number.NaN : Number(value)
                  : value,
            )
          }}
          className={[className, isPassword ? 'pr-11' : '']
            .filter(Boolean)
            .join(' ')}
          aria-invalid={Boolean(fieldState.error)}
          aria-describedby={
            fieldState.error ? errorId : props['aria-describedby']
          }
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

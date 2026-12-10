import type { FieldPath, FieldValues } from 'react-hook-form'
import { useController } from 'react-hook-form'
import type { Control } from 'react-hook-form'
import { Checkbox } from '@/shared/components/ui/checkbox'
import { Label } from '@/shared/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { Textarea } from '@/shared/components/ui/textarea'

interface SelectOption {
  value: string
  label: string
}

export function HrSelectField<T extends FieldValues, TTransformedValues = T>({
  control,
  name,
  label,
  options,
  placeholder,
  description,
  disabled = false,
}: {
  control: Control<T, unknown, TTransformedValues>
  name: FieldPath<T>
  label: string
  options: SelectOption[]
  placeholder: string
  description?: string
  disabled?: boolean
}) {
  const { field, fieldState } = useController<
    T,
    FieldPath<T>,
    TTransformedValues
  >({ control, name })
  const id = name.replaceAll('.', '-')
  const descriptionId = `${id}-description`
  const errorId = `${id}-error`

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select
        name={field.name}
        value={field.value ?? ''}
        onValueChange={field.onChange}
        disabled={disabled}
      >
        <SelectTrigger
          id={id}
          ref={field.ref}
          onBlur={field.onBlur}
          aria-invalid={Boolean(fieldState.error)}
          aria-describedby={[
            description ? descriptionId : '',
            fieldState.error ? errorId : '',
          ].filter(Boolean).join(' ') || undefined}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {description && (
        <p id={descriptionId} className="text-xs text-muted-foreground">
          {description}
        </p>
      )}
      {fieldState.error && (
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {fieldState.error.message}
        </p>
      )}
    </div>
  )
}

export function HrCheckboxField<T extends FieldValues, TTransformedValues = T>({
  control,
  name,
  label,
  id: providedId,
  checkedValue,
  variant = 'default',
  disabled = false,
}: {
  control: Control<T, unknown, TTransformedValues>
  name: FieldPath<T>
  label: string
  id?: string
  checkedValue?: string | number
  variant?: 'default' | 'chip'
  disabled?: boolean
}) {
  const { field, fieldState } = useController<
    T,
    FieldPath<T>,
    TTransformedValues
  >({ control, name })
  const id = providedId ?? name.replaceAll('.', '-')
  const errorId = `${id}-error`
  const isChecked = checkedValue === undefined
    ? field.value === true
    : Array.isArray(field.value) && field.value.includes(checkedValue)

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className={variant === 'chip'
          ? `inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm transition-colors ${
              isChecked
                ? 'border-primary/30 bg-accent text-accent-foreground'
                : 'border-border text-muted-foreground hover:bg-muted/50'
            }`
          : 'inline-flex min-h-10 items-center gap-2 text-sm text-foreground'}
      >
        <Checkbox
          id={id}
          name={field.name}
          ref={field.ref}
          checked={isChecked}
          onCheckedChange={(checked) => {
            field.onChange(
              checkedValue === undefined
                ? checked === true
                : checked === true
                  ? [...(Array.isArray(field.value) ? field.value : []), checkedValue].sort()
                  : (Array.isArray(field.value) ? field.value : []).filter(
                      (value) => value !== checkedValue,
                    ),
            )
          }}
          onBlur={field.onBlur}
          disabled={disabled}
          aria-invalid={Boolean(fieldState.error)}
          aria-describedby={fieldState.error ? errorId : undefined}
        />
        {label}
      </label>
      {fieldState.error && (
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {fieldState.error.message}
        </p>
      )}
    </div>
  )
}

export function HrTextareaField<T extends FieldValues, TTransformedValues = T>({
  control,
  name,
  label,
  placeholder,
  maxLength,
  rows = 4,
  disabled = false,
}: {
  control: Control<T, unknown, TTransformedValues>
  name: FieldPath<T>
  label: string
  placeholder?: string
  maxLength?: number
  rows?: number
  disabled?: boolean
}) {
  const { field, fieldState } = useController<
    T,
    FieldPath<T>,
    TTransformedValues
  >({ control, name })
  const id = name.replaceAll('.', '-')
  const errorId = `${id}-error`

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        name={field.name}
        ref={field.ref}
        value={field.value ?? ''}
        onChange={field.onChange}
        onBlur={field.onBlur}
        placeholder={placeholder}
        maxLength={maxLength}
        rows={rows}
        disabled={disabled}
        aria-invalid={Boolean(fieldState.error)}
        aria-describedby={fieldState.error ? errorId : undefined}
        className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50"
      />
      {fieldState.error && (
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {fieldState.error.message}
        </p>
      )}
    </div>
  )
}

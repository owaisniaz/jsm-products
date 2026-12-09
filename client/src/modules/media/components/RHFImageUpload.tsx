import { Camera, RotateCcw, Trash2, UserRound } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  useController,
  type Control,
  type FieldPathByValue,
  type FieldValues,
} from 'react-hook-form'
import { ALLOWED_IMAGE_MIME_TYPES, MAX_IMAGE_SIZE_BYTES } from '@/modules/media/types/media.types'
import type { ImageFieldValue } from '@/modules/media/types/media.types'
import { Button } from '@/shared/components/ui/button'
import { Label } from '@/shared/components/ui/label'

interface Props<T extends FieldValues> {
  control: Control<T>
  name: FieldPathByValue<T, ImageFieldValue | undefined>
  label: string
  disabled?: boolean
  aspectRatio?: 'square' | 'portrait' | 'landscape'
  maxSizeMb?: number
}

const ACCEPTED_IMAGE_TYPES = ALLOWED_IMAGE_MIME_TYPES.join(',')
const EMPTY_IMAGE: ImageFieldValue = { kind: 'empty' }

function getFileError(file: File, maxSizeMb: number): string | null {
  if (!ALLOWED_IMAGE_MIME_TYPES.some((mimeType) => mimeType === file.type)) {
    return 'Choose a JPEG, PNG, or WebP image.'
  }
  const maxSizeBytes = Math.min(MAX_IMAGE_SIZE_BYTES, maxSizeMb * 1024 * 1024)
  if (file.size < 1 || file.size > maxSizeBytes) {
    return `Image must be no larger than ${maxSizeMb} MB.`
  }
  return null
}

export function RHFImageUploader<T extends FieldValues>({
  control,
  name,
  label,
  disabled = false,
  aspectRatio = 'square',
  maxSizeMb = 5,
}: Props<T>) {
  const { field, fieldState } = useController({ control, name })
  const inputRef = useRef<HTMLInputElement>(null)
  const previewUrlsRef = useRef(new Set<string>())
  const previousRemoteRef = useRef<Extract<ImageFieldValue, { kind: 'remote' }> | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const value: ImageFieldValue = field.value ?? EMPTY_IMAGE
  const maxAllowedSizeMb = Math.min(maxSizeMb, MAX_IMAGE_SIZE_BYTES / (1024 * 1024))
  useEffect(() => {
    if (value.kind === 'remote') previousRemoteRef.current = value
    if (value.kind === 'removed') {
      previousRemoteRef.current = {
        kind: 'remote',
        assetId: value.previousAssetId,
        url: value.previousUrl,
      }
    }
  }, [value])
  useEffect(
    () => () => {
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      previewUrlsRef.current.clear()
    },
    [],
  )
  const previewUrl =
    value.kind === 'remote'
      ? value.url
      : value.kind === 'staged'
        ? value.previewUrl
        : value.kind === 'removed'
          ? value.previousUrl
          : null

  function revokePreview(url: string): void {
    if (!previewUrlsRef.current.delete(url)) return
    URL.revokeObjectURL(url)
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    setFileError(null)
    if (!file) return

    const error = getFileError(file, maxAllowedSizeMb)
    if (error) {
      setFileError(error)
      return
    }

    const current = value
    let previousAssetId: string | null = null
    if (current.kind === 'remote') {
      previousRemoteRef.current = current
      previousAssetId = current.assetId
    } else if (current.kind === 'staged') {
      previousAssetId = current.previousAssetId ?? null
    } else if (current.kind === 'removed') {
      previousRemoteRef.current = {
        kind: 'remote',
        assetId: current.previousAssetId,
        url: current.previousUrl,
      }
      previousAssetId = current.previousAssetId
    }

    if (current.kind === 'staged') revokePreview(current.previewUrl)
    const nextPreviewUrl = URL.createObjectURL(file)
    previewUrlsRef.current.add(nextPreviewUrl)
    field.onChange({
      kind: 'staged',
      file,
      previewUrl: nextPreviewUrl,
      ...(previousAssetId ? { previousAssetId } : {}),
    } satisfies ImageFieldValue)
  }

  function removeImage(): void {
    setFileError(null)
    if (value.kind === 'remote') {
      previousRemoteRef.current = value
      field.onChange({
        kind: 'removed',
        previousAssetId: value.assetId,
        previousUrl: value.url,
      } satisfies ImageFieldValue)
      return
    }

    if (value.kind === 'staged') {
      revokePreview(value.previewUrl)
      const previousRemote = previousRemoteRef.current
      if (value.previousAssetId && previousRemote?.assetId === value.previousAssetId) {
        field.onChange(previousRemote)
      } else {
        field.onChange({ kind: 'empty' } satisfies ImageFieldValue)
      }
      return
    }

    if (value.kind === 'removed') field.onChange(previousRemoteRef.current ?? value)
  }

  const isRemoved = value.kind === 'removed'
  const previewShape =
    aspectRatio === 'square'
      ? 'aspect-square rounded-full'
      : aspectRatio === 'portrait'
        ? 'aspect-[3/4] rounded-md'
        : 'aspect-video rounded-md'

  const errorId = `${name}-image-error`
  const hasError = Boolean(fieldState.error || fileError)

  return (
    <div className="space-y-3">
      <Label>{label}</Label>
      <input
        ref={(element) => {
          inputRef.current = element
          field.ref(element)
        }}
        id={`${name}-image`}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES}
        className="sr-only"
        disabled={disabled}
        onBlur={field.onBlur}
        onChange={handleFileChange}
        aria-label={`Choose ${label.toLowerCase()} image`}
        aria-invalid={hasError}
        aria-describedby={hasError ? errorId : undefined}
      />

      <div className="flex min-w-0 items-center gap-5 sm:gap-6">
        <div className="relative h-32 w-32 shrink-0 sm:h-36 sm:w-36">
          <div
            className={`relative flex h-full w-full items-center justify-center overflow-hidden border border-border bg-muted/40 shadow-sm ${previewShape}`}
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={`${label} preview`}
                className={`h-full w-full object-cover ${isRemoved ? 'opacity-40 grayscale' : ''}`}
              />
            ) : (
              <UserRound
                aria-hidden="true"
                className="h-14 w-14 text-muted-foreground"
                strokeWidth={1.25}
              />
            )}
            {isRemoved && (
              <span className="absolute rounded-full border border-border bg-background/95 px-2.5 py-1 text-xs font-medium text-destructive">
                Removed
              </span>
            )}
          </div>
          <Button
            type="button"
            variant="secondary"
            className="absolute bottom-1 right-1 z-10 h-10 w-10 !rounded-full border-neutral-200 bg-white !p-0 text-neutral-700 shadow-md hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            disabled={disabled}
            aria-label="Change profile picture"
            aria-controls={`${name}-image`}
            aria-describedby={hasError ? errorId : undefined}
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              inputRef.current?.click()
            }}
          >
            <Camera aria-hidden="true" className="!h-5 !w-5" />
          </Button>
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="break-words text-sm font-medium text-foreground">
              {value.kind === 'staged'
                ? value.file.name
                : value.kind === 'remote'
                  ? 'Current profile picture'
                  : value.kind === 'removed'
                    ? 'This picture will be removed when saved'
                    : 'Add a profile picture'}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              JPEG, PNG, or WebP. Maximum file size {maxAllowedSizeMb} MB.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {value.kind === 'remote' || value.kind === 'staged' ? (
              <Button
                type="button"
                variant="danger"
                className="h-9 px-3 text-xs"
                disabled={disabled}
                onClick={removeImage}
                aria-label={`Remove ${label.toLowerCase()}`}
              >
                <Trash2 aria-hidden="true" className="mr-2 h-4 w-4" />
                Remove
              </Button>
            ) : null}
            {isRemoved && (
              <Button
                type="button"
                variant="secondary"
                className="h-9 px-3 text-xs"
                disabled={disabled}
                onClick={removeImage}
              >
                <RotateCcw aria-hidden="true" className="mr-2 h-4 w-4" />
                Undo remove
              </Button>
            )}
          </div>
        </div>
      </div>

      {(fileError || fieldState.error) && (
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {fileError ?? fieldState.error?.message}
        </p>
      )}
    </div>
  )
}

export { RHFImageUploader as RHFImageUpload }

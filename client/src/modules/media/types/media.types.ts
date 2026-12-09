export const MEDIA_IMAGE_PURPOSES = [
  'USER_AVATAR',
  'EMPLOYEE_PICTURE',
  'COMPANY_LOGO',
] as const

export type MediaImagePurpose = (typeof MEDIA_IMAGE_PURPOSES)[number]

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024

export type ImageFieldValue =
  | { kind: 'empty' }
  | { kind: 'remote'; assetId: string; url: string }
  | { kind: 'staged'; file: File; previewUrl: string; previousAssetId?: string | null }
  | { kind: 'removed'; previousAssetId: string; previousUrl: string }

export interface PreparedImageFieldValue {
  assetId: string | null
  previousAssetId: string | null
}

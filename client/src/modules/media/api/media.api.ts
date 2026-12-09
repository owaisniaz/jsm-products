import axios from 'axios'
import { apiClient } from '@/shared/api/axios-instance'
import { AppApiError } from '@/shared/api/api-error'
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  type ImageFieldValue,
  type MediaImagePurpose,
  type PreparedImageFieldValue,
} from '@/modules/media/types/media.types'

export interface PresignedUploadResponse {
  assetId: string
  uploadUrl: string
  storageKey: string
  expiresInSeconds: number
}

export interface SignupPresignedUploadRequest {
  mimeType: (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
  sizeBytes: number
}

const MAX_SIGNUP_AVATAR_SIZE_BYTES = 2 * 1024 * 1024

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function unwrapResponsePayload(value: unknown): unknown {
  if (
    isRecord(value) &&
    'data' in value &&
    ('success' in value || 'statusCode' in value)
  ) {
    return value.data
  }
  return value
}

function parsePresignedUploadResponse(value: unknown): PresignedUploadResponse {
  const payload = unwrapResponsePayload(value)
  if (
    !isRecord(payload) ||
    typeof payload.assetId !== 'string' ||
    !payload.assetId ||
    typeof payload.uploadUrl !== 'string' ||
    !payload.uploadUrl ||
    typeof payload.storageKey !== 'string' ||
    !payload.storageKey ||
    typeof payload.expiresInSeconds !== 'number' ||
    !Number.isFinite(payload.expiresInSeconds) ||
    payload.expiresInSeconds <= 0
  ) {
    throw new AppApiError({
      message: 'The server returned an invalid presigned upload response.',
      statusCode: 502,
    })
  }

  return {
    assetId: payload.assetId,
    uploadUrl: payload.uploadUrl,
    storageKey: payload.storageKey,
    expiresInSeconds: payload.expiresInSeconds,
  }
}

async function requestPresignedUpload(
  path: string,
  request: SignupPresignedUploadRequest | {
    mimeType: string
    sizeBytes: number
    purpose: MediaImagePurpose
  },
): Promise<PresignedUploadResponse> {
  const response = await apiClient.post<unknown, typeof request>(path, request)
  return parsePresignedUploadResponse(response)
}

function isAllowedImageMimeType(
  mimeType: string,
): mimeType is SignupPresignedUploadRequest['mimeType'] {
  return ALLOWED_IMAGE_MIME_TYPES.some((allowedMimeType) => allowedMimeType === mimeType)
}

function assertUploadableImage(file: File): void {
  if (!ALLOWED_IMAGE_MIME_TYPES.some((mimeType) => mimeType === file.type)) {
    throw new AppApiError({
      message: 'Choose a JPEG, PNG, or WebP image.',
      statusCode: 400,
    })
  }
  if (file.size < 1 || file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new AppApiError({
      message: 'Image must be no larger than 5 MB.',
      statusCode: 400,
    })
  }
}

async function uploadImage(file: File, purpose: MediaImagePurpose): Promise<string> {
  assertUploadableImage(file)

  const { assetId, uploadUrl } = await requestPresignedUpload('/media/presign', {
    mimeType: file.type,
    sizeBytes: file.size,
    purpose,
  })

  await uploadBinaryToS3(uploadUrl, file)

  return assetId
}

export const mediaApi = {
  uploadImage,
  deleteImage: async (assetId: string): Promise<void> => {
    await apiClient.delete(`/media/${encodeURIComponent(assetId)}`)
  },
}

export async function requestSignupPresignedUpload(
  request: SignupPresignedUploadRequest,
): Promise<PresignedUploadResponse> {
  return requestPresignedUpload('/media/presign-signup', request)
}

export async function uploadBinaryToS3(
  uploadUrl: unknown,
  file: File,
): Promise<void> {
  if (!uploadUrl || typeof uploadUrl !== 'string') {
    throw new Error('Missing presigned upload URL from server')
  }

  let parsedUrl: URL
  try {
    parsedUrl = new URL(uploadUrl)
  } catch {
    throw new Error('Invalid presigned upload URL from server')
  }
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error('Invalid presigned upload URL from server')
  }

  try {
    await axios.put(uploadUrl, file, {
      headers: { 'Content-Type': file.type },
      withCredentials: false,
    })
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      throw new AppApiError({
        message: 'The image could not be uploaded. Please try again.',
        statusCode: error.response?.status ?? 0,
      })
    }
    throw error
  }
}

export async function commitSignupAvatar(
  value: ImageFieldValue,
): Promise<string | undefined> {
  if (value.kind === 'empty' || value.kind === 'removed') return undefined
  if (value.kind === 'remote') {
    throw new AppApiError({
      message: 'Choose a new image file for your signup photo.',
      statusCode: 400,
    })
  }

  if (!isAllowedImageMimeType(value.file.type)) {
    throw new AppApiError({
      message: 'Choose a JPEG, PNG, or WebP image.',
      statusCode: 400,
    })
  }
  if (value.file.size < 1 || value.file.size > MAX_SIGNUP_AVATAR_SIZE_BYTES) {
    throw new AppApiError({
      message: 'Profile photo must be no larger than 2 MB.',
      statusCode: 400,
    })
  }

  const { assetId, uploadUrl } = await requestSignupPresignedUpload({
    mimeType: value.file.type,
    sizeBytes: value.file.size,
  })

  await uploadBinaryToS3(uploadUrl, value.file)

  return assetId
}

export async function prepareImageFieldValue(
  value: ImageFieldValue,
  purpose: MediaImagePurpose,
): Promise<PreparedImageFieldValue> {
  switch (value.kind) {
    case 'empty':
      return { assetId: null, previousAssetId: null }
    case 'remote':
      return { assetId: value.assetId, previousAssetId: null }
    case 'staged':
      return {
        assetId: await mediaApi.uploadImage(value.file, purpose),
        previousAssetId: value.previousAssetId ?? null,
      }
    case 'removed':
      return { assetId: null, previousAssetId: value.previousAssetId }
  }
}

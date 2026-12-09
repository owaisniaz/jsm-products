import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { readFile, rmdir } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { LocalStorageProvider } from './local-storage.provider.js';

describe('LocalStorageProvider', () => {
  const config = {
    get: vi.fn((key: string) => {
      if (key === 'APP_URL') return 'http://localhost:3000/';
      if (key === 'PORT') return 3000;
      return undefined;
    }),
    getOrThrow: vi.fn(() => 'test-signing-secret-that-is-long-enough'),
  };
  let provider: LocalStorageProvider;

  beforeEach(() => {
    vi.clearAllMocks();
    provider = new LocalStorageProvider(config as unknown as ConfigService);
  });

  it('creates a five-minute signed local upload URL bound to the key and content', async () => {
    const result = await provider.createPresignedUploadUrl({
      storageKey: 'public-staging/avatars/avatar-1.webp',
      mimeType: 'image/webp',
      sizeBytes: 1200,
    });
    const uploadUrl = new URL(result.uploadUrl);
    const key = uploadUrl.searchParams.get('key');
    const token = uploadUrl.searchParams.get('token');

    expect(uploadUrl.origin).toBe('http://localhost:3000');
    expect(uploadUrl.pathname).toBe('/api/v1/media/local-upload');
    expect(result.expiresInSeconds).toBe(300);
    expect(key).toBe('public-staging/avatars/avatar-1.webp');
    expect(token).not.toBeNull();
    expect(provider.verifyUploadToken(key!, token!)).toMatchObject({
      storageKey: key,
      mimeType: 'image/webp',
      sizeBytes: 1200,
    });
    expect(
      provider.verifyUploadToken(
        'public-staging/avatars/another.webp',
        token!,
      ),
    ).toBeNull();
  });

  it('rejects unsafe storage keys before generating upload URLs', async () => {
    await expect(
      provider.createPresignedUploadUrl({
        storageKey: '../outside.webp',
        mimeType: 'image/webp',
        sizeBytes: 1200,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('uses the localhost origin when APP_URL is empty', async () => {
    const fallbackProvider = new LocalStorageProvider({
      get: (key: string) => (key === 'PORT' ? 3000 : ''),
      getOrThrow: () => 'test-signing-secret-that-is-long-enough',
    } as unknown as ConfigService);
    const result = await fallbackProvider.createPresignedUploadUrl({
      storageKey: 'public-staging/avatars/avatar-2.webp',
      mimeType: 'image/webp',
      sizeBytes: 1200,
    });
    const url = new URL(result.uploadUrl);
    const fallbackOrigin = process.env.APP_URL || 'http://localhost:3000';

    expect(url.origin).toBe(new URL(fallbackOrigin).origin);
    expect(url.pathname).toBe('/api/v1/media/local-upload');
  });

  it('reports absent files and makes deletion idempotent', async () => {
    const key = `test-missing/${Date.now()}-${Math.random()}.webp`;

    await expect(provider.verifyObjectExists(key)).resolves.toBe(false);
    await expect(provider.deleteObject(key)).resolves.toBeUndefined();
  });

  it('writes and verifies a size-matched upload, then deletes it', async () => {
    const directoryName = `test-${randomUUID()}`;
    const key = `${directoryName}/photo.bin`;
    const content = Buffer.from('local upload contents');
    const result = await provider.createPresignedUploadUrl({
      storageKey: key,
      mimeType: 'application/octet-stream',
      sizeBytes: content.byteLength,
    });
    const url = new URL(result.uploadUrl);
    const token = url.searchParams.get('token');
    if (!token) throw new Error('Expected the generated URL to contain a token');
    const grant = provider.verifyUploadToken(key, token);
    if (!grant) throw new Error('Expected the generated upload token to be valid');

    try {
      await provider.writeUpload(grant, Readable.from([content]));
      await expect(provider.verifyObjectExists(key)).resolves.toBe(true);
      await expect(
        readFile(join(process.cwd(), 'uploads', directoryName, 'photo.bin')),
      ).resolves.toEqual(content);
      await provider.deleteObject(key);
      await expect(provider.verifyObjectExists(key)).resolves.toBe(false);
    } finally {
      await rmdir(join(process.cwd(), 'uploads', directoryName));
    }
  });
});

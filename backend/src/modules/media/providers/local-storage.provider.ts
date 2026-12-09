import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { access, mkdir, rename, unlink } from 'node:fs/promises';
import { constants } from 'node:fs';
import { createWriteStream } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { Transform } from 'node:stream';
import type { TransformCallback } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { Readable } from 'node:stream';
import type {
  CreatePresignedUploadUrlParams,
  IStorageProvider,
  PresignedUploadResult,
} from '../interfaces/storage-provider.interface.js';

interface LocalUploadGrant {
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  expiresAt: number;
}

@Injectable()
export class LocalStorageProvider implements IStorageProvider {
  readonly providerName = 'local';
  private readonly uploadsDirectory = resolve(process.cwd(), 'uploads');
  private readonly appUrl: string;
  private readonly signingSecret: string;

  constructor(private readonly config: ConfigService) {
    const port = config.get<number>('PORT') || 3000;
    this.appUrl =
      config.get<string>('APP_URL') ||
      process.env.APP_URL ||
      `http://localhost:${port}`;
    this.signingSecret = config.getOrThrow<string>('JWT_ACCESS_SECRET');
  }

  async createPresignedUploadUrl(
    params: CreatePresignedUploadUrlParams,
  ): Promise<PresignedUploadResult> {
    this.getFilePath(params.storageKey);
    const expiresInSeconds = 300;
    const grant: LocalUploadGrant = {
      storageKey: params.storageKey,
      mimeType: params.mimeType,
      sizeBytes: params.sizeBytes,
      expiresAt: Math.floor(Date.now() / 1000) + expiresInSeconds,
    };
    const payload = Buffer.from(JSON.stringify(grant)).toString('base64url');
    const signature = this.sign(payload);
    const url = new URL('/api/v1/media/local-upload', this.appUrl);
    url.searchParams.set('key', params.storageKey);
    url.searchParams.set('token', `${payload}.${signature}`);

    return {
      uploadUrl: url.toString(),
      storageKey: params.storageKey,
      expiresInSeconds,
    };
  }

  async createPresignedReadUrl(storageKey: string): Promise<string> {
    return this.resolvePublicUrl(storageKey);
  }

  async verifyObjectExists(storageKey: string): Promise<boolean> {
    try {
      await access(this.getFilePath(storageKey), constants.F_OK);
      return true;
    } catch (error: unknown) {
      if (this.isErrorCode(error, 'ENOENT')) return false;
      throw error;
    }
  }

  async deleteObject(storageKey: string): Promise<void> {
    try {
      await unlink(this.getFilePath(storageKey));
    } catch (error: unknown) {
      if (this.isErrorCode(error, 'ENOENT')) return;
      throw error;
    }
  }

  resolvePublicUrl(storageKey: string): string {
    const encodedKey = storageKey.split('/').map(encodeURIComponent).join('/');
    return `${this.appUrl.replace(/\/+$/, '')}/uploads/${encodedKey}`;
  }

  verifyUploadToken(storageKey: string, token: string): LocalUploadGrant | null {
    const separatorIndex = token.lastIndexOf('.');
    if (separatorIndex < 1) return null;

    const payload = token.slice(0, separatorIndex);
    const signature = token.slice(separatorIndex + 1);
    if (!payload || !signature) return null;

    const expectedSignature = Buffer.from(this.sign(payload), 'base64url');
    let suppliedSignature: Buffer;
    try {
      suppliedSignature = Buffer.from(signature, 'base64url');
    } catch {
      return null;
    }
    if (
      suppliedSignature.length !== expectedSignature.length ||
      !timingSafeEqual(suppliedSignature, expectedSignature)
    ) {
      return null;
    }

    let grant: unknown;
    try {
      grant = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    } catch {
      return null;
    }
    if (
      !this.isUploadGrant(grant) ||
      grant.storageKey !== storageKey ||
      grant.expiresAt <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return grant;
  }

  async writeUpload(
    grant: LocalUploadGrant,
    source: Readable,
  ): Promise<void> {
    const filePath = this.getFilePath(grant.storageKey);
    await mkdir(dirname(filePath), { recursive: true });

    const temporaryPath = `${filePath}.${randomUUID()}.upload`;
    let receivedBytes = 0;
    const byteLimit = new Transform({
      transform(
        chunk: Buffer | string,
        encoding: BufferEncoding,
        callback: TransformCallback,
      ) {
        const chunkSize = Buffer.isBuffer(chunk)
          ? chunk.byteLength
          : Buffer.byteLength(chunk, encoding);
        receivedBytes += chunkSize;
        if (receivedBytes > grant.sizeBytes) {
          callback(new BadRequestException('Uploaded file exceeds the signed size'));
          return;
        }
        callback(null, chunk);
      },
    });

    try {
      await pipeline(
        source,
        byteLimit,
        createWriteStream(temporaryPath, { flags: 'wx' }),
      );
      if (receivedBytes !== grant.sizeBytes) {
        throw new BadRequestException('Uploaded file does not match the signed size');
      }
      await rename(temporaryPath, filePath);
    } catch (error: unknown) {
      try {
        await unlink(temporaryPath);
      } catch (cleanupError: unknown) {
        if (!this.isErrorCode(cleanupError, 'ENOENT')) {
          throw new AggregateError(
            [error, cleanupError],
            'Local upload failed and its temporary file could not be removed',
          );
        }
      }
      throw error;
    }
  }

  private getFilePath(storageKey: string): string {
    if (
      !storageKey ||
      storageKey.includes('\\') ||
      storageKey.startsWith('/') ||
      storageKey
        .split('/')
        .some(
          (part) =>
            !part ||
            part === '.' ||
            part === '..' ||
            !/^[a-zA-Z0-9._-]+$/.test(part),
        )
    ) {
      throw new BadRequestException('Invalid storage key');
    }
    const filePath = resolve(this.uploadsDirectory, ...storageKey.split('/'));
    const relativePath = relative(this.uploadsDirectory, filePath);
    if (
      !relativePath ||
      relativePath === '..' ||
      relativePath.startsWith(`..${sep}`) ||
      isAbsolute(relativePath)
    ) {
      throw new BadRequestException('Invalid storage key');
    }
    return filePath;
  }

  private sign(payload: string): string {
    return createHmac('sha256', this.signingSecret)
      .update(payload)
      .digest('base64url');
  }

  private isUploadGrant(value: unknown): value is LocalUploadGrant {
    if (typeof value !== 'object' || value === null) return false;
    const candidate = value as Partial<LocalUploadGrant>;
    return (
      typeof candidate.storageKey === 'string' &&
      typeof candidate.mimeType === 'string' &&
      Number.isInteger(candidate.sizeBytes) &&
      typeof candidate.sizeBytes === 'number' &&
      candidate.sizeBytes > 0 &&
      Number.isInteger(candidate.expiresAt) &&
      typeof candidate.expiresAt === 'number'
    );
  }

  private isErrorCode(error: unknown, code: string): boolean {
    if (typeof error !== 'object' || error === null || !('code' in error)) {
      return false;
    }
    return error.code === code;
  }
}

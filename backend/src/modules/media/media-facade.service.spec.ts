import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import type { ClientSession } from 'mongoose';
import type { MediaAssetDocument } from './schemas/media-asset.schema.js';
import type { MediaAssetRepository } from './repositories/media-asset.repository.js';
import type { StorageProviderRegistry } from './providers/storage-provider.registry.js';
import type { IStorageProvider } from './interfaces/storage-provider.interface.js';
import { MediaFacadeService } from './media-facade.service.js';
import type { EventEmitter2 } from '@nestjs/event-emitter';

describe('MediaFacadeService', () => {
  const uploadedBy = new Types.ObjectId();
  const companyId = new Types.ObjectId();
  const assetId = new Types.ObjectId().toString();
  const makeAsset = (
    status: 'PENDING' | 'ACTIVE' | 'DELETED' = 'PENDING',
  ): MediaAssetDocument =>
    ({
      id: assetId,
      uploadedBy,
      companyId,
      provider: 'aws-s3',
      storageKey: `tenants/${companyId.toString()}/employee_picture/${assetId}.jpg`,
      mimeType: 'image/jpeg',
      sizeBytes: 1200,
      purpose: 'EMPLOYEE_PICTURE',
      status,
    }) as unknown as MediaAssetDocument;
  const makeSignupAsset = (
    status: 'PENDING' | 'ACTIVE' = 'PENDING',
    owner: Types.ObjectId | null = null,
  ): MediaAssetDocument =>
    ({
      id: assetId,
      uploadedBy: owner,
      companyId: null,
      provider: 'aws-s3',
      storageKey: `public-staging/avatars/${assetId}.jpg`,
      mimeType: 'image/jpeg',
      sizeBytes: 1200,
      purpose: 'SIGNUP_AVATAR',
      status,
    }) as unknown as MediaAssetDocument;
  const asset = makeAsset();
  const mediaAssetRepository = {
    createPending: vi.fn(),
    findById: vi.fn(),
    markActive: vi.fn(),
    claimSignupPending: vi.fn(),
    markDeleted: vi.fn(),
  };
  const activeProvider = {
    providerName: 'aws-s3',
    createPresignedUploadUrl: vi.fn(),
    verifyObjectExists: vi.fn(),
  };
  const storageProviderRegistry = {
    get: vi.fn(),
  };
  const eventEmitter = { emit: vi.fn() };
  let service: MediaFacadeService;

  beforeEach(() => {
    vi.clearAllMocks();
    mediaAssetRepository.createPending.mockResolvedValue(asset);
    mediaAssetRepository.findById.mockResolvedValue(asset);
    mediaAssetRepository.markActive.mockResolvedValue(makeAsset('ACTIVE'));
    mediaAssetRepository.claimSignupPending.mockResolvedValue(
      makeSignupAsset('ACTIVE', uploadedBy),
    );
    mediaAssetRepository.markDeleted.mockResolvedValue(makeAsset('DELETED'));
    activeProvider.createPresignedUploadUrl.mockImplementation(
      async ({ storageKey, expiresInSeconds }) => ({
        uploadUrl: 'https://storage.example/upload',
        storageKey,
        expiresInSeconds,
      }),
    );
    activeProvider.verifyObjectExists.mockResolvedValue(true);
    storageProviderRegistry.get.mockReturnValue(activeProvider);

    service = new MediaFacadeService(
      mediaAssetRepository as unknown as MediaAssetRepository,
      storageProviderRegistry as unknown as StorageProviderRegistry,
      activeProvider as unknown as IStorageProvider,
      eventEmitter as unknown as EventEmitter2,
    );
  });

  it('creates a tenant-scoped pending asset and a five-minute upload URL', async () => {
    const result = await service.createPresignedUpload(
      uploadedBy.toString(),
      companyId.toString(),
      {
        mimeType: 'image/jpeg',
        sizeBytes: 1200,
        purpose: 'EMPLOYEE_PICTURE',
      },
    );

    expect(result).toMatchObject({
      assetId,
      uploadUrl: 'https://storage.example/upload',
      expiresInSeconds: 300,
    });
    expect(result.storageKey).toMatch(
      new RegExp(
        `^tenants/${companyId.toString()}/employee_picture/[\\w-]+\\.jpg$`,
      ),
    );
    expect(mediaAssetRepository.createPending).toHaveBeenCalledWith(
      expect.objectContaining({
        companyId,
        uploadedBy,
        provider: 'aws-s3',
        storageKey: result.storageKey,
      }),
    );
    expect(activeProvider.createPresignedUploadUrl).toHaveBeenCalledWith(
      expect.objectContaining({
        storageKey: result.storageKey,
        sizeBytes: 1200,
        expiresInSeconds: 300,
      }),
    );
  });

  it('rejects unsupported MIME types before contacting storage', async () => {
    await expect(
      service.createPresignedUpload(uploadedBy.toString(), null, {
        mimeType: 'image/svg+xml',
        sizeBytes: 1200,
        purpose: 'USER_AVATAR',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(activeProvider.createPresignedUploadUrl).not.toHaveBeenCalled();
    expect(mediaAssetRepository.createPending).not.toHaveBeenCalled();
  });

  it('creates a pending signup avatar in the public staging prefix', async () => {
    const signupAsset = makeSignupAsset();
    mediaAssetRepository.createPending.mockResolvedValue(signupAsset);

    const result = await service.createSignupAvatarPresignedUpload({
      mimeType: 'image/png',
      sizeBytes: 1200,
    });

    expect(result).toMatchObject({
      assetId,
      uploadUrl: 'https://storage.example/upload',
      expiresInSeconds: 300,
    });
    expect(result.storageKey).toMatch(
      /^public-staging\/avatars\/[\w-]+\.png$/,
    );
    expect(mediaAssetRepository.createPending).toHaveBeenCalledWith(
      expect.objectContaining({
        companyId: null,
        uploadedBy: null,
        purpose: 'SIGNUP_AVATAR',
        storageKey: result.storageKey,
      }),
    );
  });

  it('claims a verified, unowned signup asset atomically', async () => {
    const signupAsset = makeSignupAsset();
    mediaAssetRepository.findById.mockResolvedValue(signupAsset);
    const claimedAsset = makeSignupAsset('ACTIVE', uploadedBy);
    mediaAssetRepository.claimSignupPending.mockResolvedValue(claimedAsset);
    const session = {} as ClientSession;

    await expect(
      service.claimAndCommitSignupAsset(assetId, uploadedBy, session),
    ).resolves.toBe(claimedAsset);

    expect(activeProvider.verifyObjectExists).toHaveBeenCalledWith(
      signupAsset.storageKey,
    );
    expect(mediaAssetRepository.claimSignupPending).toHaveBeenCalledWith(
      assetId,
      uploadedBy,
      session,
    );
  });

  it('refuses to claim an asset not owned by the public signup flow', async () => {
    mediaAssetRepository.findById.mockResolvedValue(asset);

    await expect(
      service.claimAndCommitSignupAsset(assetId, uploadedBy),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(activeProvider.verifyObjectExists).not.toHaveBeenCalled();
    expect(mediaAssetRepository.claimSignupPending).not.toHaveBeenCalled();
  });

  it('rejects committing an asset from another tenant', async () => {
    await expect(
      service.commitAsset(
        assetId,
        uploadedBy.toString(),
        undefined,
        new Types.ObjectId().toString(),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(activeProvider.verifyObjectExists).not.toHaveBeenCalled();
    expect(mediaAssetRepository.markActive).not.toHaveBeenCalled();
  });

  it('emits cloud deletion after marking an asset deleted', async () => {
    const activeAsset = makeAsset('ACTIVE');
    const deletedAsset = makeAsset('DELETED');
    mediaAssetRepository.findById.mockResolvedValue(activeAsset);
    mediaAssetRepository.markDeleted.mockResolvedValue(deletedAsset);

    await service.deleteAsset(assetId);

    expect(mediaAssetRepository.markDeleted).toHaveBeenCalledWith(assetId, undefined);
    expect(eventEmitter.emit).toHaveBeenCalledWith('media.asset_deleted', {
      provider: 'aws-s3',
      storageKey: activeAsset.storageKey,
    });
  });
});

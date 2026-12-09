import { Global, Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthSecurityModule } from '../../auth/auth-security.module.js';
import {
  STORAGE_PROVIDER_TOKEN,
  STORAGE_PROVIDERS_TOKEN,
} from './interfaces/storage-provider.interface.js';
import { MediaController } from './media.controller.js';
import { MediaFacadeService } from './media-facade.service.js';
import { MediaDeletedListener } from './listeners/media-deleted.listener.js';
import { MediaAssetRepository } from './repositories/media-asset.repository.js';
import {
  MediaAsset,
  MediaAssetSchema,
} from './schemas/media-asset.schema.js';
import { GcsStorageProvider } from './providers/gcs-storage.provider.js';
import { LocalStorageProvider } from './providers/local-storage.provider.js';
import { S3StorageProvider } from './providers/s3-storage.provider.js';
import { StorageProviderRegistry } from './providers/storage-provider.registry.js';
import type { IStorageProvider } from './interfaces/storage-provider.interface.js';
import { SignupUploadRateLimitGuard } from './guards/signup-upload-rate-limit.guard.js';

const logger = new Logger('MediaModule');

@Global()
@Module({
  imports: [
    ConfigModule,
    AuthSecurityModule,
    MongooseModule.forFeature([
      { name: MediaAsset.name, schema: MediaAssetSchema },
    ]),
  ],
  controllers: [MediaController],
  providers: [
    S3StorageProvider,
    GcsStorageProvider,
    LocalStorageProvider,
    {
      provide: STORAGE_PROVIDERS_TOKEN,
      inject: [S3StorageProvider, GcsStorageProvider, LocalStorageProvider],
      useFactory: (
        s3Provider: S3StorageProvider,
        gcsProvider: GcsStorageProvider,
        localProvider: LocalStorageProvider,
      ): readonly IStorageProvider[] => [
        s3Provider,
        gcsProvider,
        localProvider,
      ],
    },
    StorageProviderRegistry,
    {
      provide: STORAGE_PROVIDER_TOKEN,
      inject: [
        ConfigService,
        S3StorageProvider,
        GcsStorageProvider,
        LocalStorageProvider,
      ],
      useFactory: (
        config: ConfigService,
        s3Provider: S3StorageProvider,
        gcsProvider: GcsStorageProvider,
        localProvider: LocalStorageProvider,
      ): IStorageProvider => {
        const driver = config.get<string>('STORAGE_DRIVER');
        const bucket = config.get<string>('AWS_S3_BUCKET');
        if (driver === 'local') {
          logger.log('Using LocalStorageProvider (STORAGE_DRIVER=local)');
          return localProvider;
        }
        if (driver === 's3' || (bucket && driver !== 'local')) {
          return s3Provider;
        }
        if (config.get<string>('NODE_ENV') === 'production') {
          throw new Error(
            'Configure AWS_S3_BUCKET or set STORAGE_DRIVER=local before starting production',
          );
        }
        logger.warn('Using LocalStorageProvider (AWS_S3_BUCKET not set)');
        return localProvider;
      },
    },
    MediaAssetRepository,
    MediaFacadeService,
    MediaDeletedListener,
    SignupUploadRateLimitGuard,
  ],
  exports: [MediaFacadeService],
})
export class MediaModule {}

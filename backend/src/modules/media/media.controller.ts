import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  Req,
  ForbiddenException,
  NotFoundException,
  UseGuards,
} from '@nestjs/common';
import { Inject } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/access-token.guard.js';
import { AccessTokenGuard } from '../../auth/access-token.guard.js';
import type { Request } from 'express';
import {
  PresignMediaDto,
  SignupPresignMediaDto,
} from './dtos/media.dto.js';
import { SignupUploadRateLimitGuard } from './guards/signup-upload-rate-limit.guard.js';
import { MediaFacadeService } from './media-facade.service.js';
import { LocalStorageProvider } from './providers/local-storage.provider.js';
import { STORAGE_PROVIDER_TOKEN } from './interfaces/storage-provider.interface.js';
import type { IStorageProvider } from './interfaces/storage-provider.interface.js';

@Controller('media')
export class MediaController {
  constructor(
    private readonly mediaFacade: MediaFacadeService,
    private readonly localStorageProvider: LocalStorageProvider,
    @Inject(STORAGE_PROVIDER_TOKEN)
    private readonly activeStorageProvider: IStorageProvider,
  ) {}

  @Post('presign')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  presign(
    @Req() request: AuthenticatedRequest,
    @Body() body: PresignMediaDto,
  ) {
    return this.mediaFacade.createPresignedUpload(
      request.user.sub,
      request.user.activeCompanyId ?? null,
      body,
    );
  }

  @Post('presign-signup')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SignupUploadRateLimitGuard)
  presignSignup(@Body() body: SignupPresignMediaDto) {
    return this.mediaFacade.createSignupAvatarPresignedUpload(body);
  }

  @Put('local-upload')
  @HttpCode(HttpStatus.OK)
  async uploadLocal(
    @Req() request: Request,
    @Query('key') key: string | undefined,
    @Query('token') token: string | undefined,
  ) {
    if (this.activeStorageProvider.providerName !== 'local') {
      throw new NotFoundException();
    }
    if (!key || !token) {
      throw new ForbiddenException('A signed upload URL is required');
    }
    const grant = this.localStorageProvider.verifyUploadToken(key, token);
    if (!grant) {
      throw new ForbiddenException('The local upload URL is invalid or expired');
    }
    const contentType = request.headers['content-type']?.split(';', 1)[0]?.trim();
    if (contentType !== grant.mimeType) {
      throw new ForbiddenException('The upload content type does not match its signature');
    }
    const contentLength = request.headers['content-length'];
    if (contentLength !== undefined && Number(contentLength) !== grant.sizeBytes) {
      throw new ForbiddenException('The upload size does not match its signature');
    }
    await this.localStorageProvider.writeUpload(grant, request);
    return { status: 'UPLOADED' as const };
  }

  @Delete(':assetId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  async delete(
    @Req() request: AuthenticatedRequest,
    @Param('assetId') assetId: string,
  ) {
    await this.mediaFacade.deleteOwnedAsset(
      assetId,
      request.user.sub,
      request.user.activeCompanyId ?? null,
    );
    return { assetId, status: 'DELETED' as const };
  }
}

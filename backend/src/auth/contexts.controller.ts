import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import type { AuthenticatedRequest } from './access-token.guard.js';
import { AccessTokenGuard } from './access-token.guard.js';
import { SuperAdminGuard } from './super-admin.guard.js';
import { CookieService } from './cookie.service.js';
import { ContextSwitchDto } from './contexts.dto.js';
import { ContextsService } from './contexts.service.js';

@Controller('contexts')
@UseGuards(AccessTokenGuard, SuperAdminGuard)
export class ContextsController {
  constructor(
    private readonly contextsService: ContextsService,
    private readonly cookieService: CookieService,
  ) {}

  @Get()
  list(@Req() request: AuthenticatedRequest) {
    return this.contextsService.list(
      request.user.sub,
      request.user.activeCompanyId,
      request.user.activeGroupId,
    );
  }

  @Post('switch')
  async switch(
    @Req() request: AuthenticatedRequest,
    @Body() body: ContextSwitchDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (!request.user.sid) {
      throw new UnauthorizedException(
        'Refresh the session before switching organizations',
      );
    }
    const result = await this.contextsService.switch(
      request.user.sub,
      request.user.sid,
      body,
    );
    this.cookieService.setAccess(response, result.accessToken);
    return result.activeContext;
  }
}

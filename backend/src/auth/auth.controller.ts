import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  createAuthRefreshTraceId,
  getAuthRefreshTraceId,
  logAuthRefresh,
} from '../common/utils/auth-refresh-diagnostics.js';
import {
  AccessTokenGuard,
  type AuthenticatedRequest,
} from './access-token.guard.js';
import { AuthService } from './auth.service.js';
import { CookieService } from './cookie.service.js';
import type { SignupResponse } from './types.js';
import {
  AcceptInviteDto,
  ForgotPasswordDto,
  LoginDto,
  ResetPasswordDto,
  UpdatePasswordDto,
  UserDto,
  VerifyResetOtpDto,
} from './dtos/user.dto.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly cookieService: CookieService,
  ) {}

  @Post('signup')
  @HttpCode(HttpStatus.CREATED)
  async signup(
    @Body() body: UserDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ user: SignupResponse }> {
    const session = await this.authService.signup(
      body,
      this.getSessionMetadata(request),
    );
    this.cookieService.set(response, session.tokens);
    return { user: session.user };
  }

  @Post('signin')
  @HttpCode(HttpStatus.OK)
  async signin(
    @Body() body: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ user: SignupResponse }> {
    const session = await this.authService.signin(
      body,
      this.getSessionMetadata(request),
    );
    this.cookieService.set(response, session.tokens);
    return { user: session.user };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ user: SignupResponse }> {
    const traceId =
      getAuthRefreshTraceId(request) ?? createAuthRefreshTraceId();
    const startedAt = Date.now();
    logAuthRefresh(
      traceId,
      '02 - Controller entered; refresh cookie extraction started',
      startedAt,
    );
    const refreshToken = this.cookieService.getRefresh(request);
    logAuthRefresh(
      traceId,
      `03 - Refresh cookie extraction completed; token received: ${Boolean(refreshToken)}`,
      startedAt,
    );
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    logAuthRefresh(traceId, '04 - Auth service refresh started', startedAt);
    const session = await this.authService.refresh(refreshToken, traceId);
    logAuthRefresh(traceId, '25 - Auth service refresh completed', startedAt);
    logAuthRefresh(traceId, '26 - Cookie setting started', startedAt);
    this.cookieService.set(response, session.tokens);
    logAuthRefresh(traceId, '27 - Cookie setting completed', startedAt);
    logAuthRefresh(traceId, '28 - Response value returned from controller', startedAt);
    return { user: session.user };
  }

  @Get('me')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  async me(
    @Req() request: AuthenticatedRequest,
  ): Promise<{ user: SignupResponse }> {
    const user = await this.authService.getCurrentUser(
      request.user.sub,
      request.user.activeCompanyId,
      request.user.activeGroupId,
    );
    return { user };
  }

  @Post('onboarding/complete')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  completeCompanySetup(
    @Req() request: AuthenticatedRequest,
  ): Promise<{ hasCompletedCompanySetup: boolean }> {
    return this.authService.completeCompanySetup(request.user.sub);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const refreshToken = this.cookieService.getRefresh(request);
    try {
      if (refreshToken) {
        await this.authService.logout(refreshToken);
      }
    } finally {
      this.cookieService.clear(response);
    }
  }

  @Post('logout-all')
  @UseGuards(AccessTokenGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async logoutAll(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    try {
      await this.authService.logoutAll(request.user.sub);
    } finally {
      this.cookieService.clear(response);
    }
  }

  @Get('sessions')
  @UseGuards(AccessTokenGuard)
  sessions(@Req() request: AuthenticatedRequest) {
    return this.authService.sessions(
      request.user.sub,
      this.cookieService.getRefresh(request),
    );
  }

  @Delete('sessions/:jti')
  @UseGuards(AccessTokenGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  revokeSession(
    @Req() request: AuthenticatedRequest,
    @Param('jti', new ParseUUIDPipe()) jti: string,
  ): Promise<void> {
    return this.authService.revokeSession(request.user.sub, jti);
  }

  @Post('accept-invite')
  @HttpCode(HttpStatus.OK)
  async acceptInvite(
    @Body() body: AcceptInviteDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ user: SignupResponse }> {
    const session = await this.authService.acceptInvite(
      body.token,
      body.password,
      this.getSessionMetadata(request),
    );
    this.cookieService.set(response, session.tokens);
    return { user: session.user };
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  forgotPassword(@Body() body: ForgotPasswordDto) {
    return this.authService.forgotPassword(body);
  }

  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  verifyResetOtp(@Body() body: VerifyResetOtpDto) {
    return this.authService.verifyResetOtp(body);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  resetPasswordWithOtp(@Body() body: ResetPasswordDto) {
    return this.authService.resetPasswordWithOtp(body);
  }

  @Patch('update-password')
  @UseGuards(AccessTokenGuard)
  @HttpCode(HttpStatus.OK)
  async updatePassword(
    @Body() body: UpdatePasswordDto,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ user: SignupResponse }> {
    const session = await this.authService.updatePassword(
      request.user.sub,
      body,
      this.getSessionMetadata(request),
      request.user.activeCompanyId,
    );
    this.cookieService.set(response, session.tokens);
    return { user: session.user };
  }

  private getSessionMetadata(request: Request) {
    const userAgent = request.get('user-agent')?.slice(0, 512);
    return {
      ...(userAgent ? { userAgent } : {}),
      ...(request.ip ? { ip: request.ip } : {}),
    };
  }
}

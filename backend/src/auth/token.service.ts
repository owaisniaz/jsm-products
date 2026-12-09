import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { AppError } from '../common/errors/app-error.js';
import type { JwtPayload } from './auth.constants.js';
import { logAuthRefresh } from '../common/utils/auth-refresh-diagnostics.js';
import type { UserIdentityContext } from './types.js';

@Injectable()
export class TokenService {
  constructor(private readonly jwt: JwtService, private readonly config: ConfigService) { }

  async generatePair(
    user: { id: string; role?: string } & Partial<UserIdentityContext>,
    traceId?: string,
  ) {
    const jti = randomUUID();
    const refreshTtl = Number(this.config.getOrThrow<number>(
      'JWT_REFRESH_TTL_SECONDS',
    ));
    const accessTokenPromise = this.generateAccessToken(user, jti, traceId);
    if (traceId) logAuthRefresh(traceId, '14c - Refresh JWT signing started');
    const refreshTokenPromise = this.jwt
      .signAsync(
        {
          sub: user.id,
          type: 'refresh',
          jti,
          activeCompanyId: user.activeCompanyId ?? null,
          activeGroupId: user.activeGroupId ?? null,
          ...(user.accountType && { accountType: user.accountType }),
          ...(user.identityRole && { identityRole: user.identityRole }),
          ...(user.hasCompletedCompanySetup !== undefined && {
            hasCompletedCompanySetup: user.hasCompletedCompanySetup,
          }),
          ...(user.permissions && { permissions: user.permissions }),
        } satisfies JwtPayload,
        {
          secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
          expiresIn: refreshTtl,
        },
      )
      .then(
        (token) => {
          if (traceId) {
            logAuthRefresh(traceId, '14d - Refresh JWT signing completed');
          }
          return token;
        },
        (error: unknown) => {
          if (traceId) logAuthRefresh(traceId, 'Refresh JWT signing failed');
          throw error;
        },
      );
    const [accessToken, refreshToken] = await Promise.all([
      accessTokenPromise,
      refreshTokenPromise,
    ]);
    return {
      accessToken,
      refreshToken,
      refreshJti: jti,
      refreshExpiresAt: new Date(Date.now() + refreshTtl * 1000),
    };
  }

  generateAccessToken(
    user: { id: string; role?: string } & Partial<UserIdentityContext>,
    sessionId: string,
    traceId?: string,
  ): Promise<string> {
    const payload: JwtPayload = {
      sub: user.id,
      type: 'access',
      sid: sessionId,
      ...(user.role && { role: user.role }),
      activeCompanyId: user.activeCompanyId ?? null,
      activeGroupId: user.activeGroupId ?? null,
      ...(user.accountType && { accountType: user.accountType }),
      ...(user.identityRole && { identityRole: user.identityRole }),
      ...(user.hasCompletedCompanySetup !== undefined && {
        hasCompletedCompanySetup: user.hasCompletedCompanySetup,
      }),
      ...(user.permissions && { permissions: user.permissions }),
    };
    if (traceId) logAuthRefresh(traceId, '14a - Access JWT signing started');
    return this.jwt
      .signAsync(payload, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: this.config.getOrThrow<number>('JWT_ACCESS_TTL_SECONDS'),
      })
      .then(
        (token) => {
          if (traceId) {
            logAuthRefresh(traceId, '14b - Access JWT signing completed');
          }
          return token;
        },
        (error: unknown) => {
          if (traceId) logAuthRefresh(traceId, 'Access JWT signing failed');
          throw error;
        },
      );
  }

  verifyAccess(token: string) {
    return this.verify(token, 'JWT_ACCESS_SECRET', 'access');
  }

  verifyRefresh(token: string, traceId?: string) {
    return this.verify(token, 'JWT_REFRESH_SECRET', 'refresh', traceId);
  }

  hash(token: string): Promise<string> {
    return bcrypt.hash(token, 12);
  }

  compare(token: string, tokenHash: string): Promise<boolean> {
    return bcrypt.compare(token, tokenHash);
  }

  signInvite(payload: {
    userId: string;
    companyId: string;
    companyCode: string;
  }): Promise<string> {
    return this.jwt.signAsync(
      { ...payload, type: 'invite' },
      {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: 60 * 60 * 24 * 7,
      },
    );
  }

  async verifyInvite(token: string): Promise<{
    userId: string;
    companyId: string;
    companyCode: string;
  }> {
    const payload = await this.jwt.verifyAsync<{
      userId: string;
      companyId: string;
      companyCode: string;
      type: 'invite';
    }>(token, { secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET') });
    if (payload.type !== 'invite') throw new UnauthorizedException('Invalid invite token');
    return {
      userId: payload.userId,
      companyId: payload.companyId,
      companyCode: payload.companyCode,
    };
  }
private async verify(
  token: string,
  secretKey: string,
  expected: JwtPayload['type'],
  traceId?: string,
) {
  // JWT errors are translated to TOKEN_EXPIRED / TOKEN_INVALID by the global filter
  if (traceId) logAuthRefresh(traceId, '07 - JWT library verification started');
  const payload = await this.jwt.verifyAsync<JwtPayload>(token, {
    secret: this.config.getOrThrow<string>(secretKey),
  });
  if (traceId) {
    logAuthRefresh(traceId, '08 - JWT library verification completed');
  }

  if (payload.type !== expected) {
    throw new AppError('TOKEN_WRONG_TYPE');
  }

  return payload;
}
}
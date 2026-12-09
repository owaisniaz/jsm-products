import type { IdentityRole } from './types.js';

export const ACCESS_COOKIE = 'access_token';
export const REFRESH_COOKIE = 'refresh_token';

export type TokenType = 'access' | 'refresh' | 'invite';
export interface JwtPayload {
  sub: string;
  type: TokenType;
  role?: string;
  sid?: string;
  activeCompanyId?: string | null;
  activeGroupId?: string | null;
  accountType?: 'OWNER' | 'STAFF';
  identityRole?: IdentityRole;
  hasCompletedCompanySetup?: boolean;
  permissions?: string[];
  jti?: string; // refresh tokens only
}
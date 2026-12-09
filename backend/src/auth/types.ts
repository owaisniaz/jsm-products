export type IdentityRole = 'SUPER_ADMIN' | 'ADMIN' | 'EMPLOYEE';

export type ActiveOrganizationContext =
  | {
      type: 'group';
      groupId: string;
      companyId: null;
      name: string;
    }
  | {
      type: 'company';
      groupId: string | null;
      companyId: string;
      name: string;
    };

export interface UserIdentityContext {
  identityRole: IdentityRole;
  activeCompanyId: string | null;
  activeGroupId: string | null;
  activeContext: ActiveOrganizationContext | null;
  hasCompletedCompanySetup: boolean;
  permissions: string[];
  accountType: 'OWNER' | 'STAFF';
}

export interface NavigationItem {
  id: string;
  label: string;
  path?: string;
  icon?: string;
  children: NavigationItem[];
}

export interface SignupResponse {
  id: string;
  username?: string;
  email: string;
  avatarUrl: string | null;
  identityRole: IdentityRole;
  activeCompanyId: string | null;
  activeGroupId: string | null;
  activeContext: ActiveOrganizationContext | null;
  hasCompletedCompanySetup: boolean;
  permissions: string[];
  navigation: NavigationItem[];
}

export interface AuthSession {
  user: SignupResponse;
  tokens: {
    accessToken: string;
    refreshToken: string;
    refreshJti: string;
    refreshExpiresAt: Date;
  };
}

export interface SessionMetadata {
  userAgent?: string;
  ip?: string;
}

export interface ActiveSession {
  jti: string;
  userAgent: string | null;
  ip: string | null;
  lastUsedAt: Date;
  expiresAt: Date;
  isCurrent: boolean;
}
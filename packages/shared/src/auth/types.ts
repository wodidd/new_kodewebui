// User roles and permissions
export enum UserRole {
  USER = 'user',
  ADMIN = 'admin',
  TOOL_EXECUTOR = 'tool-executor',
  UNVERIFIED = 'unverified'
}

// Permissions map
export const RolePermissions: Record<UserRole, string[]> = {
  [UserRole.UNVERIFIED]: [],
  [UserRole.USER]: ['read', 'chat:create', 'tool:execute:basic'],
  [UserRole.ADMIN]: ['read', 'chat:create', 'tool:execute', 'tool:manage', 'user:manage'],
  [UserRole.TOOL_EXECUTOR]: ['read', 'chat:create', 'tool:execute', 'tool:manage']
};

// User interface
export interface User {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  permissions: string[];
  isVerified: boolean;
  lastActivity: string;
  createdAt: string;
  updatedAt: string;
}

// Auth tokens
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: 'Bearer';
}

// JWT payload
export interface JWTPayload {
  userId: string;
  username: string;
  email: string;
  role: UserRole;
  permissions: string[];
  iat: number;
  exp: number;
}

// OAuth provider types
export enum OAuthProvider {
  GITHUB = 'github'
}

// OAuth state
export interface OAuthState {
  provider: OAuthProvider;
  callbackUrl: string;
  sessionId?: string;
}

// Auth responses
export interface AuthResponse {
  success: boolean;
  user?: User;
  tokens?: AuthTokens;
  message?: string;
  error?: string;
}

// Permission check functions
export type PermissionCheck = (user: User, requiredPermissions: string[]) => boolean;

export interface ZeroTrustDecision {
  allow: boolean;
  reason?: string;
  additionalChecks?: string[];
}
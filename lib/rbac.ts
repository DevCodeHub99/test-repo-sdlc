import { RBACManager } from '@custom-auth/core';

export const USER_API_KEY_SCOPES = ['read:profile', 'read:sessions'] as const;
export const ADMIN_API_KEY_SCOPES = [
  'read:profile',
  'read:sessions',
  'read:audit:all',
  'admin:access',
] as const;

export const rbac = new RBACManager({
  roles: {
    user: {
      permissions: ['read:profile', 'read:sessions', 'manage:api-keys', 'read:audit:own'],
    },
    admin: {
      inherits: ['user'],
      permissions: ['read:audit:all', 'manage:users', 'admin:access'],
    },
  },
});

export function getAllowedScopesForRole(role: string): string[] {
  return role === 'admin' ? [...ADMIN_API_KEY_SCOPES] : [...USER_API_KEY_SCOPES];
}

export function authorizeApiKeyScopes(role: string, requestedScopes: string[]): string[] {
  const permitted = new Set(getAllowedScopesForRole(role));
  if (requestedScopes.length === 0) {
    return ['read:profile'];
  }
  return requestedScopes.filter((scope) => permitted.has(scope));
}

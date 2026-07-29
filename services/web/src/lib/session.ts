/**
 * Client session for Nexus web (no RN — only transport state).
 * sessionStorage: tab-scoped; clears on close.
 */

const TOKEN_KEY = 'nexus.access_token';
const TENANT_KEY = 'nexus.tenant_id';

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setAccessToken(token: string): void {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearAccessToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}

export function getTenantId(): string | null {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem(TENANT_KEY);
}

export function setTenantId(tenantId: string): void {
  sessionStorage.setItem(TENANT_KEY, tenantId.trim());
}

export function clearSession(): void {
  clearAccessToken();
  sessionStorage.removeItem(TENANT_KEY);
}

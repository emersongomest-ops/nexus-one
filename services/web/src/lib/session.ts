/**
 * Client session for Nexus web (no RN — only transport state).
 * sessionStorage: tab-scoped; clears on close.
 */

import type { TenantSummary } from "@/lib/api";

const TOKEN_KEY = "nexus.access_token";
const TENANT_KEY = "nexus.tenant_id";
const TENANTS_KEY = "nexus.tenants";

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setAccessToken(token: string): void {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearAccessToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}

export function getTenantId(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(TENANT_KEY);
}

export function setTenantId(tenantId: string): void {
  sessionStorage.setItem(TENANT_KEY, tenantId.trim());
}

export function getTenants(): TenantSummary[] {
  if (typeof window === "undefined") return [];
  const raw = sessionStorage.getItem(TENANTS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (row): row is TenantSummary =>
        typeof row === "object" &&
        row !== null &&
        typeof (row as TenantSummary).id === "string" &&
        typeof (row as TenantSummary).name === "string" &&
        typeof (row as TenantSummary).slug === "string" &&
        typeof (row as TenantSummary).role === "string",
    );
  } catch {
    return [];
  }
}

export function setTenants(tenants: TenantSummary[]): void {
  sessionStorage.setItem(TENANTS_KEY, JSON.stringify(tenants));
}

export function clearSession(): void {
  clearAccessToken();
  sessionStorage.removeItem(TENANT_KEY);
  sessionStorage.removeItem(TENANTS_KEY);
}

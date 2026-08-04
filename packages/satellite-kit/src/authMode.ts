/**
 * Security review (2nd pass) — P0: AI Gateway, Customer Experience and Workflow Engine each
 * computed `authMode: env.NEXUS_AUTH_MODE === 'introspect' ? 'introspect' : 'dev'` locally.
 * That is a fail-OPEN default: a missing env var, a typo, or an unexpected value silently
 * drops the service into `dev` mode, where satellite-kit's `resolveDev` trusts whatever
 * X-User-Id/X-Tenant-Id/X-Tenant-Role headers the caller sends — i.e. free impersonation.
 *
 * This resolver is fail-CLOSED instead:
 *   - unset / 'introspect' -> 'introspect' (the only safe default)
 *   - 'dev' -> allowed ONLY when APP_ENV (or NODE_ENV) is 'local' or 'test'/'testing';
 *     otherwise throws so the service refuses to boot rather than run with weakened auth.
 *   - anything else -> throws (typos are caught at startup, not silently downgraded).
 *
 * The NODE_ENV fallback covers the vitest/jest convention of NODE_ENV=test being set on the
 * real process even when a test passes a partial env object into loadConfig() that doesn't
 * itself include APP_ENV/NODE_ENV.
 */
export function resolveAuthMode(
  env: NodeJS.ProcessEnv,
  serviceName: string,
): 'dev' | 'introspect' {
  const raw = (env.NEXUS_AUTH_MODE ?? '').trim().toLowerCase();

  if (raw === '' || raw === 'introspect') {
    return 'introspect';
  }

  if (raw === 'dev') {
    const appEnv = (
      env.APP_ENV ??
      env.NODE_ENV ??
      process.env.NODE_ENV ??
      ''
    )
      .trim()
      .toLowerCase();
    if (appEnv === 'local' || appEnv === 'test' || appEnv === 'testing') {
      return 'dev';
    }
    throw new Error(
      `[${serviceName}] NEXUS_AUTH_MODE=dev is only allowed when APP_ENV/NODE_ENV is local|test|testing ` +
        `(got "${appEnv || '(unset)'}"). Refusing to start with header-trust auth outside local/test — ` +
        'this would let any caller impersonate any user via X-User-Id/X-Tenant-Id/X-Tenant-Role.',
    );
  }

  throw new Error(
    `[${serviceName}] Invalid NEXUS_AUTH_MODE="${raw}". Expected "introspect" (default, safe) or ` +
      '"dev" (local/testing only) — refusing to silently fall back to a weaker mode.',
  );
}

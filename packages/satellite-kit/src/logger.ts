import pino, { type Logger } from 'pino';

/**
 * Contrato de log Node (RNF-NX-005 / OBSERVABILITY_GUIDE):
 * - base.service + base.runtime sempre
 * - request hook (createApp): correlation_id, tenant_id, user_id, route, status, duration_ms
 * - sem PII/token (redact)
 */
export function createLogger(service: string, level: string): Logger {
  return pino({
    level,
    base: { service, runtime: 'node' },
    redact: {
      paths: [
        'req.headers.authorization',
        'password',
        'token',
        'access_token',
        'refresh_token',
        'api_key',
        'authorization',
        'email',
        'body.password',
        'body.token',
      ],
      remove: true,
    },
  });
}

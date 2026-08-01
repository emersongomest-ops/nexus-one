import pino, { type Logger } from 'pino';

/** Mesmo contrato de `@nexus-one/satellite-kit` createLogger (service + runtime). */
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

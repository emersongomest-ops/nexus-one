import { describe, expect, it } from 'vitest';
import {
  AuthTokenResponseSchema,
  EnqueueNotificationResponseSchema,
  MeResponseSchema,
} from '../src/index.js';

describe('contracts schemas', () => {
  it('accepts AuthToken shape', () => {
    const parsed = AuthTokenResponseSchema.parse({
      token: 'a'.repeat(40),
      token_type: 'Bearer',
      default_tenant_id: 'ten-1',
    });
    expect(parsed.default_tenant_id).toBe('ten-1');
  });

  it('rejects short token', () => {
    expect(() =>
      AuthTokenResponseSchema.parse({
        token: 'short',
        token_type: 'Bearer',
        default_tenant_id: 't',
      }),
    ).toThrow();
  });

  it('accepts Me shape', () => {
    expect(
      MeResponseSchema.parse({ user_id: 1, tenant_id: 't1', role: 'owner' }).user_id,
    ).toBe(1);
  });

  it('accepts Enqueue shape', () => {
    expect(
      EnqueueNotificationResponseSchema.parse({
        accepted: true,
        id: 'uuid',
        channel: 'email',
        status: 'pending',
      }).channel,
    ).toBe('email');
  });
});

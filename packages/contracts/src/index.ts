/**
 * Contratos leves (sem Pact) — AuthToken / Me / Enqueue.
 * Zod mirrors docs/api/schemas/*.json
 */
import { z } from 'zod';

export const AuthTokenResponseSchema = z
  .object({
    token: z.string().min(20),
    token_type: z.literal('Bearer').or(z.string().min(1)),
    default_tenant_id: z.string().min(1),
    tenants: z
      .array(
        z.object({
          id: z.string(),
          name: z.string().optional(),
          role: z.string().optional(),
        }),
      )
      .optional(),
  })
  .passthrough();

export const MeResponseSchema = z
  .object({
    user_id: z.number().int().positive(),
    tenant_id: z.string().min(1),
    role: z.string().optional(),
    email: z.string().optional(),
  })
  .passthrough();

export const EnqueueNotificationResponseSchema = z
  .object({
    accepted: z.literal(true),
    id: z.string().min(1),
    channel: z.enum(['email', 'sms', 'push']),
    status: z.enum(['pending', 'published', 'failed']),
    template: z.string().optional(),
    idempotency_key: z.string().nullable().optional(),
  })
  .passthrough();

export type AuthTokenResponse = z.infer<typeof AuthTokenResponseSchema>;
export type MeResponse = z.infer<typeof MeResponseSchema>;
export type EnqueueNotificationResponse = z.infer<
  typeof EnqueueNotificationResponseSchema
>;

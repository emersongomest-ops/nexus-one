import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

declare global {
  interface Window {
    Pusher: typeof Pusher;
    Echo?: Echo<'reverb'>;
  }
}

export type EchoClientOptions = {
  /** Sanctum plain-text token (Bearer). Never hardcode. */
  accessToken: string;
  tenantId?: string | null;
};

/**
 * Echo/Reverb client for Nexus rooms.
 * Subscribe only after auth; never put secrets here.
 */
export function createEchoClient(options: EchoClientOptions): Echo<'reverb'> {
  if (typeof window === 'undefined') {
    throw new Error('Echo is browser-only');
  }

  window.Pusher = Pusher;

  const key = process.env.NEXT_PUBLIC_REVERB_KEY;
  if (!key) {
    throw new Error('NEXT_PUBLIC_REVERB_KEY missing in .env.local');
  }

  const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8001';
  const { accessToken, tenantId } = options;
  if (!accessToken) {
    throw new Error('accessToken required for Echo auth');
  }

  const authHeaders: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/json',
  };
  if (tenantId) {
    authHeaders['X-Tenant-Id'] = tenantId;
  }

  return new Echo({
    broadcaster: 'reverb',
    key,
    wsHost: process.env.NEXT_PUBLIC_REVERB_HOST ?? 'localhost',
    wsPort: Number(process.env.NEXT_PUBLIC_REVERB_PORT ?? 8080),
    wssPort: Number(process.env.NEXT_PUBLIC_REVERB_PORT ?? 8080),
    forceTLS: (process.env.NEXT_PUBLIC_REVERB_SCHEME ?? 'http') === 'https',
    enabledTransports: ['ws', 'wss'],
    authEndpoint: `${apiBase}/api/broadcasting/auth`,
    auth: {
      headers: authHeaders,
    },
  });
}

/** Presence room: tenant.{tenantId} */
export function tenantChannel(tenantId: string): string {
  return `tenant.${tenantId}`;
}

/** Presence room: tenant.{tenantId}.ticket.{ticketId} */
export function ticketChannel(tenantId: string, ticketId: string): string {
  return `tenant.${tenantId}.ticket.${ticketId}`;
}

/** Presence room: tenant.{tenantId}.conversation.{conversationId} */
export function conversationChannel(
  tenantId: string,
  conversationId: string,
): string {
  return `tenant.${tenantId}.conversation.${conversationId}`;
}

/** Private inbox room: tenant.{tenantId}.user.{userId} (ADR-NX-028) */
export function userChatChannel(tenantId: string, userId: string | number): string {
  return `tenant.${tenantId}.user.${userId}`;
}


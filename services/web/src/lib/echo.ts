import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

declare global {
  interface Window {
    Pusher: typeof Pusher;
    Echo?: Echo<'reverb'>;
  }
}

/**
 * Echo/Reverb client for Nexus rooms.
 * Subscribe only after auth; never put secrets here.
 */
export function createEchoClient(): Echo<'reverb'> {
  if (typeof window === 'undefined') {
    throw new Error('Echo is browser-only');
  }

  window.Pusher = Pusher;

  const key = process.env.NEXT_PUBLIC_REVERB_KEY;
  if (!key) {
    throw new Error('NEXT_PUBLIC_REVERB_KEY missing in .env.local');
  }

  return new Echo({
    broadcaster: 'reverb',
    key,
    wsHost: process.env.NEXT_PUBLIC_REVERB_HOST ?? 'localhost',
    wsPort: Number(process.env.NEXT_PUBLIC_REVERB_PORT ?? 8080),
    wssPort: Number(process.env.NEXT_PUBLIC_REVERB_PORT ?? 8080),
    forceTLS: (process.env.NEXT_PUBLIC_REVERB_SCHEME ?? 'http') === 'https',
    enabledTransports: ['ws', 'wss'],
    authEndpoint: `${process.env.NEXT_PUBLIC_API_BASE}/broadcasting/auth`,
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

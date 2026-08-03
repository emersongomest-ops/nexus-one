/**
 * ADR-NX-041 — lab email provider behind DeliverySink.
 * HTTP POST to env URL (Mailpit / SES-compatible gateway) — no user-supplied URL (SSRF).
 */

import type { NotificationMessage } from './rabbit.js';
import type { DeliveryResult, DeliverySink } from './deliverySink.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ALLOWED_HOSTS = new Set([
  '127.0.0.1',
  'localhost',
  'mailpit',
  'mailhog',
  'host.docker.internal',
]);

export type EmailPayload = {
  to: string;
  from: string;
  subject: string;
  text: string;
  correlation_id: string;
  outbox_id: string;
  template: string;
};

export function renderEmailTemplate(
  template: string,
  overrides?: { subject?: string; body?: string },
): { subject: string; text: string } {
  const key = template.trim().toLowerCase() || 'generic';
  const catalog: Record<string, { subject: string; text: string }> = {
    welcome: {
      subject: 'Welcome to Nexus One',
      text: 'Your Nexus One account is ready.',
    },
    alert: {
      subject: 'Nexus One alert',
      text: 'An alert was raised for your tenant.',
    },
    password_reset: {
      subject: 'Password reset',
      text: 'Use the link from the Core password-reset flow to continue.',
    },
    generic: {
      subject: 'Nexus One notification',
      text: 'You have a new notification.',
    },
  };
  const base = catalog[key] ?? catalog.generic!;
  return {
    subject: overrides?.subject?.trim() || base.subject,
    text: overrides?.body?.trim() || base.text,
  };
}

export function assertAllowlistedEmailApiUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('NOTIFICATION_EMAIL_API_URL invalid');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('NOTIFICATION_EMAIL_API_URL must be http(s)');
  }
  const host = url.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    throw new Error(`NOTIFICATION_EMAIL_API_URL host not allowlisted: ${host}`);
  }
  return url;
}

export function resolveEmailRecipient(
  msg: NotificationMessage,
  env: NodeJS.ProcessEnv,
): string | null {
  const fromMsg = msg.to?.trim();
  if (fromMsg && EMAIL_RE.test(fromMsg)) return fromMsg;
  const fromEnv = env.NOTIFICATION_EMAIL_DEFAULT_TO?.trim();
  if (fromEnv && EMAIL_RE.test(fromEnv)) return fromEnv;
  return null;
}

export class HttpEmailSink implements DeliverySink {
  readonly name = 'email_http';

  constructor(
    private readonly apiUrl: string,
    private readonly fromAddress: string,
    private readonly env: NodeJS.ProcessEnv = process.env,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {
    assertAllowlistedEmailApiUrl(apiUrl);
    if (!EMAIL_RE.test(fromAddress)) {
      throw new Error('NOTIFICATION_EMAIL_FROM must be a valid email');
    }
  }

  async deliver(msg: NotificationMessage): Promise<DeliveryResult> {
    if (msg.channel.toLowerCase() !== 'email') {
      return { sink: this.name, detail: 'skipped_non_email' };
    }

    const to = resolveEmailRecipient(msg, this.env);
    if (!to) {
      return { sink: this.name, detail: 'skipped_no_recipient' };
    }

    const rendered = renderEmailTemplate(msg.template, {
      subject: msg.subject,
      body: msg.body,
    });

    const payload: EmailPayload = {
      to,
      from: this.fromAddress,
      subject: rendered.subject,
      text: rendered.text,
      correlation_id: msg.correlation_id,
      outbox_id: msg.outbox_id,
      template: msg.template,
    };

    const res = await this.fetchImpl(this.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5_000),
    });

    if (!res.ok) {
      throw new Error(`email_http ${res.status}`);
    }

    return { sink: this.name, detail: `${to}@${rendered.subject}` };
  }
}

import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { HttpEmailSink } from './emailProvider.js';
import type { NotificationMessage } from './rabbit.js';

export type DeliveryResult = {
  sink: string;
  detail?: string;
};

export type DeliverySink = {
  readonly name: string;
  deliver(msg: NotificationMessage): Promise<DeliveryResult>;
};

export class FileJsonlSink implements DeliverySink {
  readonly name = 'file_jsonl';

  constructor(private readonly path: string) {}

  async deliver(msg: NotificationMessage): Promise<DeliveryResult> {
    await mkdir(dirname(this.path), { recursive: true });
    const line = JSON.stringify({
      ...msg,
      delivered_at: new Date().toISOString(),
      sink: this.name,
    });
    await appendFile(this.path, `${line}\n`, 'utf8');
    return { sink: this.name, detail: this.path };
  }
}

/**
 * POSTs to a single env-configured URL (never user input) — SSRF-safe.
 */
export class WebhookSink implements DeliverySink {
  readonly name = 'webhook';

  constructor(private readonly url: string) {
    if (!/^https?:\/\//i.test(url)) {
      throw new Error('NOTIFICATION_WEBHOOK_URL must be http(s)');
    }
  }

  async deliver(msg: NotificationMessage): Promise<DeliveryResult> {
    const res = await fetch(this.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        ...msg,
        delivered_at: new Date().toISOString(),
        sink: this.name,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) {
      throw new Error(`webhook ${res.status}`);
    }
    return { sink: this.name, detail: this.url };
  }
}

export class CompositeSink implements DeliverySink {
  readonly name = 'composite';

  constructor(private readonly sinks: DeliverySink[]) {}

  async deliver(msg: NotificationMessage): Promise<DeliveryResult> {
    const details: string[] = [];
    for (const sink of this.sinks) {
      const r = await sink.deliver(msg);
      details.push(`${r.sink}:${r.detail ?? 'ok'}`);
    }
    return { sink: this.name, detail: details.join('|') };
  }
}

export function createDeliverySink(env: NodeJS.ProcessEnv = process.env): DeliverySink {
  const path = env.NOTIFICATION_SINK_PATH?.trim() || './data/delivered.jsonl';
  const sinks: DeliverySink[] = [new FileJsonlSink(path)];
  const webhook = env.NOTIFICATION_WEBHOOK_URL?.trim();
  if (webhook) {
    sinks.push(new WebhookSink(webhook));
  }
  // ADR-NX-041 — optional HTTP email provider (Mailpit/gateway); off unless URL+from set.
  const emailApi = env.NOTIFICATION_EMAIL_API_URL?.trim();
  const emailFrom = env.NOTIFICATION_EMAIL_FROM?.trim();
  if (emailApi && emailFrom) {
    sinks.push(new HttpEmailSink(emailApi, emailFrom, env));
  }
  return sinks.length === 1 ? sinks[0]! : new CompositeSink(sinks);
}

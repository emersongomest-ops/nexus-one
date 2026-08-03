import { describe, expect, it, vi } from 'vitest';
import {
  assertAllowlistedEmailApiUrl,
  HttpEmailSink,
  renderEmailTemplate,
  resolveEmailRecipient,
} from '../src/emailProvider.js';
import { createDeliverySink } from '../src/deliverySink.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

describe('emailProvider ADR-NX-041', () => {
  it('renders known templates', () => {
    expect(renderEmailTemplate('welcome').subject).toContain('Welcome');
    expect(renderEmailTemplate('unknown').subject).toContain('notification');
    expect(renderEmailTemplate('generic', { subject: 'X', body: 'Y' })).toEqual({
      subject: 'X',
      text: 'Y',
    });
  });

  it('allowlists email API hosts and rejects SSRF', () => {
    expect(assertAllowlistedEmailApiUrl('http://127.0.0.1:8025/api/v1/send').hostname).toBe(
      '127.0.0.1',
    );
    expect(() => assertAllowlistedEmailApiUrl('http://evil.example/send')).toThrow(
      /not allowlisted/,
    );
  });

  it('resolves recipient from msg then env', () => {
    expect(
      resolveEmailRecipient(
        { outbox_id: '1', channel: 'email', template: 'g', correlation_id: 'c', to: 'a@b.co' },
        {},
      ),
    ).toBe('a@b.co');
    expect(
      resolveEmailRecipient(
        { outbox_id: '1', channel: 'email', template: 'g', correlation_id: 'c' },
        { NOTIFICATION_EMAIL_DEFAULT_TO: 'lab@nexus.local' },
      ),
    ).toBe('lab@nexus.local');
    expect(
      resolveEmailRecipient(
        { outbox_id: '1', channel: 'email', template: 'g', correlation_id: 'c' },
        {},
      ),
    ).toBeNull();
  });

  it('HttpEmailSink posts JSON for email channel', async () => {
    const fetchImpl = vi.fn(async () => new Response('{}', { status: 200 }));
    const sink = new HttpEmailSink(
      'http://127.0.0.1:8025/api/v1/send',
      'noreply@nexus.local',
      { NOTIFICATION_EMAIL_DEFAULT_TO: 'user@nexus.local' },
      fetchImpl as unknown as typeof fetch,
    );
    const result = await sink.deliver({
      outbox_id: 'ob-e1',
      channel: 'email',
      template: 'welcome',
      correlation_id: 'corr-e',
    });
    expect(result.sink).toBe('email_http');
    expect(fetchImpl).toHaveBeenCalledOnce();
    const [, init] = fetchImpl.mock.calls[0]!;
    const body = JSON.parse(String((init as RequestInit).body)) as {
      to: string;
      subject: string;
      from: string;
    };
    expect(body.to).toBe('user@nexus.local');
    expect(body.from).toBe('noreply@nexus.local');
    expect(body.subject).toContain('Welcome');
  });

  it('HttpEmailSink skips non-email and missing recipient', async () => {
    const fetchImpl = vi.fn();
    const sink = new HttpEmailSink(
      'http://mailpit:8025/api/v1/send',
      'noreply@nexus.local',
      {},
      fetchImpl as unknown as typeof fetch,
    );
    expect(
      (await sink.deliver({
        outbox_id: '1',
        channel: 'sms',
        template: 'g',
        correlation_id: 'c',
      })).detail,
    ).toBe('skipped_non_email');
    expect(
      (await sink.deliver({
        outbox_id: '1',
        channel: 'email',
        template: 'g',
        correlation_id: 'c',
      })).detail,
    ).toBe('skipped_no_recipient');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('createDeliverySink wires email provider when env set', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nexus-email-sink-'));
    try {
      const sink = createDeliverySink({
        NOTIFICATION_SINK_PATH: join(dir, 'd.jsonl'),
        NOTIFICATION_EMAIL_API_URL: 'http://127.0.0.1:8025/api/v1/send',
        NOTIFICATION_EMAIL_FROM: 'noreply@nexus.local',
      });
      expect(sink.name).toBe('composite');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

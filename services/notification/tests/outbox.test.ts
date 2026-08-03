import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { OutboxStore } from '../src/outbox.js';

describe('OutboxStore', () => {
  let dir: string;
  let store: OutboxStore;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'nexus-outbox-'));
    store = new OutboxStore(join(dir, 't.sqlite'));
  });

  afterEach(() => {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('inserts pending and lists it', () => {
    const row = store.insertPending({
      channel: 'email',
      template: 'welcome',
      correlationId: 'c1',
      idempotencyKey: null,
    });
    expect(row.status).toBe('pending');
    expect(store.listPending()).toHaveLength(1);
  });

  it('idempotency returns same row', () => {
    const a = store.insertPending({
      channel: 'email',
      template: 'welcome',
      correlationId: 'c1',
      idempotencyKey: 'k1',
    });
    const b = store.insertPending({
      channel: 'sms',
      template: 'other',
      correlationId: 'c2',
      idempotencyKey: 'k1',
    });
    expect(a.id).toBe(b.id);
    expect(b.channel).toBe('email');
  });

  it('markPublished and delivered lookup', () => {
    const row = store.insertPending({
      channel: 'push',
      template: 'alert',
      correlationId: 'c3',
      idempotencyKey: 'k2',
    });
    store.markPublished(row.id);
    store.recordDelivered({
      outboxId: row.id,
      channel: row.channel,
      template: row.template,
      correlationId: row.correlation_id,
    });
    const hit = store.findDeliveredByOutboxId(row.id);
    expect(hit?.outbox_id).toBe(row.id);
    expect(store.countByStatus().published).toBe(1);
    expect(store.listRecentDelivered(10)).toHaveLength(1);
  });

  it('persists email recipient fields', () => {
    const row = store.insertPending({
      channel: 'email',
      template: 'welcome',
      correlationId: 'c-email',
      idempotencyKey: null,
      recipient: 'a@b.co',
      subject: 'Hi',
      body: 'Body',
    });
    expect(row.recipient).toBe('a@b.co');
    expect(store.listPending()[0]?.subject).toBe('Hi');
  });
});

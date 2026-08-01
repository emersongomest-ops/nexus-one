import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ChatStore } from '../src/chat.js';
import { OutboxStore } from '../src/outbox.js';

describe('ChatStore + outbox chat_dm', () => {
  let dir: string;
  let outbox: OutboxStore;
  let chat: ChatStore;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'nexus-chat-'));
    outbox = new OutboxStore(join(dir, 't.sqlite'));
    chat = new ChatStore(outbox.db);
  });

  afterEach(() => {
    outbox.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('stores thread and links outbox push', () => {
    const row = outbox.insertPending({
      channel: 'push',
      template: 'chat_dm:1->2:oi',
      correlationId: 'c-chat',
      idempotencyKey: null,
    });
    const msg = chat.insert({
      tenantId: 'ten-a',
      fromUserId: '1',
      toUserId: '2',
      body: 'oi do demo',
      outboxId: row.id,
    });
    expect(msg.outbox_id).toBe(row.id);
    const thread = chat.listThread({
      tenantId: 'ten-a',
      userId: '1',
      peerUserId: '2',
    });
    expect(thread).toHaveLength(1);
    expect(thread[0].body).toBe('oi do demo');
  });

  it('isolates other tenants', () => {
    chat.insert({
      tenantId: 'ten-a',
      fromUserId: '1',
      toUserId: '2',
      body: 'secret',
      outboxId: null,
    });
    expect(
      chat.listThread({ tenantId: 'ten-b', userId: '1', peerUserId: '2' }),
    ).toHaveLength(0);
  });
});

import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ChatStore } from '../src/chat.js';
import { OutboxStore } from '../src/outbox.js';

describe('ChatStore + presence + unread', () => {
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

  it('tracks unread conversations and badge semantics', () => {
    chat.insert({
      tenantId: 'ten-a',
      fromUserId: '2',
      toUserId: '1',
      body: 'a',
      outboxId: null,
    });
    chat.insert({
      tenantId: 'ten-a',
      fromUserId: '3',
      toUserId: '1',
      body: 'b',
      outboxId: null,
    });
    expect(chat.unreadConversationCount('1', 'ten-a')).toBe(2);
    chat.markThreadRead({ userId: '1', peerUserId: '2', tenantId: 'ten-a' });
    expect(chat.unreadConversationCount('1', 'ten-a')).toBe(1);
    expect(chat.inbox('1', 'ten-a')[0]?.unread).toBeGreaterThanOrEqual(0);

    for (let i = 4; i <= 12; i += 1) {
      chat.insert({
        tenantId: 'ten-a',
        fromUserId: String(i),
        toUserId: '1',
        body: `m${i}`,
        outboxId: null,
      });
    }
    const unread = chat.unreadConversationCount('1', 'ten-a');
    expect(unread).toBeGreaterThan(9);
    const badge = unread === 0 ? null : unread > 9 ? 'alert' : String(unread);
    expect(badge).toBe('alert');
  });

  it('IDOR fail: inbox/unread isolados por tenant', () => {
    chat.insert({
      tenantId: 'ten-a',
      fromUserId: '2',
      toUserId: '1',
      body: 'segredo-a',
      outboxId: null,
    });
    chat.insert({
      tenantId: 'ten-b',
      fromUserId: '2',
      toUserId: '1',
      body: 'segredo-b',
      outboxId: null,
    });
    const inboxA = chat.inbox('1', 'ten-a');
    expect(inboxA).toHaveLength(1);
    expect(inboxA[0].last_body).toBe('segredo-a');
    expect(chat.inbox('1', 'ten-b')[0].last_body).toBe('segredo-b');
    expect(chat.unreadConversationCount('1', 'ten-a')).toBe(1);
    expect(chat.unreadConversationCount('1', 'ten-b')).toBe(1);
  });

  it('presence: busy / away / unavailable', () => {
    chat.heartbeat({
      userId: '1',
      tenantId: 'ten-a',
      activity: true,
      preferredStatus: 'busy',
    });
    expect(chat.effectivePresence('1', 'ten-a').status).toBe('busy');

    chat.heartbeat({
      userId: '1',
      tenantId: 'ten-a',
      activity: true,
      preferredStatus: 'away',
    });
    expect(chat.effectivePresence('1', 'ten-a').status).toBe('away');

    chat.heartbeat({
      userId: '1',
      tenantId: 'ten-a',
      activity: true,
      preferredStatus: 'unavailable',
    });
    expect(chat.effectivePresence('1', 'ten-a').status).toBe('unavailable');

    chat.heartbeat({
      userId: '1',
      tenantId: 'ten-a',
      activity: true,
      preferredStatus: 'available',
    });
    expect(chat.effectivePresence('1', 'ten-a').status).toBe('available');

    expect(chat.effectivePresence('99', 'ten-a').status).toBe('unavailable');
  });

  it('eraseSubject removes messages and presence (ADR-NX-029)', () => {
    chat.insert({
      tenantId: 'ten-a',
      fromUserId: '9',
      toUserId: '8',
      body: 'pii',
      outboxId: null,
    });
    chat.insert({
      tenantId: 'ten-a',
      fromUserId: '7',
      toUserId: '9',
      body: 'in',
      outboxId: null,
    });
    chat.heartbeat({
      userId: '9',
      tenantId: 'ten-a',
      activity: true,
      preferredStatus: 'available',
    });
    const result = chat.eraseSubject('9');
    expect(result.messages_deleted).toBe(2);
    expect(result.presence_deleted).toBe(1);
    expect(
      chat.listThread({ tenantId: 'ten-a', userId: '9', peerUserId: '8' }),
    ).toHaveLength(0);
    expect(chat.effectivePresence('9', 'ten-a').status).toBe('unavailable');
  });
});

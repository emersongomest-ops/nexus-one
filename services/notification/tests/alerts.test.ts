import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AlertStore } from '../src/alerts.js';
import { OutboxStore } from '../src/outbox.js';

describe('AlertStore — real recipients, priority, scheduling, DSAR erase', () => {
  let dir: string;
  let outbox: OutboxStore;
  let alerts: AlertStore;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'nexus-alerts-'));
    outbox = new OutboxStore(join(dir, 't.sqlite'));
    alerts = new AlertStore(outbox.db);
  });

  afterEach(() => {
    outbox.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('send-now alert is immediately pending for every recipient, not the sender', () => {
    const alert = alerts.create({
      tenantId: 'ten-a',
      senderUserId: '1',
      title: 'Manutenção hoje',
      body: 'Sistema fora do ar às 22h.',
      priority: 'high',
      recipientUserIds: ['2', '3'],
      scheduledAt: null,
    });
    expect(alert.dispatched_at).not.toBeNull();

    const pendingFor2 = alerts.listPendingForUser('2', 'ten-a');
    const pendingFor3 = alerts.listPendingForUser('3', 'ten-a');
    const pendingFor1 = alerts.listPendingForUser('1', 'ten-a');
    expect(pendingFor2).toHaveLength(1);
    expect(pendingFor3).toHaveLength(1);
    expect(pendingFor1).toHaveLength(0);
    expect(pendingFor2[0].title).toBe('Manutenção hoje');
    expect(pendingFor2[0].color).toBe('#d97706');
  });

  it('scheduled alert is not visible until its time arrives', () => {
    const future = Date.now() + 60_000;
    alerts.create({
      tenantId: 'ten-a',
      senderUserId: '1',
      title: 'Aviso agendado',
      body: 'x',
      priority: 'normal',
      recipientUserIds: ['2'],
      scheduledAt: future,
    });
    expect(alerts.listPendingForUser('2', 'ten-a')).toHaveLength(0);

    // Simulate time passing past the schedule.
    const dispatchedCount = alerts.dispatchDue(future + 1000);
    expect(dispatchedCount).toBe(1);
    expect(alerts.listPendingForUser('2', 'ten-a')).toHaveLength(1);
  });

  it('orders pending alerts by priority (critical first), then created_at', () => {
    alerts.create({
      tenantId: 'ten-a',
      senderUserId: '1',
      title: 'Normal one',
      body: 'x',
      priority: 'normal',
      recipientUserIds: ['2'],
      scheduledAt: null,
    });
    alerts.create({
      tenantId: 'ten-a',
      senderUserId: '1',
      title: 'Critical one',
      body: 'x',
      priority: 'critical',
      recipientUserIds: ['2'],
      scheduledAt: null,
    });
    const pending = alerts.listPendingForUser('2', 'ten-a');
    expect(pending[0].title).toBe('Critical one');
    expect(pending[1].title).toBe('Normal one');
  });

  it('acknowledge removes it from the pending queue and is idempotent', () => {
    const alert = alerts.create({
      tenantId: 'ten-a',
      senderUserId: '1',
      title: 'x',
      body: 'x',
      priority: 'low',
      recipientUserIds: ['2'],
      scheduledAt: null,
    });
    const receiptId = alerts.listPendingForUser('2', 'ten-a')[0].receipt_id;
    void alert;

    expect(alerts.acknowledge(receiptId, '2', 'ten-a')).toBe(true);
    expect(alerts.listPendingForUser('2', 'ten-a')).toHaveLength(0);
    // Already acknowledged — second call is a no-op, not an error.
    expect(alerts.acknowledge(receiptId, '2', 'ten-a')).toBe(false);
  });

  it('a user cannot acknowledge another tenant/user\'s receipt (IDOR)', () => {
    alerts.create({
      tenantId: 'ten-a',
      senderUserId: '1',
      title: 'x',
      body: 'x',
      priority: 'low',
      recipientUserIds: ['2'],
      scheduledAt: null,
    });
    const receiptId = alerts.listPendingForUser('2', 'ten-a')[0].receipt_id;
    expect(alerts.acknowledge(receiptId, '3', 'ten-a')).toBe(false);
    expect(alerts.acknowledge(receiptId, '2', 'ten-b')).toBe(false);
    expect(alerts.listPendingForUser('2', 'ten-a')).toHaveLength(1);
  });

  it('tenant isolation: alerts sent in one tenant never leak into another', () => {
    alerts.create({
      tenantId: 'ten-a',
      senderUserId: '1',
      title: 'segredo-a',
      body: 'x',
      priority: 'normal',
      recipientUserIds: ['2'],
      scheduledAt: null,
    });
    alerts.create({
      tenantId: 'ten-b',
      senderUserId: '1',
      title: 'segredo-b',
      body: 'x',
      priority: 'normal',
      recipientUserIds: ['2'],
      scheduledAt: null,
    });
    expect(alerts.listPendingForUser('2', 'ten-a')).toHaveLength(1);
    expect(alerts.listPendingForUser('2', 'ten-a')[0].title).toBe('segredo-a');
    expect(alerts.listPendingForUser('2', 'ten-b')[0].title).toBe('segredo-b');
    expect(alerts.listSentForTenant('ten-a')).toHaveLength(1);
  });

  it('DSAR erase: anonymizes sender identity, drops the subject\'s own receipts', () => {
    alerts.create({
      tenantId: 'ten-a',
      senderUserId: '9',
      title: 'from erased user',
      body: 'x',
      priority: 'normal',
      recipientUserIds: ['2'],
      scheduledAt: null,
    });
    alerts.create({
      tenantId: 'ten-a',
      senderUserId: '1',
      title: 'to erased user',
      body: 'x',
      priority: 'normal',
      recipientUserIds: ['9'],
      scheduledAt: null,
    });

    const result = alerts.eraseSubject('9');
    expect(result.alerts_anonymized).toBe(1);
    expect(result.receipts_deleted).toBe(1);
    expect(alerts.listPendingForUser('9', 'ten-a')).toHaveLength(0);

    const sent = alerts.listSentForTenant('ten-a');
    const fromErased = sent.find((a) => a.title === 'from erased user');
    expect(fromErased?.sender_user_id).toBe('erased');
  });

  it('dispatchDue is safe to call with no due alerts', () => {
    expect(alerts.dispatchDue()).toBe(0);
  });
});

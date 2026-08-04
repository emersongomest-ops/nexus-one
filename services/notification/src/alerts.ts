import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';

/**
 * Alerts — replaces the old "enqueue a raw email/sms/push" screen (ADR-NX-025's lab pipe
 * tester) with the real feature: pick specific people, set a priority/color, optionally
 * schedule for later, and guarantee that whoever was offline sees it as a modal the next
 * time they open the system (their receipt just sits undelivered/unacknowledged until then).
 */
export type AlertPriority = 'low' | 'normal' | 'high' | 'critical';

export const ALERT_PRIORITIES: AlertPriority[] = ['low', 'normal', 'high', 'critical'];

/** Fixed mapping, not user-editable — keeps the color meaning consistent across the product. */
export const ALERT_PRIORITY_COLOR: Record<AlertPriority, string> = {
  low: '#6b7280',
  normal: '#2563eb',
  high: '#d97706',
  critical: '#dc2626',
};

export type AlertRow = {
  id: string;
  tenant_id: string;
  sender_user_id: string;
  title: string;
  body: string;
  priority: AlertPriority;
  recipient_user_ids: string; // JSON-encoded string[]
  scheduled_at: number | null;
  dispatched_at: number | null;
  created_at: number;
};

export type AlertReceiptRow = {
  id: string;
  alert_id: string;
  tenant_id: string;
  user_id: string;
  delivered_at: number | null;
  acknowledged_at: number | null;
};

export type PendingAlert = {
  receipt_id: string;
  alert_id: string;
  title: string;
  body: string;
  priority: AlertPriority;
  color: string;
  sender_user_id: string;
  created_at: number;
  delivered_at: number;
};

export class AlertStore {
  constructor(private readonly db: Database.Database) {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS alerts (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        sender_user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        priority TEXT NOT NULL,
        recipient_user_ids TEXT NOT NULL,
        scheduled_at INTEGER,
        dispatched_at INTEGER,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_alerts_due
        ON alerts(dispatched_at, scheduled_at);
      CREATE TABLE IF NOT EXISTS alert_receipts (
        id TEXT PRIMARY KEY,
        alert_id TEXT NOT NULL,
        tenant_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        delivered_at INTEGER,
        acknowledged_at INTEGER
      );
      CREATE INDEX IF NOT EXISTS idx_alert_receipts_pending
        ON alert_receipts(tenant_id, user_id, acknowledged_at);
    `);
  }

  create(input: {
    tenantId: string;
    senderUserId: string;
    title: string;
    body: string;
    priority: AlertPriority;
    recipientUserIds: string[];
    scheduledAt: number | null;
  }): AlertRow {
    const row: AlertRow = {
      id: randomUUID(),
      tenant_id: input.tenantId,
      sender_user_id: input.senderUserId,
      title: input.title,
      body: input.body,
      priority: input.priority,
      recipient_user_ids: JSON.stringify(input.recipientUserIds),
      scheduled_at: input.scheduledAt,
      dispatched_at: null,
      created_at: Date.now(),
    };
    this.db
      .prepare(
        `INSERT INTO alerts
        (id, tenant_id, sender_user_id, title, body, priority, recipient_user_ids, scheduled_at, dispatched_at, created_at)
        VALUES (@id, @tenant_id, @sender_user_id, @title, @body, @priority, @recipient_user_ids, @scheduled_at, @dispatched_at, @created_at)`,
      )
      .run(row);

    // Send-now alerts dispatch immediately; scheduled ones wait for dispatchDue(). Reflect
    // that back on the returned row too, not just in the DB — the caller (HTTP response)
    // uses this object directly.
    if (input.scheduledAt === null || input.scheduledAt <= Date.now()) {
      this.dispatch(row.id);
      row.dispatched_at = Date.now();
    }
    return row;
  }

  /**
   * Materializes one receipt per recipient so each of them has something to see on their
   * next login, whether or not they are online right now. Idempotent per (alert, user).
   */
  private dispatch(alertId: string): void {
    const alert = this.db
      .prepare(`SELECT * FROM alerts WHERE id = ?`)
      .get(alertId) as AlertRow | undefined;
    if (!alert || alert.dispatched_at !== null) return;

    const recipients = JSON.parse(alert.recipient_user_ids) as string[];
    const now = Date.now();
    const insertReceipt = this.db.prepare(
      `INSERT INTO alert_receipts (id, alert_id, tenant_id, user_id, delivered_at, acknowledged_at)
       VALUES (@id, @alert_id, @tenant_id, @user_id, @delivered_at, NULL)`,
    );
    const tx = this.db.transaction((ids: string[]) => {
      for (const userId of ids) {
        insertReceipt.run({
          id: randomUUID(),
          alert_id: alertId,
          tenant_id: alert.tenant_id,
          user_id: userId,
          delivered_at: now,
        });
      }
      this.db
        .prepare(`UPDATE alerts SET dispatched_at = ? WHERE id = ?`)
        .run(now, alertId);
    });
    tx(recipients);
  }

  /**
   * Scans for scheduled alerts whose time has come and dispatches them. Called lazily on
   * read (same lazy-evaluation convention as ticket-intelligence's first-response SLA
   * evaluator) rather than a standing background worker — see docs/engineering/TECH_DEBT.md
   * for the tracked follow-up to move this to a real scheduler.
   */
  dispatchDue(nowMs = Date.now()): number {
    const due = this.db
      .prepare(
        `SELECT id FROM alerts WHERE dispatched_at IS NULL AND scheduled_at IS NOT NULL AND scheduled_at <= ?`,
      )
      .all(nowMs) as Array<{ id: string }>;
    for (const row of due) this.dispatch(row.id);
    return due.length;
  }

  /** Alerts an offline user never saw, in priority order (RN — highest severity first). */
  listPendingForUser(userId: string, tenantId: string): PendingAlert[] {
    this.dispatchDue();
    const rows = this.db
      .prepare(
        `SELECT r.id AS receipt_id, r.alert_id, r.delivered_at,
                a.title, a.body, a.priority, a.sender_user_id, a.created_at
         FROM alert_receipts r
         JOIN alerts a ON a.id = r.alert_id
         WHERE r.tenant_id = ? AND r.user_id = ? AND r.acknowledged_at IS NULL
         ORDER BY
           CASE a.priority
             WHEN 'critical' THEN 0
             WHEN 'high' THEN 1
             WHEN 'normal' THEN 2
             ELSE 3
           END,
           a.created_at ASC
         LIMIT 20`,
      )
      .all(tenantId, userId) as Array<{
      receipt_id: string;
      alert_id: string;
      delivered_at: number;
      title: string;
      body: string;
      priority: AlertPriority;
      sender_user_id: string;
      created_at: number;
    }>;
    return rows.map((r) => ({
      ...r,
      color: ALERT_PRIORITY_COLOR[r.priority] ?? ALERT_PRIORITY_COLOR.normal,
    }));
  }

  acknowledge(receiptId: string, userId: string, tenantId: string): boolean {
    const result = this.db
      .prepare(
        `UPDATE alert_receipts SET acknowledged_at = ?
         WHERE id = ? AND user_id = ? AND tenant_id = ? AND acknowledged_at IS NULL`,
      )
      .run(Date.now(), receiptId, userId, tenantId);
    return result.changes > 0;
  }

  /** Alerts sent by/for this tenant (admin "sent" list). O(limit), tenant-indexed. */
  listSentForTenant(tenantId: string, limit = 50): AlertRow[] {
    return this.db
      .prepare(
        `SELECT * FROM alerts WHERE tenant_id = ? ORDER BY created_at DESC LIMIT ?`,
      )
      .all(tenantId, Math.max(1, Math.min(100, limit))) as AlertRow[];
  }

  /** DSAR erase — anonymize sender identity, drop this subject's own receipts. */
  eraseSubject(userId: string): { alerts_anonymized: number; receipts_deleted: number } {
    const alerts = this.db
      .prepare(`UPDATE alerts SET sender_user_id = 'erased' WHERE sender_user_id = ?`)
      .run(userId);
    const receipts = this.db
      .prepare(`DELETE FROM alert_receipts WHERE user_id = ?`)
      .run(userId);
    return {
      alerts_anonymized: Number(alerts.changes ?? 0),
      receipts_deleted: Number(receipts.changes ?? 0),
    };
  }
}

"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { NxModal } from "@/components/NxModal";
import { usePrefs } from "@/components/PrefsProvider";
import {
  acknowledgeAlert,
  ApiError,
  createAlert,
  enqueueNotification,
  fetchAlertsPending,
  fetchAlertsSent,
  fetchNotificationDelivered,
  fetchNotificationOutbox,
  type AlertPriority,
  type AlertRow,
  type NotificationDeliveredRow,
  type NotificationOutboxRow,
  type PendingAlert,
} from "@/lib/api";
import {
  DEFAULT_NOTIFICATION_TEMPLATE,
  NOTIFICATION_TEMPLATE_IDS,
  NOTIFICATION_TEMPLATE_LABEL_KEYS,
  type NotificationTemplateId,
} from "@/lib/notificationTemplates";

/** RN request: enviar alerta é ação de owner/admin/agent — mesma regra aplicada no servidor. */
function canSendAlerts(role: string | null): boolean {
  return role === "owner" || role === "admin" || role === "agent";
}

/** In-app alerts use the notification satellite's `push` channel as the delivery alias. */
const IN_APP_CHANNEL = "push" as const;

function displayChannel(channel: string, t: { notificationsChannelInApp: string }): string {
  return channel === "push" ? t.notificationsChannelInApp : channel;
}

export function NotificationsPanel({ role = null }: { role?: string | null }) {
  const { t } = usePrefs();
  const [rows, setRows] = useState<NotificationOutboxRow[]>([]);
  const [delivered, setDelivered] = useState<NotificationDeliveredRow[]>([]);
  const [sink, setSink] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [rabbit, setRabbit] = useState(false);
  const [template, setTemplate] = useState<NotificationTemplateId>(
    DEFAULT_NOTIFICATION_TEMPLATE,
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertRow, setAlertRow] = useState<NotificationDeliveredRow | null>(
    null,
  );

  // Alerts (título/texto/prioridade/grupo) — distinct from the low-level outbox tester above.
  const [alertsSent, setAlertsSent] = useState<AlertRow[]>([]);
  const [alertsPending, setAlertsPending] = useState<PendingAlert[]>([]);
  const [pendingIndex, setPendingIndex] = useState(0);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTitle, setComposeTitle] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [composePriority, setComposePriority] = useState<AlertPriority>("normal");
  const [composeAudience, setComposeAudience] = useState<"tenant" | "role">("tenant");
  const [composeRole, setComposeRole] = useState("member");
  const [composeSchedule, setComposeSchedule] = useState("");
  const [composePending, setComposePending] = useState(false);
  const [composeError, setComposeError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const [outbox, del] = await Promise.all([
        fetchNotificationOutbox(),
        fetchNotificationDelivered(20),
      ]);
      setRows(outbox.data);
      setCounts(outbox.counts);
      setRabbit(outbox.rabbitmq_connected);
      setDelivered(del.data);
      setSink(del.sink);
      setError(null);
      return del.data;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.notificationsLoadFail);
      return null;
    }
  }, [t]);

  const reloadAlerts = useCallback(async () => {
    try {
      const [sent, pendingAlerts] = await Promise.all([
        fetchAlertsSent().catch(() => []),
        fetchAlertsPending(),
      ]);
      setAlertsSent(sent);
      setAlertsPending(pendingAlerts);
      setPendingIndex(0);
    } catch {
      /* pending alerts are a nice-to-have banner, not worth a hard error state */
    }
  }, []);

  useEffect(() => {
    void reload();
    void reloadAlerts();
  }, [reload, reloadAlerts]);

  async function onComposeSubmit(e: FormEvent) {
    e.preventDefault();
    setComposePending(true);
    setComposeError(null);
    try {
      await createAlert({
        title: composeTitle.trim(),
        body: composeBody.trim(),
        priority: composePriority,
        audience: composeAudience,
        role: composeAudience === "role" ? composeRole : undefined,
        scheduledAt: composeSchedule || null,
      });
      setNotice(t.alertsSendOk);
      setComposeOpen(false);
      setComposeTitle("");
      setComposeBody("");
      setComposeSchedule("");
      await reloadAlerts();
    } catch (err) {
      setComposeError(err instanceof ApiError ? err.message : t.alertsSendFail);
    } finally {
      setComposePending(false);
    }
  }

  async function onAckPending() {
    const current = alertsPending[pendingIndex];
    if (!current) return;
    try {
      await acknowledgeAlert(current.receipt_id);
    } catch {
      /* best effort — advancing locally still gets the user unblocked */
    }
    if (pendingIndex + 1 < alertsPending.length) {
      setPendingIndex((i) => i + 1);
    } else {
      setAlertsPending([]);
      setPendingIndex(0);
    }
  }

  async function onEnqueue(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setNotice(null);
    try {
      const row = await enqueueNotification({
        channel: IN_APP_CHANNEL,
        template,
      });
      setNotice(
        t.notificationsEnqueueOk
          .replace("{id}", row.id.slice(0, 8))
          .replace("{status}", row.status),
      );
      await reload();
      // Poll briefly for sink delivery (lab rabbit → consumer)
      for (let i = 0; i < 6; i++) {
        await new Promise((r) => setTimeout(r, 500));
        const latest = await reload();
        const hit = latest?.find((d) => d.outbox_id === row.id);
        if (hit) {
          setAlertRow(hit);
          setAlertOpen(true);
          break;
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.notificationsEnqueueFail);
    } finally {
      setPending(false);
    }
  }

  return (
    <section data-testid="notifications-panel">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.navNotifications}</p>
          <h1>{t.notificationsTitle}</h1>
          <p className="nx-lede">{t.notificationsLede}</p>
          <p className="nx-lede nx-lede--soft">
            {t.notificationsRabbit}: {rabbit ? "ok" : "offline"} · pending{" "}
            {counts.pending ?? 0} · published {counts.published ?? 0}
            {sink ? ` · sink: ${sink}` : ""}
          </p>
        </div>
      </div>
      {error ? (
        <p className="nx-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="nx-notice" role="status">
          {notice}
        </p>
      ) : null}

      <div className="nx-account-form nx-account-form--full" data-testid="alerts-panel">
        <div className="nx-alerts-head">
          <div>
            <h2 className="nx-account-form__title">{t.alertsTitle}</h2>
            <p className="nx-lede nx-lede--soft">{t.alertsLede}</p>
          </div>
          {canSendAlerts(role) ? (
            <button
              type="button"
              className="nx-btn nx-btn-primary"
              onClick={() => setComposeOpen(true)}
              data-testid="alerts-compose-open"
            >
              + {t.alertsCompose}
            </button>
          ) : null}
        </div>
        <ul className="nx-list" data-testid="alerts-sent-list">
          {alertsSent.length === 0 ? (
            <li className="nx-lede nx-lede--soft">{t.alertsSentEmpty}</li>
          ) : (
            alertsSent.map((a) => (
              <li key={a.id} className="nx-list__item">
                <div className="nx-list__row">
                  <strong data-testid={`alert-title-${a.id}`}>{a.title}</strong>
                  <span className="nx-status-pill" data-priority={a.priority}>
                    {a.priority}
                  </span>
                </div>
                <p className="nx-lede nx-lede--soft">{a.body}</p>
                <p className="nx-lede nx-lede--soft">
                  {a.recipient_user_ids.length} {t.alertsRecipients} ·{" "}
                  {new Date(a.dispatched_at ?? a.created_at).toLocaleString()}
                </p>
              </li>
            ))
          )}
        </ul>
      </div>

      <div className="nx-account-form" data-testid="notifications-chat">
        <h2 className="nx-account-form__title">{t.chatTitle}</h2>
        <p className="nx-lede">{t.chatWidgetHint}</p>
      </div>

      <form
        className="nx-account-form"
        onSubmit={onEnqueue}
        data-testid="notifications-enqueue-form"
      >
        <h2 className="nx-account-form__title">{t.notificationsEnqueue}</h2>
        <p className="nx-field-hint" data-testid="notifications-in-app-only">
          {t.notificationsInAppOnly}
        </p>
        <label className="nx-field">
          <span>{t.notificationsTemplate}</span>
          <select
            className="nx-select"
            value={template}
            onChange={(e) =>
              setTemplate(e.target.value as NotificationTemplateId)
            }
            data-testid="notifications-template"
          >
            {NOTIFICATION_TEMPLATE_IDS.map((id) => (
              <option key={id} value={id}>
                {t[NOTIFICATION_TEMPLATE_LABEL_KEYS[id]]}
              </option>
            ))}
          </select>
          <span className="nx-field-hint">{t.notificationsTemplateHint}</span>
        </label>
        <button
          type="submit"
          className="nx-btn nx-btn-primary"
          disabled={pending}
          data-testid="notifications-enqueue-submit"
        >
          {pending ? t.notificationsEnqueuePending : t.notificationsEnqueue}
        </button>
      </form>

      <h2 className="nx-account-form__title">{t.notificationsOutbox}</h2>
      <ul className="nx-list" data-testid="notifications-outbox">
        {rows.length === 0 ? (
          <li className="nx-lede nx-lede--soft">{t.notificationsEmpty}</li>
        ) : (
          rows.map((row) => (
            <li key={row.id} className="nx-list__item">
              <strong>
                {displayChannel(row.channel, t)} · {row.template}
              </strong>
              <span className="nx-status-pill">{row.status}</span>
              <p className="nx-lede nx-lede--soft">
                {new Date(row.created_at).toLocaleString()} · {row.id.slice(0, 8)}
              </p>
            </li>
          ))
        )}
      </ul>

      <h2 className="nx-account-form__title">{t.notificationsDelivered}</h2>
      <p className="nx-lede nx-lede--soft">{t.notificationsDeliveredLede}</p>
      <ul className="nx-list" data-testid="notifications-delivered">
        {delivered.length === 0 ? (
          <li className="nx-lede nx-lede--soft">{t.notificationsDeliveredEmpty}</li>
        ) : (
          delivered.map((row) => (
            <li key={row.id} className="nx-list__item">
              <strong>
                {displayChannel(row.channel, t)} · {row.template}
              </strong>
              <p className="nx-lede nx-lede--soft">
                {new Date(row.delivered_at).toLocaleString()} · outbox{" "}
                {row.outbox_id.slice(0, 8)}
              </p>
            </li>
          ))
        )}
      </ul>

      <NxModal
        open={alertOpen}
        title={t.notificationsAlertTitle}
        description={t.notificationsAlertBody}
        onClose={() => setAlertOpen(false)}
        size="sm"
        testId="notifications-delivery-alert"
      >
        {alertRow ? (
          <p className="nx-lede">
            {displayChannel(alertRow.channel, t)} · {alertRow.template} ·{" "}
            {new Date(alertRow.delivered_at).toLocaleString()}
          </p>
        ) : null}
        <button
          type="button"
          className="nx-btn nx-btn-primary"
          onClick={() => setAlertOpen(false)}
        >
          {t.notificationsAlertClose}
        </button>
      </NxModal>

      <NxModal
        open={composeOpen}
        title={t.alertsComposeTitle}
        onClose={() => setComposeOpen(false)}
        size="md"
        testId="alerts-compose-modal"
      >
        <form className="nx-account-form" onSubmit={onComposeSubmit}>
          {composeError ? (
            <p className="nx-error" role="alert">
              {composeError}
            </p>
          ) : null}
          <label className="nx-field">
            <span>{t.alertsFieldTitle}</span>
            <input
              className="nx-input-plain"
              required
              maxLength={160}
              value={composeTitle}
              onChange={(e) => setComposeTitle(e.target.value)}
              data-testid="alerts-field-title"
            />
          </label>
          <label className="nx-field">
            <span>{t.alertsFieldBody}</span>
            <textarea
              className="nx-input-plain"
              required
              rows={4}
              maxLength={4000}
              value={composeBody}
              onChange={(e) => setComposeBody(e.target.value)}
              data-testid="alerts-field-body"
            />
          </label>
          <label className="nx-field">
            <span>{t.alertsFieldPriority}</span>
            <select
              className="nx-select"
              value={composePriority}
              onChange={(e) => setComposePriority(e.target.value as AlertPriority)}
              data-testid="alerts-field-priority"
            >
              <option value="low">low</option>
              <option value="normal">normal</option>
              <option value="high">high</option>
              <option value="critical">critical</option>
            </select>
          </label>
          <label className="nx-field">
            <span>{t.alertsFieldAudience}</span>
            <select
              className="nx-select"
              value={composeAudience}
              onChange={(e) => setComposeAudience(e.target.value as "tenant" | "role")}
              data-testid="alerts-field-audience"
            >
              <option value="tenant">{t.alertsAudienceTenant}</option>
              <option value="role">{t.alertsAudienceRole}</option>
            </select>
          </label>
          {composeAudience === "role" ? (
            <label className="nx-field">
              <span>{t.alertsFieldRole}</span>
              <select
                className="nx-select"
                value={composeRole}
                onChange={(e) => setComposeRole(e.target.value)}
                data-testid="alerts-field-role"
              >
                <option value="owner">owner</option>
                <option value="admin">admin</option>
                <option value="member">member</option>
                <option value="agent">agent</option>
              </select>
            </label>
          ) : null}
          <label className="nx-field">
            <span>{t.alertsFieldSchedule}</span>
            <input
              type="datetime-local"
              className="nx-input-plain"
              value={composeSchedule}
              onChange={(e) => setComposeSchedule(e.target.value)}
              data-testid="alerts-field-schedule"
            />
            <span className="nx-field-hint">{t.alertsScheduleHint}</span>
          </label>
          <button
            type="submit"
            className="nx-btn nx-btn-primary"
            disabled={composePending}
            data-testid="alerts-compose-submit"
          >
            {composePending ? t.alertsSending : t.alertsSend}
          </button>
        </form>
      </NxModal>

      <NxModal
        open={alertsPending.length > 0}
        title={t.alertsPendingTitle}
        onClose={() => void onAckPending()}
        size="sm"
        testId="alerts-pending-modal"
      >
        {alertsPending[pendingIndex] ? (
          <>
            <div className="nx-list__row">
              <strong>{alertsPending[pendingIndex]!.title}</strong>
              <span
                className="nx-status-pill"
                data-priority={alertsPending[pendingIndex]!.priority}
              >
                {alertsPending[pendingIndex]!.priority}
              </span>
            </div>
            <p className="nx-lede">{alertsPending[pendingIndex]!.body}</p>
            <p className="nx-lede nx-lede--soft">
              {t.alertsPendingCount
                .replace("{n}", String(pendingIndex + 1))
                .replace("{total}", String(alertsPending.length))}
            </p>
          </>
        ) : null}
        <button
          type="button"
          className="nx-btn nx-btn-primary"
          onClick={() => void onAckPending()}
          data-testid="alerts-pending-ack"
        >
          {t.alertsPendingAck}
        </button>
      </NxModal>
    </section>
  );
}

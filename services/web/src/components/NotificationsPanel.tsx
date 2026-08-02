"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { NxModal } from "@/components/NxModal";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  enqueueNotification,
  fetchNotificationDelivered,
  fetchNotificationOutbox,
  type NotificationDeliveredRow,
  type NotificationOutboxRow,
} from "@/lib/api";

export function NotificationsPanel() {
  const { t } = usePrefs();
  const [rows, setRows] = useState<NotificationOutboxRow[]>([]);
  const [delivered, setDelivered] = useState<NotificationDeliveredRow[]>([]);
  const [sink, setSink] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [rabbit, setRabbit] = useState(false);
  const [channel, setChannel] = useState<"email" | "sms" | "push">("email");
  const [template, setTemplate] = useState("ops_manual");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertRow, setAlertRow] = useState<NotificationDeliveredRow | null>(
    null,
  );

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

  useEffect(() => {
    void reload();
  }, [reload]);

  async function onEnqueue(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setNotice(null);
    try {
      const row = await enqueueNotification({
        channel,
        template: template.trim() || "ops_manual",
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
        <label className="nx-field">
          <span>{t.notificationsChannel}</span>
          <select
            className="nx-select"
            value={channel}
            onChange={(e) =>
              setChannel(e.target.value as "email" | "sms" | "push")
            }
            data-testid="notifications-channel"
          >
            <option value="email">email</option>
            <option value="sms">sms</option>
            <option value="push">push</option>
          </select>
        </label>
        <label className="nx-field">
          <span>{t.notificationsTemplate}</span>
          <input
            className="nx-input-plain"
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
            data-testid="notifications-template"
          />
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
                {row.channel} · {row.template}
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
                {row.channel} · {row.template}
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
            {alertRow.channel} · {alertRow.template} ·{" "}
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
    </section>
  );
}

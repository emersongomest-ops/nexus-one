"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  enqueueNotification,
  fetchChatMessages,
  fetchMe,
  fetchMemberships,
  fetchNotificationOutbox,
  sendChatMessage,
  type ChatMessage,
  type MembershipRow,
  type NotificationOutboxRow,
} from "@/lib/api";

export function NotificationsPanel() {
  const { t } = usePrefs();
  const [rows, setRows] = useState<NotificationOutboxRow[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [rabbit, setRabbit] = useState(false);
  const [channel, setChannel] = useState<"email" | "sms" | "push">("email");
  const [template, setTemplate] = useState("ops_manual");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const [meId, setMeId] = useState<number | null>(null);
  const [members, setMembers] = useState<MembershipRow[]>([]);
  const [peerId, setPeerId] = useState<string>("");
  const [chatBody, setChatBody] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatPending, setChatPending] = useState(false);

  const reloadOutbox = useCallback(async () => {
    try {
      const res = await fetchNotificationOutbox();
      setRows(res.data);
      setCounts(res.counts);
      setRabbit(res.rabbitmq_connected);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.notificationsLoadFail);
    }
  }, [t]);

  const reloadPeers = useCallback(async () => {
    try {
      const [me, list] = await Promise.all([fetchMe(), fetchMemberships()]);
      setMeId(me.user_id);
      const others = list.filter(
        (m) => m.user_id !== me.user_id && m.status === "active",
      );
      setMembers(others);
      setPeerId((prev) => {
        if (prev && others.some((m) => String(m.user_id) === prev)) return prev;
        return others[0] ? String(others[0].user_id) : "";
      });
    } catch {
      /* membership may 403 for non-admin — chat still usable if peer known */
    }
  }, []);

  const reloadChat = useCallback(async () => {
    if (!peerId) {
      setMessages([]);
      return;
    }
    try {
      const res = await fetchChatMessages(peerId);
      setMessages(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.chatLoadFail);
    }
  }, [peerId, t]);

  useEffect(() => {
    void reloadOutbox();
    void reloadPeers();
  }, [reloadOutbox, reloadPeers]);

  useEffect(() => {
    void reloadChat();
    const timer = window.setInterval(() => void reloadChat(), 4000);
    return () => window.clearInterval(timer);
  }, [reloadChat]);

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
      await reloadOutbox();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.notificationsEnqueueFail);
    } finally {
      setPending(false);
    }
  }

  async function onSendChat(e: FormEvent) {
    e.preventDefault();
    if (!peerId || !chatBody.trim()) return;
    setChatPending(true);
    setNotice(null);
    try {
      const res = await sendChatMessage({
        toUserId: peerId,
        body: chatBody.trim(),
      });
      setChatBody("");
      setNotice(
        t.chatSendOk
          .replace("{id}", (res.notification.id || res.message.id).slice(0, 8))
          .replace("{status}", res.notification.status || "pending"),
      );
      await Promise.all([reloadChat(), reloadOutbox()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.chatSendFail);
    } finally {
      setChatPending(false);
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
        <p className="nx-lede nx-lede--soft">{t.chatLede}</p>
        {members.length === 0 ? (
          <p className="nx-lede nx-lede--soft" data-testid="chat-need-peer">
            {t.chatNeedPeer}
          </p>
        ) : (
          <form className="nx-account-form" onSubmit={(e) => void onSendChat(e)}>
            <label className="nx-field">
              <span>{t.chatPeer}</span>
              <select
                className="nx-select"
                value={peerId}
                onChange={(e) => setPeerId(e.target.value)}
                data-testid="chat-peer"
              >
                {members.map((m) => (
                  <option key={m.id} value={String(m.user_id)}>
                    {(m.name || m.email || `user ${m.user_id}`) +
                      ` (#${m.user_id})`}
                  </option>
                ))}
              </select>
            </label>
            <ul className="nx-list" data-testid="chat-thread">
              {messages.length === 0 ? (
                <li className="nx-lede nx-lede--soft">{t.chatEmpty}</li>
              ) : (
                messages.map((msg) => {
                  const mine = meId != null && String(msg.from_user_id) === String(meId);
                  return (
                    <li
                      key={msg.id}
                      className="nx-list__item"
                      data-mine={mine ? "true" : "false"}
                    >
                      <strong>
                        {mine ? t.chatYou : t.chatThem} ·{" "}
                        {new Date(msg.created_at).toLocaleTimeString()}
                      </strong>
                      <p className="nx-lede">{msg.body}</p>
                      {msg.outbox_id ? (
                        <p className="nx-lede nx-lede--soft">
                          push {msg.outbox_id.slice(0, 8)}
                        </p>
                      ) : null}
                    </li>
                  );
                })
              )}
            </ul>
            <label className="nx-field">
              <span>{t.chatMessage}</span>
              <textarea
                className="nx-input-plain"
                required
                rows={3}
                maxLength={2000}
                value={chatBody}
                onChange={(e) => setChatBody(e.target.value)}
                placeholder={t.chatPlaceholder}
                data-testid="chat-body"
              />
            </label>
            <button
              type="submit"
              className="nx-btn nx-btn-primary"
              disabled={chatPending || !peerId}
              data-testid="chat-send"
            >
              {chatPending ? t.chatSending : t.chatSend}
            </button>
          </form>
        )}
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
    </section>
  );
}

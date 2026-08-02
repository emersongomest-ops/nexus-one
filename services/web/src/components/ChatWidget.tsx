"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  canManageTenant,
  fetchChatDirectory,
  fetchChatInbox,
  fetchChatMessages,
  fetchMe,
  fetchPresence,
  sendChatMessage,
  sendPresenceHeartbeat,
  type ChatMessage,
  type DirectoryPerson,
  type PresenceStatus,
} from "@/lib/api";
import { createEchoClient, userChatChannel } from "@/lib/echo";
import { getAccessToken, getTenantId } from "@/lib/session";
import type Echo from "laravel-echo";

type Audience = "direct" | "tenant" | "role" | "tag" | "system";

const CHAT_TAG_OPTIONS = [
  "support",
  "billing",
  "ops",
  "vip",
  "engineering",
] as const;
type View = "inbox" | "thread";

function statusLabel(
  status: PresenceStatus,
  t: {
    presenceAvailable: string;
    presenceBusy: string;
    presenceAway: string;
    presenceUnavailable: string;
  },
): string {
  switch (status) {
    case "available":
      return t.presenceAvailable;
    case "busy":
      return t.presenceBusy;
    case "away":
      return t.presenceAway;
    default:
      return t.presenceUnavailable;
  }
}

export function ChatWidget() {
  const { t } = usePrefs();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("inbox");
  const [meId, setMeId] = useState<number | null>(null);
  const [role, setRole] = useState<string>("member");
  const [people, setPeople] = useState<DirectoryPerson[]>([]);
  const [presence, setPresence] = useState<Record<string, PresenceStatus>>({});
  const [peerId, setPeerId] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [badge, setBadge] = useState<string | null>(null);
  const [audience, setAudience] = useState<Audience>("direct");
  const [groupRole, setGroupRole] = useState<"owner" | "admin" | "member" | "agent">(
    "member",
  );
  const [groupTag, setGroupTag] = useState<(typeof CHAT_TAG_OPTIONS)[number]>(
    "support",
  );
  const [preferredStatus, setPreferredStatus] = useState<
    "available" | "busy" | "away" | "unavailable"
  >("available");
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [myStatus, setMyStatus] = useState<PresenceStatus>("unavailable");
  const [meLabel, setMeLabel] = useState("N");
  const threadRef = useRef<HTMLUListElement | null>(null);
  const statusMenuRef = useRef<HTMLDivElement | null>(null);
  const lastActivityRef = useRef(Date.now());
  const isSuper = canManageTenant() || canManageTenant(role);

  const bumpActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchMe()
      .then((me) => {
        if (cancelled) return;
        setMeId(me.user_id);
        setRole(String(me.role ?? "member"));
        setMeLabel((me.name || me.email || "N").slice(0, 1).toUpperCase());
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const reloadInbox = useCallback(async () => {
    try {
      const inbox = await fetchChatInbox();
      setBadge(inbox.badge);
    } catch {
      /* ignore badge errors */
    }
  }, []);

  const reloadDirectory = useCallback(async () => {
    try {
      const me = await fetchMe();
      setMeId(me.user_id);
      setRole(String(me.role ?? "member"));
      setMeLabel((me.name || me.email || "N").slice(0, 1).toUpperCase());
      let list: DirectoryPerson[] = [];
      if (canManageTenant()) {
        try {
          list = await fetchChatDirectory("platform");
        } catch {
          list = await fetchChatDirectory("tenant");
        }
      } else {
        list = await fetchChatDirectory("tenant");
      }
      const others = list.filter((p) => p.user_id !== me.user_id);
      const seen = new Set<string>();
      const unique = others.filter((p) => {
        const id = String(p.user_id);
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
      setPeople(unique);
      setPeerId((prev) => {
        if (prev && unique.some((p) => String(p.user_id) === prev)) return prev;
        return unique[0] ? String(unique[0].user_id) : "";
      });
      const ids = unique.map((p) => p.user_id);
      if (ids.length) {
        const rows = await fetchPresence(ids);
        const map: Record<string, PresenceStatus> = {};
        for (const row of rows) map[row.user_id] = row.status;
        setPresence(map);
      }
    } catch {
      setPeople([]);
    }
  }, []);

  const reloadChat = useCallback(async () => {
    if (!peerId || audience !== "direct") {
      if (audience !== "direct") setMessages([]);
      return;
    }
    try {
      const res = await fetchChatMessages(peerId);
      setMessages(res.data);
      setError(null);
      await reloadInbox();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.chatLoadFail);
    }
  }, [peerId, audience, reloadInbox, t]);

  useEffect(() => {
    const onMove = () => bumpActivity();
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("keydown", onMove);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("keydown", onMove);
    };
  }, [bumpActivity]);

  useEffect(() => {
    const tick = async () => {
      // Ausente automático = sem cursor/teclado há mais de 10 min (quando preferred=available).
      const activity = Date.now() - lastActivityRef.current < 10 * 60_000;
      try {
        const res = await sendPresenceHeartbeat({
          activity,
          preferredStatus,
        });
        setMyStatus(res.status);
        if (
          res.preferred_status === "available" ||
          res.preferred_status === "busy" ||
          res.preferred_status === "away" ||
          res.preferred_status === "unavailable"
        ) {
          setPreferredStatus(res.preferred_status);
        }
      } catch {
        /* heartbeat best-effort */
      }
      await reloadInbox();
    };
    void tick();
    const timer = window.setInterval(() => void tick(), 25_000);
    return () => window.clearInterval(timer);
  }, [preferredStatus, reloadInbox]);

  useEffect(() => {
    if (!statusMenuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!statusMenuRef.current?.contains(e.target as Node)) {
        setStatusMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setStatusMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [statusMenuOpen]);

  async function chooseStatus(
    next: "available" | "busy" | "away" | "unavailable",
  ) {
    setPreferredStatus(next);
    setStatusMenuOpen(false);
    bumpActivity();
    try {
      const res = await sendPresenceHeartbeat({
        activity: true,
        preferredStatus: next,
      });
      setMyStatus(res.status);
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    if (!open) return;
    void reloadDirectory();
    const timer = window.setInterval(() => void reloadDirectory(), 30_000);
    return () => window.clearInterval(timer);
  }, [open, reloadDirectory]);

  /** ADR-NX-028: multi-device DM sync via private user room. */
  useEffect(() => {
    if (meId == null) return;
    const token = getAccessToken();
    const tenantId = getTenantId();
    if (!token || !tenantId || !process.env.NEXT_PUBLIC_REVERB_KEY) return;

    let echo: Echo<"reverb"> | null = null;
    const channelName = userChatChannel(tenantId, meId);
    try {
      echo = createEchoClient({ accessToken: token, tenantId });
      const channel = echo.private(channelName);
      channel.listen(".chat.dm", (payload: {
        message?: {
          from_user_id?: string;
          to_user_id?: string;
        };
      }) => {
        const msg = payload.message;
        void reloadInbox();
        if (!msg || audience !== "direct" || view !== "thread") return;
        const peer = peerId;
        if (
          peer &&
          (String(msg.from_user_id) === peer || String(msg.to_user_id) === peer)
        ) {
          void reloadChat();
        }
      });
    } catch {
      /* Reverb optional in lab */
    }

    return () => {
      try {
        echo?.leave(channelName);
        echo?.disconnect();
      } catch {
        /* ignore */
      }
    };
  }, [meId, peerId, audience, view, reloadInbox, reloadChat]);

  useEffect(() => {
    if (!open || view !== "thread") return;
    void reloadChat();
    const timer = window.setInterval(() => void reloadChat(), 3500);
    return () => window.clearInterval(timer);
  }, [open, view, reloadChat]);

  useEffect(() => {
    const el = threadRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, open, view]);

  async function onSend(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    if (audience === "direct" && !peerId) return;
    setPending(true);
    try {
      await sendChatMessage({
        toUserId: audience === "direct" ? peerId : undefined,
        body: body.trim(),
        audience,
        role: audience === "role" ? groupRole : undefined,
        tag: audience === "tag" ? groupTag : undefined,
      });
      setBody("");
      if (audience === "direct") await reloadChat();
      else {
        setError(null);
        setView("inbox");
        await reloadInbox();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.chatSendFail);
    } finally {
      setPending(false);
    }
  }

  const peer = people.find((m) => String(m.user_id) === peerId);
  const peerStatus = presence[peerId] ?? "unavailable";

  return (
    <div className="nx-chat-widget" data-testid="chat-widget">
      {open ? (
        <div
          className="nx-chat-panel"
          id="chat-panel"
          role="dialog"
          aria-label={t.chatTitle}
          data-testid="chat-panel"
        >
          <header className="nx-chat-panel__head">
            <div className="nx-chat-panel__who">
              <div className="nx-chat-status-wrap" ref={statusMenuRef}>
                {view === "inbox" ? (
                  <button
                    type="button"
                    className="nx-chat-panel__avatar nx-chat-panel__avatar--btn"
                    data-status={myStatus}
                    data-testid="chat-status-avatar"
                    aria-label={t.presencePickStatus}
                    aria-haspopup="menu"
                    aria-expanded={statusMenuOpen}
                    onClick={() => setStatusMenuOpen((v) => !v)}
                  >
                    {meLabel}
                  </button>
                ) : (
                  <span
                    className="nx-chat-panel__avatar"
                    data-status={peerStatus}
                    aria-hidden
                  >
                    {(peer?.name ?? peer?.email ?? "N").slice(0, 1).toUpperCase()}
                  </span>
                )}
                {statusMenuOpen && view === "inbox" ? (
                  <ul
                    className="nx-chat-status-menu"
                    role="menu"
                    data-testid="chat-status-menu"
                  >
                    {(
                      [
                        ["available", t.presenceAvailable],
                        ["busy", t.presenceBusy],
                        ["away", t.presenceAway],
                        ["unavailable", t.presenceUnavailable],
                      ] as const
                    ).map(([value, label]) => (
                      <li key={value} role="none">
                        <button
                          type="button"
                          role="menuitemradio"
                          aria-checked={preferredStatus === value}
                          className="nx-chat-status-menu__item"
                          data-status={value}
                          data-active={preferredStatus === value ? "true" : "false"}
                          data-testid={`chat-status-${value}`}
                          onClick={() => void chooseStatus(value)}
                        >
                          <span className="nx-presence" data-status={value} />
                          {label}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <div>
                <strong>
                  {view === "thread"
                    ? (peer?.name ?? peer?.email ?? t.chatTitle)
                    : t.chatInbox}
                </strong>
                <p>
                  {view === "thread"
                    ? statusLabel(peerStatus, t)
                    : statusLabel(myStatus, t)}
                </p>
              </div>
            </div>
            <div className="nx-chat-panel__head-actions">
              {view === "thread" ? (
                <button
                  type="button"
                  className="nx-chat-panel__close"
                  onClick={() => setView("inbox")}
                  aria-label={t.chatInbox}
                >
                  ←
                </button>
              ) : null}
              <button
                type="button"
                className="nx-chat-panel__close"
                aria-label={t.chatClose}
                data-testid="chat-close"
                onClick={() => setOpen(false)}
              >
                ×
              </button>
            </div>
          </header>

          <div className="nx-chat-toolbar">
            <select
              className="nx-chat-toolbar__audience"
              value={audience}
              onChange={(e) => setAudience(e.target.value as Audience)}
              data-testid="chat-audience"
            >
              <option value="direct">{t.chatAudienceDirect}</option>
              <option value="tenant">{t.chatAudienceTenant}</option>
              {isSuper ? (
                <>
                  <option value="role">{t.chatAudienceRole}</option>
                  <option value="tag">{t.chatAudienceTag}</option>
                  <option value="system">{t.chatAudienceSystem}</option>
                </>
              ) : null}
            </select>
            {audience === "role" ? (
              <select
                className="nx-chat-toolbar__audience"
                value={groupRole}
                onChange={(e) =>
                  setGroupRole(e.target.value as typeof groupRole)
                }
                data-testid="chat-group-role"
              >
                <option value="owner">{t.roleOwner}</option>
                <option value="admin">{t.roleAdmin}</option>
                <option value="member">{t.roleMember}</option>
                <option value="agent">{t.roleAgent}</option>
              </select>
            ) : null}
            {audience === "tag" ? (
              <select
                className="nx-chat-toolbar__audience"
                value={groupTag}
                onChange={(e) =>
                  setGroupTag(e.target.value as typeof groupTag)
                }
                data-testid="chat-group-tag"
                aria-label={t.chatAudienceTag}
              >
                {CHAT_TAG_OPTIONS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            ) : null}
          </div>

          {error ? (
            <p className="nx-chat-panel__error" role="alert">
              {error}
            </p>
          ) : null}

          {people.length === 0 && audience === "direct" ? (
            <p className="nx-chat-panel__empty" data-testid="chat-need-peer">
              {t.chatNeedPeer}
            </p>
          ) : view === "inbox" && audience === "direct" ? (
            <ul className="nx-chat-inbox" data-testid="chat-inbox">
              {people.map((p) => {
                const id = String(p.user_id);
                const st = presence[id] ?? "unavailable";
                return (
                  <li key={`${id}-${p.tenant_id ?? ""}`}>
                    <button
                      type="button"
                      className="nx-chat-inbox__row"
                      onClick={() => {
                        setPeerId(id);
                        setAudience("direct");
                        setView("thread");
                      }}
                    >
                      <span className="nx-presence" data-status={st} />
                      <span className="nx-chat-inbox__meta">
                        <strong>{p.name ?? p.email ?? `#${p.user_id}`}</strong>
                        <em>
                          {p.tenant_name ? `${p.tenant_name} · ` : ""}
                          {statusLabel(st, t)}
                        </em>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <>
              {audience === "direct" ? (
                <ul
                  className="nx-chat-thread"
                  ref={threadRef}
                  data-testid="chat-thread"
                >
                  {messages.length === 0 ? (
                    <li className="nx-chat-empty">{t.chatEmptyOffline}</li>
                  ) : (
                    messages.map((msg) => {
                      const mine =
                        meId != null &&
                        String(msg.from_user_id) === String(meId);
                      return (
                        <li
                          key={msg.id}
                          className="nx-chat-bubble"
                          data-mine={mine ? "true" : "false"}
                        >
                          <p>{msg.body}</p>
                          <time>
                            {new Date(msg.created_at).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                            {msg.outbox_id ? " · push" : ""}
                          </time>
                        </li>
                      );
                    })
                  )}
                </ul>
              ) : (
                <p className="nx-chat-panel__empty">{t.chatBroadcastHint}</p>
              )}

              <form
                className="nx-chat-composer"
                onSubmit={(e) => void onSend(e)}
                data-testid="chat-composer"
              >
                <textarea
                  className="nx-chat-composer__input"
                  required
                  rows={1}
                  maxLength={2000}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={t.chatPlaceholder}
                  data-testid="chat-body"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                />
                <button
                  type="submit"
                  className="nx-chat-composer__send"
                  disabled={pending || (audience === "direct" && !peerId)}
                  data-testid="chat-send"
                  aria-label={t.chatSend}
                >
                  {pending ? "…" : "➤"}
                </button>
              </form>
            </>
          )}
        </div>
      ) : null}

      <button
        type="button"
        className="nx-chat-fab"
        data-open={open ? "true" : "false"}
        data-testid="chat-fab"
        aria-expanded={open}
        aria-controls="chat-panel"
        aria-label={open ? t.chatClose : t.chatFab}
        onClick={() => {
          setOpen((v) => !v);
          if (!open) setView("inbox");
        }}
      >
        {badge != null ? (
          <span
            className="nx-chat-fab__badge"
            data-testid="chat-badge"
            data-alert={badge === "alert" ? "true" : "false"}
            aria-label={
              badge === "alert" ? t.chatFab : `${badge} ${t.chatInbox}`
            }
          >
            {badge === "alert" ? null : badge}
          </span>
        ) : null}
        {open ? (
          <span aria-hidden>×</span>
        ) : (
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden>
            <path
              fill="currentColor"
              d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2Zm2 4v2h12V8H6Zm0 4v2h8v-2H6Z"
            />
          </svg>
        )}
      </button>
    </div>
  );
}

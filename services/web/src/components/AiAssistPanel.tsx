"use client";

import {
  FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  canUseAiAssist,
  completeAiStream,
  createAiConversation,
  deleteAiConversation,
  fetchAiPrompts,
  fetchMe,
  getAiConversation,
  importAiConversations,
  listAiConversations,
  patchAiConversation,
  type AiCitation,
  type AiConversation,
  type AiPromptMeta,
} from "@/lib/api";
import { createEchoClient, conversationChannel } from "@/lib/echo";
import { getAccessToken, getTenantId } from "@/lib/session";
import type Echo from "laravel-echo";

type AiRole = "user" | "assistant";

type AiMessage = {
  id: string;
  role: AiRole;
  content: string;
  citations?: AiCitation[];
  confidence?: number;
  hallucinationRisk?: number;
  toolsUsed?: number;
  /** LIVE4-03 — true when the AI Gateway answered via the stub provider (no OPENROUTER_API_KEY). */
  stub?: boolean;
  createdAt: number;
};

type AiThread = {
  id: string;
  title: string;
  promptId: string;
  messages: AiMessage[];
  updatedAt: number;
  titleManual?: boolean;
};

function storageKey(tenantId: string, userId: number): string {
  return `nx.ai.threads.${tenantId}.${userId}`;
}

function migratedKey(tenantId: string, userId: number): string {
  return `nx.ai.threads.migrated.${tenantId}.${userId}`;
}

function loadLegacyThreads(tenantId: string, userId: number): AiThread[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey(tenantId, userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AiThread[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function clearLegacyThreads(tenantId: string, userId: number) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(storageKey(tenantId, userId));
    window.localStorage.setItem(migratedKey(tenantId, userId), "1");
  } catch {
    /* ignore */
  }
}

function alreadyMigrated(tenantId: string, userId: number): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(migratedKey(tenantId, userId)) === "1";
  } catch {
    return false;
  }
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `ai-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function titleFromPrompt(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const sentence = clean.split(/(?<=[.!?])\s+/)[0] ?? clean;
  const line = sentence.split(/\n/)[0]?.trim() || sentence;
  const max = 56;
  if (line.length <= max) return line.replace(/[.!?]+$/, "") || line;
  const slice = line.slice(0, max);
  const cut = slice.lastIndexOf(" ");
  const base = (cut > 24 ? slice.slice(0, cut) : slice).trim();
  return `${base}…`;
}

function displayTitle(thread: AiThread, untitled: string): string {
  if (thread.title.trim()) return thread.title.trim();
  const firstUser = thread.messages.find((m) => m.role === "user");
  if (firstUser) return titleFromPrompt(firstUser.content) || untitled;
  return untitled;
}

function fromApi(row: AiConversation): AiThread {
  return {
    id: row.id,
    title: row.title ?? "",
    promptId: row.prompt_id || "nx.generic.assist",
    titleManual: Boolean(row.title_manual),
    updatedAt: row.updated_at ?? Date.now(),
    messages: (row.messages ?? []).map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      createdAt: m.created_at,
    })),
  };
}

export function AiAssistPanel() {
  const { t, locale } = usePrefs();
  const allowed = canUseAiAssist();
  const [prompts, setPrompts] = useState<AiPromptMeta[]>([]);
  const [threads, setThreads] = useState<AiThread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [citeOpen, setCiteOpen] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const localStreamIdRef = useRef<string | null>(null);
  const remoteAssistantIdRef = useRef<string | null>(null);

  const active = useMemo(
    () => threads.find((row) => row.id === activeId) ?? null,
    [threads, activeId],
  );

  /** ADR-NX-027: mirror remote stream on conversation presence room (ignore own stream_id). */
  useEffect(() => {
    if (!allowed || !activeId) return;
    const token = getAccessToken();
    const tenantId = getTenantId();
    if (!token || !tenantId || !process.env.NEXT_PUBLIC_REVERB_KEY) return;

    let echo: Echo<"reverb"> | null = null;
    const channelName = conversationChannel(tenantId, activeId);
    try {
      echo = createEchoClient({ accessToken: token, tenantId });
      const channel = echo.join(channelName);
      channel.listen(".conversation.ai", (payload: {
        phase?: string;
        stream_id?: string;
        text?: string;
        answer?: string;
        title?: string;
        conversation_id?: string;
      }) => {
        if (
          payload.stream_id &&
          localStreamIdRef.current &&
          payload.stream_id === localStreamIdRef.current
        ) {
          return;
        }
        const convId = payload.conversation_id || activeId;
        if (payload.phase === "token" && typeof payload.text === "string") {
          if (!remoteAssistantIdRef.current) {
            remoteAssistantIdRef.current = newId();
          }
          const assistantId = remoteAssistantIdRef.current;
          setThreads((prev) => {
            const existing = prev.find((row) => row.id === convId);
            if (!existing) return prev;
            const msgs = [...existing.messages];
            const last = msgs[msgs.length - 1];
            if (last?.role === "assistant" && last.id === assistantId) {
              msgs[msgs.length - 1] = {
                ...last,
                content: last.content + payload.text,
              };
            } else {
              msgs.push({
                id: assistantId,
                role: "assistant",
                content: payload.text!,
                createdAt: Date.now(),
              });
            }
            const next: AiThread = {
              ...existing,
              messages: msgs,
              updatedAt: Date.now(),
              title: payload.title?.trim() || existing.title,
            };
            return [next, ...prev.filter((row) => row.id !== existing.id)];
          });
        }
        if (payload.phase === "done") {
          remoteAssistantIdRef.current = null;
          void getAiConversation(convId)
            .then((row) => {
              const mapped = fromApi(row);
              setThreads((prev) => [
                mapped,
                ...prev.filter((r) => r.id !== mapped.id),
              ]);
            })
            .catch(() => undefined);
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
  }, [allowed, activeId]);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    (async () => {
      try {
        const me = await fetchMe();
        if (cancelled) return;
        const tid = getTenantId() ?? me.tenant_id;

        if (!alreadyMigrated(tid, me.user_id)) {
          const legacy = loadLegacyThreads(tid, me.user_id);
          if (legacy.length > 0) {
            try {
              await importAiConversations(
                legacy.map((row) => ({
                  id: row.id,
                  title: row.title,
                  prompt_id: row.promptId,
                  title_manual: Boolean(row.titleManual),
                  messages: row.messages.map((m) => ({
                    id: m.id,
                    role: m.role,
                    content: m.content,
                    created_at: m.createdAt,
                  })),
                })),
              );
              clearLegacyThreads(tid, me.user_id);
            } catch {
              /* keep legacy for next load */
            }
          } else {
            clearLegacyThreads(tid, me.user_id);
          }
        }

        const remote = await listAiConversations({ includeMessages: true });
        if (cancelled) return;
        if (remote.length > 0) {
          const mapped = remote.map(fromApi);
          setThreads(mapped);
          setActiveId(mapped[0].id);
        } else {
          const created = await createAiConversation({
            promptId: "nx.generic.assist",
          });
          if (cancelled) return;
          const mapped = fromApi(created);
          setThreads([mapped]);
          setActiveId(mapped.id);
        }
      } catch {
        if (cancelled) return;
        setError(t.aiLoadFail);
        setThreads([]);
        setActiveId(null);
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [allowed, t.aiLoadFail]);

  useEffect(() => {
    if (!allowed) return;
    (async () => {
      try {
        const list = await fetchAiPrompts();
        setPrompts(list);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : t.aiLoadFail);
      }
    })();
  }, [allowed, t]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [active?.messages.length, pending, activeId]);

  useEffect(() => {
    if (!renamingId) return;
    renameInputRef.current?.focus();
    renameInputRef.current?.select();
  }, [renamingId]);

  async function startNewChat() {
    const promptId = active?.promptId ?? "nx.generic.assist";
    try {
      const created = await createAiConversation({ promptId });
      const mapped = fromApi(created);
      setThreads((prev) => [mapped, ...prev]);
      setActiveId(mapped.id);
      setDraft("");
      setError(null);
      setRenamingId(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.aiRunFail);
    }
  }

  function beginRename(thread: AiThread) {
    setRenamingId(thread.id);
    setRenameDraft(displayTitle(thread, t.aiUntitled));
  }

  async function commitRename() {
    if (!renamingId) return;
    const nextTitle = renameDraft.replace(/\s+/g, " ").trim();
    const current = threads.find((r) => r.id === renamingId);
    const title =
      nextTitle ||
      (current ? displayTitle(current, t.aiUntitled) : t.aiUntitled);
    const id = renamingId;
    setRenamingId(null);
    try {
      const updated = await patchAiConversation(id, { title });
      setThreads((prev) =>
        prev.map((row) =>
          row.id === id
            ? {
                ...row,
                title: updated.title || title,
                titleManual: true,
                updatedAt: updated.updated_at ?? Date.now(),
              }
            : row,
        ),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.aiRunFail);
    }
  }

  function cancelRename() {
    setRenamingId(null);
    setRenameDraft("");
  }

  async function deleteThread(id: string) {
    if (renamingId === id) cancelRename();
    try {
      await deleteAiConversation(id);
      const next = threads.filter((row) => row.id !== id);
      if (next.length === 0) {
        const created = await createAiConversation({
          promptId: active?.promptId ?? "nx.generic.assist",
        });
        const mapped = fromApi(created);
        setThreads([mapped]);
        setActiveId(mapped.id);
        return;
      }
      setThreads(next);
      if (activeId === id) setActiveId(next[0].id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.aiRunFail);
    }
  }

  async function setMode(promptId: string) {
    if (!active) return;
    try {
      await patchAiConversation(active.id, { promptId });
      setThreads((prev) =>
        prev.map((row) =>
          row.id === active.id
            ? { ...row, promptId, updatedAt: Date.now() }
            : row,
        ),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.aiRunFail);
    }
  }

  async function onSend(e?: FormEvent) {
    e?.preventDefault();
    if (!allowed || !active || !draft.trim() || pending) return;
    const text = draft.trim();
    const userMsg: AiMessage = {
      id: newId(),
      role: "user",
      content: text,
      createdAt: Date.now(),
    };
    const prior = [...active.messages, userMsg];
    const autoTitle = titleFromPrompt(text);
    const titled =
      active.titleManual || active.title.trim()
        ? active.title
        : autoTitle || t.aiUntitled;
    let working: AiThread = {
      ...active,
      title: titled,
      titleManual: Boolean(active.titleManual),
      messages: prior,
      updatedAt: Date.now(),
    };
    setThreads((prev) => [
      working,
      ...prev.filter((row) => row.id !== working.id),
    ]);
    setDraft("");
    setPending(true);
    setError(null);
    const assistantId = newId();
    try {
      const completion = await completeAiStream(
        {
          prompt: text,
          promptId: working.promptId,
          locale,
          conversationId: working.id,
        },
        {
          onMeta: (meta) => {
            if (meta.stream_id) localStreamIdRef.current = meta.stream_id;
            if (meta.title) {
              setThreads((prev) =>
                prev.map((row) =>
                  row.id === working.id || row.id === meta.conversation_id
                    ? { ...row, title: meta.title || row.title }
                    : row,
                ),
              );
            }
          },
          onToken: (token) => {
            setThreads((prev) => {
              const existing = prev.find(
                (row) => row.id === working.id || row.id === active.id,
              );
              if (!existing) return prev;
              const msgs = [...existing.messages];
              const last = msgs[msgs.length - 1];
              if (last?.role === "assistant" && last.id === assistantId) {
                msgs[msgs.length - 1] = {
                  ...last,
                  content: last.content + token,
                };
              } else {
                msgs.push({
                  id: assistantId,
                  role: "assistant",
                  content: token,
                  createdAt: Date.now(),
                });
              }
              const next: AiThread = {
                ...existing,
                messages: msgs,
                updatedAt: Date.now(),
              };
              return [
                next,
                ...prev.filter((row) => row.id !== existing.id),
              ];
            });
          },
        },
      );
      const conversationId = completion.conversation_id ?? working.id;
      const assistantMsg: AiMessage = {
        id: completion.id ?? assistantId,
        role: "assistant",
        content: completion.answer,
        citations: completion.citations ?? [],
        confidence: completion.confidence ?? completion.eval?.confidence,
        hallucinationRisk: completion.eval?.hallucination_risk,
        toolsUsed: completion.eval?.tools_used,
        stub: completion.stub ?? completion.provider === "stub",
        createdAt: Date.now(),
      };
      working = {
        ...working,
        id: conversationId,
        title: completion.title?.trim() || working.title,
        messages: [...prior, assistantMsg],
        updatedAt: Date.now(),
      };
      setThreads((prev) => [
        working,
        ...prev.filter(
          (row) => row.id !== active.id && row.id !== conversationId,
        ),
      ]);
      setActiveId(conversationId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.aiRunFail);
    } finally {
      localStreamIdRef.current = null;
      setPending(false);
    }
  }

  if (!allowed) {
    return (
      <section data-testid="ai-panel">
        <div className="nx-dash-head">
          <div>
            <p className="nx-dash-badge">{t.navAi}</p>
            <h1>{t.aiTitle}</h1>
            <p className="nx-lede">{t.aiForbidden}</p>
            <p className="nx-lede nx-lede--soft" data-testid="panel-role-note">
              {t.aiScopeNote}
            </p>
          </div>
        </div>
      </section>
    );
  }

  const sorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = [...threads].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return list;
    return list.filter((row) => {
      if ((row.title || "").toLowerCase().includes(q)) return true;
      if (row.promptId.toLowerCase().includes(q)) return true;
      return row.messages.some((m) => m.content.toLowerCase().includes(q));
    });
  }, [threads, search]);

  return (
    <section
      className="nx-ai-shell"
      data-testid="ai-panel"
      data-hydrated={hydrated ? "true" : "false"}
    >
      <aside className="nx-ai-side" aria-label={t.aiConversations}>
        <div className="nx-ai-side__head">
          <strong>{t.aiTitle}</strong>
          <button
            type="button"
            className="nx-btn nx-btn-primary nx-ai-side__new"
            data-testid="ai-new-chat"
            onClick={() => void startNewChat()}
          >
            {t.aiNewChat}
          </button>
          <label className="nx-ai-side__search">
            <span className="nx-sr-only">{t.aiSearch}</span>
            <input
              type="search"
              className="nx-ai-side__search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.aiSearchPlaceholder}
              data-testid="ai-search"
              autoComplete="off"
            />
          </label>
        </div>
        <ul className="nx-ai-side__list">
          {threads.length === 0 ? (
            <li className="nx-ai-side__empty">{t.aiConversationsEmpty}</li>
          ) : sorted.length === 0 ? (
            <li className="nx-ai-side__empty" data-testid="ai-search-empty">
              {t.aiSearchEmpty}
            </li>
          ) : (
            sorted.map((row) => (
              <li key={row.id}>
                {renamingId === row.id ? (
                  <input
                    ref={renameInputRef}
                    className="nx-ai-side__rename"
                    value={renameDraft}
                    maxLength={80}
                    aria-label={t.aiRename}
                    data-testid={`ai-rename-${row.id}`}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => void commitRename()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void commitRename();
                      }
                      if (e.key === "Escape") {
                        e.preventDefault();
                        cancelRename();
                      }
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className="nx-ai-side__item"
                    data-active={row.id === activeId ? "true" : "false"}
                    data-testid={`ai-thread-${row.id}`}
                    title={t.aiRenameHint}
                    onClick={() => {
                      setActiveId(row.id);
                      setError(null);
                    }}
                    onDoubleClick={(e) => {
                      e.preventDefault();
                      beginRename(row);
                    }}
                  >
                    <span>{displayTitle(row, t.aiUntitled)}</span>
                  </button>
                )}
                <div className="nx-ai-side__actions">
                  {renamingId === row.id ? null : (
                    <button
                      type="button"
                      className="nx-ai-side__ren"
                      aria-label={t.aiRename}
                      data-testid={`ai-rename-btn-${row.id}`}
                      onClick={() => beginRename(row)}
                    >
                      ✎
                    </button>
                  )}
                  <button
                    type="button"
                    className="nx-ai-side__del"
                    aria-label={t.aiDeleteChat}
                    data-testid={`ai-delete-${row.id}`}
                    onClick={() => void deleteThread(row.id)}
                  >
                    ×
                  </button>
                </div>
              </li>
            ))
          )}
        </ul>
      </aside>

      <div className="nx-ai-main">
        <header className="nx-ai-main__bar">
          <div className="nx-ai-main__title">
            <p className="nx-dash-badge">{t.navAi}</p>
            <p className="nx-lede nx-lede--soft" data-testid="panel-role-note">
              {t.aiScopeNote}
            </p>
            <div className="nx-ai-main__title-row">
              <h1 data-testid="ai-title">
                {active && renamingId === active.id
                  ? renameDraft || t.aiEmptyTitle
                  : active
                    ? displayTitle(active, t.aiEmptyTitle)
                    : t.aiEmptyTitle}
              </h1>
              {active ? (
                <button
                  type="button"
                  className="nx-ai-main__rename-btn"
                  aria-label={t.aiRename}
                  title={t.aiRenameHint}
                  data-testid="ai-rename-header-btn"
                  onClick={() => beginRename(active)}
                >
                  ✎
                </button>
              ) : null}
            </div>
          </div>
          <label className="nx-ai-mode">
            <span>{t.aiMode}</span>
            <select
              className="nx-select"
              value={active?.promptId ?? "nx.generic.assist"}
              onChange={(e) => void setMode(e.target.value)}
              data-testid="ai-mode"
            >
              {(prompts.length > 0
                ? prompts
                : [
                    {
                      id: "nx.generic.assist",
                      version: "1",
                      description: "",
                    },
                  ]
              ).map((row) => (
                <option key={row.id} value={row.id}>
                  {row.id}
                </option>
              ))}
            </select>
          </label>
        </header>

        {error ? (
          <p className="nx-error nx-ai-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="nx-ai-thread" data-testid="ai-thread">
          {!active || active.messages.length === 0 ? (
            <div className="nx-ai-empty" data-testid="ai-empty">
              <h2>{t.aiEmptyTitle}</h2>
              <p>{t.aiEmptyLede}</p>
            </div>
          ) : (
            <ul className="nx-ai-bubbles">
              {active.messages.map((msg) => (
                <li
                  key={msg.id}
                  className="nx-ai-bubble"
                  data-role={msg.role}
                  data-testid={`ai-msg-${msg.role}`}
                >
                  <span className="nx-ai-bubble__role-row">
                    <span className="nx-ai-bubble__role">
                      {msg.role === "user" ? t.aiYou : t.aiAssistant}
                    </span>
                    {msg.role === "assistant" && msg.stub ? (
                      <span
                        className="nx-ai-badge--stub"
                        data-testid={`ai-stub-badge-${msg.id}`}
                        title={t.aiStubBadgeHint}
                      >
                        {t.aiStubBadge}
                      </span>
                    ) : null}
                  </span>
                  <div className="nx-ai-bubble__body">{msg.content}</div>
                  {msg.role === "assistant" &&
                  msg.confidence != null ? (
                    <p
                      className="nx-ai-eval"
                      data-testid={`ai-eval-${msg.id}`}
                    >
                      {t.aiEvalMeta
                        .replace(
                          "{confidence}",
                          msg.confidence.toFixed(2),
                        )
                        .replace(
                          "{risk}",
                          (msg.hallucinationRisk ?? 0).toFixed(2),
                        )
                        .replace(
                          "{tools}",
                          String(msg.toolsUsed ?? 0),
                        )}
                    </p>
                  ) : null}
                  {msg.role === "assistant" &&
                  msg.citations &&
                  msg.citations.length > 0 ? (
                    <div className="nx-ai-cites">
                      <button
                        type="button"
                        className="nx-ai-cites__toggle"
                        data-testid={`ai-cites-${msg.id}`}
                        onClick={() =>
                          setCiteOpen((prev) => ({
                            ...prev,
                            [msg.id]: !prev[msg.id],
                          }))
                        }
                      >
                        {citeOpen[msg.id]
                          ? t.aiCitationsHide
                          : t.aiCitationsShow}{" "}
                        ({msg.citations.length})
                      </button>
                      {citeOpen[msg.id] ? (
                        <ul>
                          {msg.citations.map((c, i) => (
                            <li key={`${c.source ?? i}-${i}`}>
                              <strong>
                                {c.title ?? c.source ?? t.ticketsCitationSource}
                              </strong>
                              {c.excerpt ? <p>{c.excerpt}</p> : null}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              ))}
              {pending &&
              !(
                active?.messages.length &&
                active.messages[active.messages.length - 1]?.role ===
                  "assistant"
              ) ? (
                <li
                  className="nx-ai-bubble"
                  data-role="assistant"
                  data-pending="true"
                >
                  <span className="nx-ai-bubble__role">{t.aiAssistant}</span>
                  <div className="nx-ai-bubble__body">{t.aiRunning}</div>
                </li>
              ) : null}
            </ul>
          )}
          <div ref={threadEndRef} />
        </div>

        <form
          className="nx-ai-composer"
          onSubmit={(e) => void onSend(e)}
          data-testid="ai-run-form"
        >
          <textarea
            className="nx-ai-composer__input"
            rows={2}
            maxLength={4000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t.aiPromptPlaceholder}
            data-testid="ai-prompt-body"
            disabled={pending}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void onSend();
              }
            }}
          />
          <button
            type="submit"
            className="nx-btn nx-btn-primary"
            disabled={pending || !draft.trim()}
            data-testid="ai-run"
          >
            {pending ? t.aiRunning : t.aiRun}
          </button>
        </form>
      </div>
    </section>
  );
}

"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  canUseAiAssist,
  completeAi,
  fetchAiPrompts,
  fetchMe,
  type AiCitation,
  type AiPromptMeta,
} from "@/lib/api";
import { getTenantId } from "@/lib/session";

type AiRole = "user" | "assistant";

type AiMessage = {
  id: string;
  role: AiRole;
  content: string;
  citations?: AiCitation[];
  createdAt: number;
};

type AiThread = {
  id: string;
  title: string;
  promptId: string;
  messages: AiMessage[];
  updatedAt: number;
  /** When true, auto-title from first message will not overwrite. */
  titleManual?: boolean;
};

function storageKey(tenantId: string, userId: number): string {
  return `nx.ai.threads.${tenantId}.${userId}`;
}

function loadThreads(tenantId: string, userId: number): AiThread[] {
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

function saveThreads(tenantId: string, userId: number, threads: AiThread[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      storageKey(tenantId, userId),
      JSON.stringify(threads),
    );
  } catch {
    /* quota / private mode */
  }
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `ai-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** ChatGPT-like: first sentence / line, word-bounded truncate. */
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

function emptyThread(promptId: string): AiThread {
  return {
    id: newId(),
    title: "",
    promptId,
    messages: [],
    updatedAt: Date.now(),
    titleManual: false,
  };
}

export function AiAssistPanel() {
  const { t, locale } = usePrefs();
  const allowed = canUseAiAssist();
  const [userId, setUserId] = useState<number | null>(null);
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
  const tenantId = getTenantId();

  const active = useMemo(
    () => threads.find((row) => row.id === activeId) ?? null,
    [threads, activeId],
  );

  const persist = useCallback(
    (next: AiThread[]) => {
      setThreads(next);
      if (tenantId && userId != null) saveThreads(tenantId, userId, next);
    },
    [tenantId, userId],
  );

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    (async () => {
      try {
        const me = await fetchMe();
        if (cancelled) return;
        setUserId(me.user_id);
        const tid = getTenantId() ?? me.tenant_id;
        const stored = loadThreads(tid, me.user_id);
        if (stored.length > 0) {
          const backfilled = stored.map((row) => {
            if (row.title.trim() || row.titleManual) return row;
            const firstUser = row.messages.find((m) => m.role === "user");
            if (!firstUser) return row;
            const auto = titleFromPrompt(firstUser.content);
            return auto
              ? { ...row, title: auto, titleManual: false }
              : row;
          });
          setThreads(backfilled);
          setActiveId(backfilled[0].id);
          saveThreads(tid, me.user_id, backfilled);
        } else {
          const fresh = emptyThread("nx.generic.assist");
          setThreads([fresh]);
          setActiveId(fresh.id);
        }
      } catch {
        const fresh = emptyThread("nx.generic.assist");
        setThreads([fresh]);
        setActiveId(fresh.id);
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [allowed]);

  useEffect(() => {
    if (!allowed) return;
    (async () => {
      try {
        const list = await fetchAiPrompts();
        setPrompts(list);
        setError(null);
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

  function startNewChat() {
    const promptId = active?.promptId ?? "nx.generic.assist";
    const fresh = emptyThread(promptId);
    persist([fresh, ...threads]);
    setActiveId(fresh.id);
    setDraft("");
    setError(null);
    setRenamingId(null);
  }

  function beginRename(thread: AiThread) {
    setRenamingId(thread.id);
    setRenameDraft(displayTitle(thread, t.aiUntitled));
  }

  function commitRename() {
    if (!renamingId) return;
    const nextTitle = renameDraft.replace(/\s+/g, " ").trim();
    persist(
      threads.map((row) =>
        row.id === renamingId
          ? {
              ...row,
              title: nextTitle || displayTitle(row, t.aiUntitled),
              titleManual: true,
              updatedAt: Date.now(),
            }
          : row,
      ),
    );
    setRenamingId(null);
  }

  function cancelRename() {
    setRenamingId(null);
    setRenameDraft("");
  }

  function deleteThread(id: string) {
    if (renamingId === id) cancelRename();
    const next = threads.filter((row) => row.id !== id);
    if (next.length === 0) {
      const fresh = emptyThread(active?.promptId ?? "nx.generic.assist");
      persist([fresh]);
      setActiveId(fresh.id);
      return;
    }
    persist(next);
    if (activeId === id) setActiveId(next[0].id);
  }

  function setMode(promptId: string) {
    if (!active) return;
    persist(
      threads.map((row) =>
        row.id === active.id
          ? { ...row, promptId, updatedAt: Date.now() }
          : row,
      ),
    );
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
    const withUser = [
      working,
      ...threads.filter((row) => row.id !== working.id),
    ];
    persist(withUser);
    setDraft("");
    setPending(true);
    setError(null);
    try {
      const history = prior.map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const completion = await completeAi({
        prompt: text,
        promptId: working.promptId,
        locale,
        conversationId: working.id,
        messages: history,
      });
      const conversationId = completion.conversation_id ?? working.id;
      const assistantMsg: AiMessage = {
        id: completion.id ?? newId(),
        role: "assistant",
        content: completion.answer,
        citations: completion.citations ?? [],
        createdAt: Date.now(),
      };
      working = {
        ...working,
        id: conversationId,
        messages: [...prior, assistantMsg],
        updatedAt: Date.now(),
      };
      const next = [
        working,
        ...withUser.filter(
          (row) => row.id !== active.id && row.id !== conversationId,
        ),
      ];
      persist(next);
      setActiveId(conversationId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.aiRunFail);
      // keep user message; allow retry
    } finally {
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
            onClick={startNewChat}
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
                    onBlur={() => commitRename()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitRename();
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
                    onClick={() => deleteThread(row.id)}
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
              onChange={(e) => setMode(e.target.value)}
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
                  <span className="nx-ai-bubble__role">
                    {msg.role === "user" ? t.aiYou : t.aiAssistant}
                  </span>
                  <div className="nx-ai-bubble__body">{msg.content}</div>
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
              {pending ? (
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

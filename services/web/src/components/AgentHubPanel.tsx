"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  askKnowledgeAgent,
  canUseAiAssist,
  fetchTicketDetail,
  fetchTickets,
  replyToTicket,
  suggestTicketReply,
  type KnowledgeCitation,
  type TicketMessage,
  type TicketRow,
} from "@/lib/api";
import {
  buildKnowledgeQuery,
  buildSuggestReplyPrompt,
} from "@/lib/agentHub";

function ticketNumber(row: TicketRow): string {
  return row.number ?? `#${row.id.slice(-8).toUpperCase()}`;
}

/**
 * Agent hub — Ticket + Knowledge retrieve + AI suggest/reply (D-KI-AGENT / ADR-NX-042).
 * UI asks / cites / drafts; not a document CRUD table.
 */
export function AgentHubPanel() {
  const { t, locale } = usePrefs();
  const showAi = canUseAiAssist();
  const [rows, setRows] = useState<TicketRow[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [detail, setDetail] = useState<TicketRow | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [kbPending, setKbPending] = useState(false);
  const [aiPending, setAiPending] = useState(false);
  const [replyPending, setReplyPending] = useState(false);
  const [citations, setCitations] = useState<KnowledgeCitation[]>([]);
  const [packText, setPackText] = useState("");
  const [kbMeta, setKbMeta] = useState<string>("");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reloadList = useCallback(async () => {
    setLoadingList(true);
    try {
      const list = await fetchTickets();
      setRows(list);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsLoadFail);
    } finally {
      setLoadingList(false);
    }
  }, [t.ticketsLoadFail]);

  useEffect(() => {
    void reloadList();
  }, [reloadList]);

  const openTickets = useMemo(
    () =>
      rows.filter((r) => r.status === "open" || r.status === "gmud" || r.status === "sla_breached"),
    [rows],
  );

  async function onSelectTicket(id: string) {
    setSelectedId(id);
    setCitations([]);
    setPackText("");
    setKbMeta("");
    setDraft("");
    setNotice(null);
    if (!id) {
      setDetail(null);
      setMessages([]);
      return;
    }
    setLoadingDetail(true);
    try {
      const payload = await fetchTicketDetail(id);
      setDetail(payload.ticket);
      setMessages(payload.messages);
      setError(null);
    } catch (err) {
      setDetail(null);
      setMessages([]);
      setError(err instanceof ApiError ? err.message : t.ticketsLoadFail);
    } finally {
      setLoadingDetail(false);
    }
  }

  async function onRetrieve() {
    if (!detail) return;
    const q = buildKnowledgeQuery(detail);
    if (!q) {
      setError(t.agentNeedTicket);
      return;
    }
    setKbPending(true);
    setNotice(null);
    try {
      const res = await askKnowledgeAgent(q, 8);
      setCitations(res.citations);
      setPackText(res.context_pack?.text ?? "");
      setKbMeta(
        `${res.backend} · ${res.mode} · ${t.agentCitationCount.replace(
          "{n}",
          String(res.citations.length),
        )}`,
      );
      setError(null);
      if (res.citations.length === 0) {
        setNotice(t.agentKbEmpty);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.agentKbFail);
    } finally {
      setKbPending(false);
    }
  }

  async function onSuggest() {
    if (!detail || !showAi) return;
    setAiPending(true);
    setNotice(null);
    try {
      const prompt = buildSuggestReplyPrompt(detail, packText);
      const completion = await suggestTicketReply(prompt, locale);
      setDraft(completion.answer);
      if (completion.citations?.length) {
        setCitations(
          completion.citations.map((c, i) => ({
            chunk_id: c.source ?? `ai-${i}`,
            doc_id: c.source ?? `ai-${i}`,
            title: c.title ?? c.source ?? t.ticketsCitationSource,
            excerpt: c.excerpt ?? "",
            version: 0,
            score: 0,
          })),
        );
      }
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsAiFail);
    } finally {
      setAiPending(false);
    }
  }

  async function onSendReply(e: FormEvent) {
    e.preventDefault();
    if (!selectedId || !draft.trim()) return;
    setReplyPending(true);
    setNotice(null);
    try {
      await replyToTicket(selectedId, draft.trim());
      setDraft("");
      setNotice(t.agentReplySent);
      const payload = await fetchTicketDetail(selectedId);
      setDetail(payload.ticket);
      setMessages(payload.messages);
      await reloadList();
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsReplyFail);
    } finally {
      setReplyPending(false);
    }
  }

  return (
    <section data-testid="agent-hub-panel">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.navAgent}</p>
          <h1>{t.agentTitle}</h1>
          <p className="nx-lede">{t.agentLede}</p>
          <p className="nx-lede nx-lede--soft" data-testid="panel-role-note">
            {t.agentScopeNote}
          </p>
        </div>
      </div>

      {error ? (
        <p className="nx-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="nx-lede" data-testid="agent-notice">
          {notice}
        </p>
      ) : null}

      <div className="nx-agent-hub" data-testid="agent-hub-flow">
        <section className="nx-agent-hub__step" data-testid="agent-step-ticket">
          <h2>{t.agentStepTicket}</h2>
          <label className="nx-ticket-status-field">
            <span>{t.agentPickTicket}</span>
            <select
              className="nx-select"
              value={selectedId}
              disabled={loadingList}
              data-testid="agent-ticket-select"
              onChange={(e) => void onSelectTicket(e.target.value)}
            >
              <option value="">{t.agentPickPlaceholder}</option>
              {(openTickets.length > 0 ? openTickets : rows).map((row) => (
                <option key={row.id} value={row.id}>
                  {ticketNumber(row)} · {row.subject ?? row.title ?? "—"} (
                  {row.status})
                </option>
              ))}
            </select>
          </label>
          {loadingDetail ? <p className="nx-loading">{t.loadingContext}</p> : null}
          {detail && !loadingDetail ? (
            <article className="nx-agent-ticket" data-testid="agent-ticket-card">
              <header>
                <strong>{ticketNumber(detail)}</strong>
                <span className="nx-status-pill" data-status={detail.status}>
                  {detail.status}
                </span>
              </header>
              <h3>{detail.subject ?? "—"}</h3>
              <p data-testid="agent-ticket-description">
                {detail.description?.trim()
                  ? detail.description
                  : t.ticketsNoDescription}
              </p>
              {messages.length > 0 ? (
                <p className="nx-lede nx-lede--soft">
                  {t.agentThreadCount.replace("{n}", String(messages.length))}
                </p>
              ) : null}
            </article>
          ) : !loadingDetail && !selectedId ? (
            <div className="nx-empty" data-testid="agent-empty-ticket">
              <p className="nx-empty__title">{t.agentEmptyTicketTitle}</p>
              <p className="nx-empty__hint">{t.agentEmptyTicketHint}</p>
            </div>
          ) : null}
        </section>

        <section className="nx-agent-hub__step" data-testid="agent-step-kb">
          <h2>{t.agentStepKb}</h2>
          <p className="nx-lede nx-lede--soft">{t.agentKbHint}</p>
          <button
            type="button"
            className="nx-btn nx-btn-primary"
            disabled={!detail || kbPending}
            data-testid="agent-kb-retrieve"
            onClick={() => void onRetrieve()}
          >
            {kbPending ? t.agentKbPending : t.agentKbAction}
          </button>
          {kbMeta ? (
            <p className="nx-panel-meta nx-lede--soft" data-testid="agent-kb-meta">
              {kbMeta}
            </p>
          ) : null}
          {citations.length > 0 ? (
            <ul className="nx-list" data-testid="agent-citations">
              {citations.map((c, i) => (
                <li key={`${c.chunk_id}-${i}`} className="nx-list__item">
                  <strong>{c.title || c.doc_id}</strong>
                  {c.excerpt ? (
                    <p className="nx-lede nx-lede--soft">{c.excerpt}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : detail && !kbPending && !kbMeta ? (
            <div className="nx-empty nx-empty--compact" data-testid="agent-empty-kb">
              <p className="nx-empty__hint">{t.agentKbEmpty}</p>
            </div>
          ) : null}
        </section>

        <section className="nx-agent-hub__step" data-testid="agent-step-ai">
          <h2>{t.agentStepAi}</h2>
          {!showAi ? (
            <p className="nx-lede nx-lede--soft" data-testid="agent-ai-locked">
              {t.agentAiLocked}
            </p>
          ) : (
            <button
              type="button"
              className="nx-btn nx-btn-ghost"
              disabled={!detail || aiPending}
              data-testid="agent-ai-suggest"
              onClick={() => void onSuggest()}
            >
              {aiPending ? t.ticketsAiSuggesting : t.agentAiAction}
            </button>
          )}
          <form className="nx-agent-reply" onSubmit={onSendReply}>
            <label>
              <span>{t.ticketsReply}</span>
              <textarea
                className="nx-input-plain nx-textarea"
                rows={5}
                maxLength={4000}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t.agentDraftPlaceholder}
                data-testid="agent-reply-draft"
              />
            </label>
            <div className="nx-modal__footer">
              <button
                type="submit"
                className="nx-btn nx-btn-primary"
                disabled={!selectedId || !draft.trim() || replyPending}
                data-testid="agent-reply-send"
              >
                {replyPending ? t.ticketsReplying : t.agentReplySend}
              </button>
            </div>
          </form>
        </section>
      </div>
    </section>
  );
}

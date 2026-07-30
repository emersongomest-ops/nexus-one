"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  createTicket,
  ensureDemoTicketsForTenant,
  fetchTickets,
  markTicketSlaBreach,
  type TicketRow,
} from "@/lib/api";
import { getTenantId, getTenants } from "@/lib/session";

export function TicketsPanel() {
  const { t } = usePrefs();
  const [rows, setRows] = useState<TicketRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [subject, setSubject] = useState("");
  const [pending, setPending] = useState(false);
  const [slaPending, setSlaPending] = useState<string | null>(null);

  const activeSlug = () => {
    const id = getTenantId();
    return getTenants().find((row) => row.id === id)?.slug;
  };

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const list = await ensureDemoTicketsForTenant(activeSlug());
      setRows(list);
      setError(null);
    } catch (err) {
      try {
        const list = await fetchTickets();
        setRows(list);
        setError(err instanceof ApiError ? err.message : t.ticketsLoadFail);
      } catch (listErr) {
        setError(
          listErr instanceof ApiError ? listErr.message : t.ticketsLoadFail,
        );
        setRows([]);
      }
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    const value = subject.trim();
    if (!value) return;
    setPending(true);
    try {
      await createTicket(value);
      setSubject("");
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsCreateFail);
    } finally {
      setPending(false);
    }
  }

  async function onSlaBreach(ticketId: string) {
    setSlaPending(ticketId);
    try {
      await markTicketSlaBreach(ticketId);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsSlaFail);
    } finally {
      setSlaPending(null);
    }
  }

  return (
    <section data-testid="tickets-panel">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.navTickets}</p>
          <h1>{t.ticketsTitle}</h1>
          <p className="nx-lede">{t.ticketsLede}</p>
        </div>
      </div>
      {error ? (
        <p className="nx-error" role="alert">
          {error}
        </p>
      ) : null}

      <form className="nx-team-invite" onSubmit={onCreate} data-testid="ticket-create-form">
        <label>
          <span>{t.ticketsSubject}</span>
          <input
            className="nx-input-plain"
            type="text"
            required
            maxLength={255}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={t.ticketsSubjectPlaceholder}
            data-testid="ticket-subject"
          />
        </label>
        <button
          type="submit"
          className="nx-btn nx-btn-primary"
          disabled={pending}
          data-testid="ticket-create"
        >
          {pending ? t.ticketsCreating : t.ticketsCreate}
        </button>
      </form>

      {loading ? <p className="nx-loading">{t.loadingContext}</p> : null}
      {!loading && !error && rows.length === 0 ? (
        <p className="nx-lede" data-testid="tickets-empty">
          {t.ticketsEmpty}
        </p>
      ) : null}
      {rows.length > 0 ? (
        <div className="nx-table-wrap">
          <table className="nx-table" data-testid="tickets-table">
            <thead>
              <tr>
                <th>{t.ticketsColSubject}</th>
                <th>{t.ticketsColStatus}</th>
                <th>{t.ticketsColSla}</th>
                <th>{t.ticketsColActions}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} data-testid={`ticket-row-${row.id}`}>
                  <td data-testid="ticket-subject-cell">
                    {row.subject ?? row.title ?? "—"}
                  </td>
                  <td>
                    <span data-testid={`ticket-status-${row.status}`}>{row.status}</span>
                  </td>
                  <td className="nx-mute">
                    {row.sla_due_at
                      ? new Date(row.sla_due_at).toLocaleString()
                      : "—"}
                  </td>
                  <td>
                    {row.status === "open" ? (
                      <button
                        type="button"
                        className="nx-btn nx-btn-ghost"
                        disabled={slaPending === row.id}
                        data-testid={`ticket-sla-${row.id}`}
                        onClick={() => void onSlaBreach(row.id)}
                      >
                        {t.ticketsSlaBreach}
                      </button>
                    ) : (
                      <span className="nx-mute">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

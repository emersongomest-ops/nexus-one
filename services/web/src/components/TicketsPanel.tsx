"use client";

import { useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { ApiError, fetchTickets, type TicketRow } from "@/lib/api";

export function TicketsPanel() {
  const { t } = usePrefs();
  const [rows, setRows] = useState<TicketRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const list = await fetchTickets();
        if (!cancelled) {
          setRows(list);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : t.ticketsLoadFail);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [t]);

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
      {loading ? <p className="nx-loading">{t.loadingContext}</p> : null}
      {!loading && !error && rows.length === 0 ? (
        <p className="nx-lede">{t.ticketsEmpty}</p>
      ) : null}
      {rows.length > 0 ? (
        <div className="nx-table-wrap">
          <table className="nx-table" data-testid="tickets-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Status</th>
                <th>Subject</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.id}</td>
                  <td>{row.status}</td>
                  <td>{row.subject ?? row.title ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

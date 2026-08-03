"use client";

import { FormEvent, useCallback, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { ApiError, fetchAppLogs, type AppLogLine } from "@/lib/api";
import { LOKI_SERVICE_ALLOWLIST } from "@/lib/lokiLogs";

type AppLogsPanelProps = {
  onOpenAudit?: () => void;
};

export function AppLogsPanel({ onOpenAudit }: AppLogsPanelProps) {
  const { t } = usePrefs();
  const [service, setService] = useState<string>(LOKI_SERVICE_ALLOWLIST[0]);
  const [contains, setContains] = useState("");
  const [correlationId, setCorrelationId] = useState("");
  const [lines, setLines] = useState<AppLogLine[]>([]);
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setPending(true);
    try {
      const res = await fetchAppLogs({
        service,
        contains: contains.trim() || undefined,
        correlationId: correlationId.trim() || undefined,
        limit: 80,
      });
      setLines(res.data);
      setQuery(res.query);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.appLogsLoadFail);
      setLines([]);
    } finally {
      setPending(false);
    }
  }, [service, contains, correlationId, t.appLogsLoadFail]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    await load();
  }

  return (
    <section data-testid="app-logs-panel" className="nx-app-logs">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.navAppLogs}</p>
          <h1>{t.appLogsTitle}</h1>
          <p className="nx-lede">{t.appLogsLede}</p>
          <p className="nx-lede nx-lede--soft" data-testid="panel-role-note">
            {t.appLogsScopeNote}
          </p>
          {onOpenAudit ? (
            <button
              type="button"
              className="nx-btn nx-btn-ghost"
              data-testid="app-logs-open-audit"
              onClick={onOpenAudit}
            >
              {t.appLogsOpenAudit}
            </button>
          ) : null}
        </div>
      </div>

      <form className="nx-app-logs__filters" onSubmit={onSubmit}>
        <label className="nx-field">
          <span>{t.appLogsService}</span>
          <select
            className="nx-select"
            value={service}
            data-testid="app-logs-service"
            onChange={(e) => setService(e.target.value)}
          >
            {LOKI_SERVICE_ALLOWLIST.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
        <label className="nx-field">
          <span>{t.appLogsContains}</span>
          <input
            className="nx-input-plain"
            value={contains}
            maxLength={80}
            data-testid="app-logs-contains"
            onChange={(e) => setContains(e.target.value)}
            placeholder="error"
          />
        </label>
        <label className="nx-field">
          <span>{t.appLogsCorrelation}</span>
          <input
            className="nx-input-plain"
            value={correlationId}
            maxLength={64}
            data-testid="app-logs-correlation"
            onChange={(e) => setCorrelationId(e.target.value)}
          />
        </label>
        <button
          type="submit"
          className="nx-btn nx-btn-primary"
          disabled={pending}
          data-testid="app-logs-refresh"
        >
          {t.appLogsRefresh}
        </button>
      </form>

      {query ? (
        <p className="nx-lede nx-lede--soft" data-testid="app-logs-query">
          LogQL: <code>{query}</code>
        </p>
      ) : null}

      {error ? (
        <p className="nx-error" role="alert">
          {error}
        </p>
      ) : null}

      {lines.length === 0 && !pending && !error ? (
        <div className="nx-empty" data-testid="app-logs-empty">
          <p className="nx-empty__title">{t.appLogsEmpty}</p>
          <p className="nx-empty__hint">{t.appLogsEmptyHint}</p>
        </div>
      ) : (
        <ol className="nx-app-logs-list" data-testid="app-logs-list">
          {lines.map((row, i) => (
            <li key={`${row.ts}-${i}`} className="nx-app-logs-list__item">
              <time dateTime={row.ts} className="nx-app-logs-list__when">
                {new Date(row.ts).toLocaleString()}
              </time>
              <span className="nx-status-pill">{row.service}</span>
              <pre className="nx-app-logs-list__line">{row.line}</pre>
            </li>
          ))}
        </ol>
      )}
      {pending ? <p className="nx-loading">{t.loadingContext}</p> : null}
    </section>
  );
}

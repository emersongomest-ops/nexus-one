"use client";

import { useCallback, useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  fetchAuditActivityTypes,
  fetchTenantAuditActivity,
  type TenantAuditEvent,
} from "@/lib/api";
import { activityTypeLabel } from "@/lib/activityLabels";

type AuditLogsPanelProps = {
  onOpenAppLogs?: () => void;
  showAppLogsCta?: boolean;
};

const FALLBACK_TYPES = [
  "auth.login",
  "auth.logout",
  "membership.invited",
  "membership.revoked",
];

export function AuditLogsPanel({
  onOpenAppLogs,
  showAppLogsCta = false,
}: AuditLogsPanelProps) {
  const { t } = usePrefs();
  const [rows, setRows] = useState<TenantAuditEvent[]>([]);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState("");
  const [discoveredTypes, setDiscoveredTypes] = useState<string[]>(FALLBACK_TYPES);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetchAuditActivityTypes();
        const merged = [
          ...new Set([...(res.catalog ?? []), ...(res.data ?? []), ...FALLBACK_TYPES]),
        ].sort();
        setDiscoveredTypes(merged);
      } catch {
        setDiscoveredTypes(FALLBACK_TYPES);
      }
    })();
  }, []);

  const load = useCallback(
    async (nextOffset: number, replace: boolean) => {
      setPending(true);
      try {
        const res = await fetchTenantAuditActivity({
          limit: 40,
          offset: nextOffset,
          type: typeFilter || undefined,
        });
        setRows((prev) => (replace ? res.data : [...prev, ...res.data]));
        setOffset(nextOffset + res.data.length);
        setHasMore(res.meta.has_more);
        setError(null);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : t.auditLoadFail);
      } finally {
        setPending(false);
      }
    },
    [t.auditLoadFail, typeFilter],
  );

  useEffect(() => {
    setRows([]);
    setOffset(0);
    void load(0, true);
  }, [load]);

  return (
    <section data-testid="audit-logs-panel" className="nx-audit">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.navAudit}</p>
          <h1>{t.auditTitle}</h1>
          <p className="nx-lede">{t.auditLede}</p>
          <p className="nx-lede nx-lede--soft" data-testid="panel-role-note">
            {t.auditScopeNote}
          </p>
          {showAppLogsCta && onOpenAppLogs ? (
            <button
              type="button"
              className="nx-btn nx-btn-ghost"
              data-testid="audit-open-app-logs"
              onClick={onOpenAppLogs}
            >
              {t.auditOpenAppLogs}
            </button>
          ) : null}
        </div>
      </div>

      <div className="nx-audit__filters">
        <label className="nx-field">
          <span>{t.auditFilterType}</span>
          <select
            className="nx-select"
            value={typeFilter}
            data-testid="audit-type-filter"
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">{t.auditFilterAll}</option>
            {discoveredTypes.map((type) => (
              <option key={type} value={type}>
                {activityTypeLabel(t, type)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="nx-btn nx-btn-ghost"
          data-testid="audit-refresh"
          disabled={pending}
          onClick={() => {
            setRows([]);
            setOffset(0);
            void load(0, true);
          }}
        >
          {t.auditRefresh}
        </button>
      </div>

      {error ? (
        <p className="nx-error" role="alert">
          {error}
        </p>
      ) : null}

      {rows.length === 0 && !pending ? (
        <div className="nx-empty" data-testid="audit-empty">
          <p className="nx-empty__title">{t.auditEmpty}</p>
          <p className="nx-empty__hint">{t.auditEmptyHint}</p>
        </div>
      ) : (
        <ol className="nx-audit-list" data-testid="audit-list">
          {rows.map((ev) => (
            <li key={ev.id} className="nx-audit-list__item">
              <div className="nx-audit-list__main">
                <strong>{activityTypeLabel(t, ev.type)}</strong>
                <span className="nx-lede nx-lede--soft">
                  {ev.user_name || ev.user_email || `#${ev.user_id}`}
                  {ev.user_email && ev.user_name ? ` · ${ev.user_email}` : null}
                </span>
              </div>
              <time
                className="nx-audit-list__when"
                dateTime={ev.created_at}
                title={ev.created_at}
              >
                {new Date(ev.created_at).toLocaleString()}
              </time>
            </li>
          ))}
        </ol>
      )}

      {hasMore ? (
        <button
          type="button"
          className="nx-btn"
          disabled={pending}
          data-testid="audit-load-more"
          onClick={() => void load(offset, false)}
        >
          {t.auditLoadMore}
        </button>
      ) : null}
      {pending ? <p className="nx-loading">{t.loadingContext}</p> : null}
    </section>
  );
}

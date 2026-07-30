"use client";

import { useEffect, useMemo, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { ApiError, fetchAnalyticsOverview } from "@/lib/api";
import {
  filterAccounts,
  mapAnalyticsOverview,
  type Channel,
  type DashboardSnapshot,
  type Segment,
} from "@/lib/demo-dashboard";

export function AccountsPanel() {
  const { t, money } = usePrefs();
  const [snap, setSnap] = useState<DashboardSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [segment, setSegment] = useState<Segment | "all">("all");
  const [channel, setChannel] = useState<Channel | "all">("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const overview = await fetchAnalyticsOverview(30);
        if (!cancelled) {
          setSnap(mapAnalyticsOverview(overview));
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : t.dashboardLoadFail);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [t]);

  const rows = useMemo(
    () =>
      snap
        ? filterAccounts(snap.accounts, { segment, channel, query })
        : [],
    [snap, segment, channel, query],
  );

  const healthLabel = {
    healthy: t.healthHealthy,
    watch: t.healthWatch,
    risk: t.healthRisk,
  } as const;

  return (
    <section data-testid="accounts-panel">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.navAccounts}</p>
          <h1>{t.accountsTitle}</h1>
          <p className="nx-lede">{t.accountsLede}</p>
        </div>
      </div>
      {error ? (
        <p className="nx-error" role="alert">
          {error}
        </p>
      ) : null}
      {!snap && !error ? <p className="nx-loading">{t.loadingContext}</p> : null}
      {snap ? (
        <>
          <div className="nx-table-toolbar">
            <div className="nx-filters">
              <label>
                <span>{t.filterSegment}</span>
                <select
                  className="nx-select"
                  value={segment}
                  onChange={(e) => setSegment(e.target.value as Segment | "all")}
                >
                  <option value="all">{t.segmentAll}</option>
                  <option value="enterprise">{t.segmentEnterprise}</option>
                  <option value="smb">{t.segmentSmb}</option>
                </select>
              </label>
              <label>
                <span>{t.filterChannel}</span>
                <select
                  className="nx-select"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as Channel | "all")}
                >
                  <option value="all">{t.channelAll}</option>
                  <option value="direct">{t.channelDirect}</option>
                  <option value="partner">{t.channelPartner}</option>
                </select>
              </label>
              <label className="nx-filters__search">
                <span className="nx-sr-only">{t.searchPlaceholder}</span>
                <input
                  className="nx-input-plain"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                />
              </label>
            </div>
          </div>
          <div className="nx-table-wrap">
            <table className="nx-table">
              <thead>
                <tr>
                  <th>{t.colAccount}</th>
                  <th>{t.colSegment}</th>
                  <th>{t.colChannel}</th>
                  <th>{t.colMrr}</th>
                  <th>{t.colHealth}</th>
                  <th>{t.colOwner}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>
                      {row.segment === "enterprise"
                        ? t.segmentEnterprise
                        : t.segmentSmb}
                    </td>
                    <td>
                      {row.channel === "direct"
                        ? t.channelDirect
                        : t.channelPartner}
                    </td>
                    <td>{money(row.mrrMinor)}</td>
                    <td data-health={row.health}>{healthLabel[row.health]}</td>
                    <td>{row.owner}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </section>
  );
}

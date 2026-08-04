"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { CurrencyConversionHint } from "@/components/CurrencyConversionHint";
import { ApiError, fetchAnalyticsOverview, isPartnerTenantSlug } from "@/lib/api";
import { userFacingApiMessage } from "@/lib/userFacingError";
import { getTenantId, getTenants } from "@/lib/session";
import {
  accountsToCsv,
  filterAccounts,
  mapAnalyticsOverview,
  type Channel,
  type DashboardSnapshot,
  type Period,
  type Segment,
} from "@/lib/demo-dashboard";

function chartPointsSummary(
  labels: string[],
  values: number[],
  format?: (n: number) => string,
): string {
  return labels
    .map((label, i) => {
      const raw = values[i] ?? 0;
      const shown = format ? format(raw) : String(raw);
      return `${label} ${shown}`;
    })
    .join("; ");
}

function BarChart({
  labels,
  values,
  format,
  summaryTemplate,
}: {
  labels: string[];
  values: number[];
  format: (n: number) => string;
  summaryTemplate: string;
}) {
  const max = Math.max(...values, 1);
  const w = 560;
  const h = 180;
  const pad = 28;
  const gap = 8;
  const barW = (w - pad * 2 - gap * (values.length - 1)) / values.length;
  const last = format(values[values.length - 1] ?? 0);
  const points = chartPointsSummary(labels, values, format);
  const summary = summaryTemplate
    .replace("{points}", points)
    .replace("{last}", last);

  return (
    <>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="nx-chart"
        role="img"
        aria-label={summary}
      >
        <title>{summary}</title>
        <desc>{summary}</desc>
        {values.map((v, i) => {
          const bh = ((h - pad * 1.6) * v) / max;
          const x = pad + i * (barW + gap);
          const y = h - pad - bh;
          return (
            <g key={labels[i]}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={bh}
                fill={i === values.length - 1 ? "var(--nx-signal)" : "var(--nx-chart-bar)"}
                opacity={i === values.length - 1 ? 1 : 0.72}
              />
              <text
                x={x + barW / 2}
                y={h - 8}
                textAnchor="middle"
                className="nx-chart-label"
              >
                {labels[i]}
              </text>
            </g>
          );
        })}
      </svg>
      <table className="nx-sr-only">
        <caption>{summary}</caption>
        <thead>
          <tr>
            <th scope="col">label</th>
            <th scope="col">value</th>
          </tr>
        </thead>
        <tbody>
          {labels.map((label, i) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{format(values[i] ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function LineChart({
  labels,
  values,
  summaryTemplate,
}: {
  labels: string[];
  values: number[];
  summaryTemplate: string;
}) {
  const max = Math.max(...values, 1);
  const w = 560;
  const h = 180;
  const pad = 28;
  const last = String(values[values.length - 1] ?? 0);
  const points = chartPointsSummary(labels, values);
  const summary = summaryTemplate
    .replace("{points}", points)
    .replace("{last}", last);
  const polyline = values.map((v, i) => {
    const x = pad + (i * (w - pad * 2)) / Math.max(values.length - 1, 1);
    const y = h - pad - ((h - pad * 1.6) * v) / max;
    return `${x},${y}`;
  });

  return (
    <>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="nx-chart"
        role="img"
        aria-label={summary}
      >
        <title>{summary}</title>
        <desc>{summary}</desc>
        <polyline
          fill="none"
          stroke="var(--nx-signal)"
          strokeWidth="2.5"
          points={polyline.join(" ")}
        />
        {values.map((v, i) => {
          const x = pad + (i * (w - pad * 2)) / Math.max(values.length - 1, 1);
          const y = h - pad - ((h - pad * 1.6) * v) / max;
          return (
            <g key={labels[i]}>
              <circle cx={x} cy={y} r="3.2" fill="var(--nx-signal)" />
              <text
                x={x}
                y={h - 8}
                textAnchor="middle"
                className="nx-chart-label"
              >
                {labels[i]}
              </text>
            </g>
          );
        })}
      </svg>
      <table className="nx-sr-only">
        <caption>{summary}</caption>
        <thead>
          <tr>
            <th scope="col">label</th>
            <th scope="col">value</th>
          </tr>
        </thead>
        <tbody>
          {labels.map((label, i) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{values[i] ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export function DashboardPanel() {
  const { t, money } = usePrefs();
  const [period, setPeriod] = useState<Period>("30");
  const [segment, setSegment] = useState<Segment | "all">("all");
  const [channel, setChannel] = useState<Channel | "all">("all");
  const [query, setQuery] = useState("");
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailTo, setEmailTo] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [snap, setSnap] = useState<DashboardSnapshot | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    (async () => {
      try {
        const api = await fetchAnalyticsOverview(Number(period) as 7 | 30 | 90);
        if (cancelled) return;
        setSnap(mapAnalyticsOverview(api));
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError) {
          setLoadError(userFacingApiMessage(err, t));
        } else if (
          err instanceof DOMException &&
          (err.name === "TimeoutError" || err.name === "AbortError")
        ) {
          setLoadError(t.dashboardLoadTimeout);
        } else {
          setLoadError(t.dashboardLoadFail);
        }
        setSnap(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [period, reloadToken, t]);

  const rows = useMemo(
    () =>
      snap ? filterAccounts(snap.accounts, { segment, channel, query }) : [],
    [snap, segment, channel, query],
  );

  function downloadCsv() {
    if (!snap) return;
    const csv = accountsToCsv(rows, money);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nexus-accounts-${period}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function sendEmail(event: FormEvent) {
    event.preventDefault();
    if (!snap) return;
    const csv = accountsToCsv(rows, money);
    const subject = encodeURIComponent(`Nexus One · ${t.dashboardTitle}`);
    const body = encodeURIComponent(
      [
        `${t.kpiRevenue}: ${money(snap.kpis.revenueMinor)}`,
        `${t.kpiAccounts}: ${rows.length}`,
        `${t.kpiNps}: ${snap.kpis.nps}`,
        `${t.kpiChurn}: ${snap.kpis.churnRisk}`,
        "",
        csv,
      ].join("\n"),
    );
    window.location.href = `mailto:${encodeURIComponent(emailTo)}?subject=${subject}&body=${body}`;
    setEmailOpen(false);
    setNotice(t.emailOpened);
    window.setTimeout(() => setNotice(null), 2400);
  }

  const healthLabel = {
    healthy: t.healthHealthy,
    watch: t.healthWatch,
    risk: t.healthRisk,
  } as const;

  const activeSlug = getTenants().find((row) => row.id === getTenantId())?.slug;
  const partnerPersona = isPartnerTenantSlug(activeSlug);

  return (
    <section className="nx-dash">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">
            {partnerPersona ? t.personaAgentBadge : t.personaHqBadge}
          </p>
          <h1>{t.dashboardTitle}</h1>
          <p className="nx-lede">{t.dashboardLede}</p>
          <p className="nx-lede nx-lede--soft" data-testid="persona-lede">
            {partnerPersona ? t.personaAgentLede : t.personaHqLede}
          </p>
        </div>
        <div className="nx-dash-actions">
          <button
            type="button"
            className="nx-btn nx-btn-ghost"
            onClick={downloadCsv}
            disabled={!snap}
          >
            {t.downloadCsv}
          </button>
          <button
            type="button"
            className="nx-btn nx-btn-primary"
            onClick={() => setEmailOpen(true)}
            disabled={!snap}
          >
            {t.emailReport}
          </button>
        </div>
      </div>

      <CurrencyConversionHint />

      {loadError ? (
        <div className="nx-empty" role="alert">
          <p className="nx-empty__title">{t.dashboardLoadFail}</p>
          <p className="nx-empty__body">{loadError}</p>
          <p className="nx-empty__hint">{t.dashboardLoadHint}</p>
          <button
            type="button"
            className="nx-btn nx-btn-primary"
            onClick={() => setReloadToken((n) => n + 1)}
          >
            {t.dashboardRetry}
          </button>
        </div>
      ) : null}

      {loading && !snap ? (
        <div className="nx-skeleton" data-testid="dashboard-loading" aria-busy="true">
          <p className="nx-loading">{t.loadingContext}</p>
          <div className="nx-skeleton__bars" aria-hidden>
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      ) : null}

      {snap ? (
        <>
          <dl className="nx-kpi-strip">
            <div>
              <dt>{t.kpiRevenue}</dt>
              <dd data-testid="kpi-revenue">{money(snap.kpis.revenueMinor)}</dd>
            </div>
            <div>
              <dt>{t.kpiAccounts}</dt>
              <dd data-testid="kpi-accounts">{snap.kpis.accounts}</dd>
            </div>
            <div>
              <dt>{t.kpiNps}</dt>
              <dd data-testid="kpi-nps">{snap.kpis.nps}</dd>
            </div>
            <div>
              <dt>{t.kpiChurn}</dt>
              <dd>{snap.kpis.churnRisk}</dd>
            </div>
            {snap.live?.has_subscription != null ? (
              <div>
                <dt>{t.kpiSubscription}</dt>
                <dd data-testid="kpi-subscription">
                  {snap.live.has_subscription ? "on" : "off"}
                </dd>
              </div>
            ) : null}
          </dl>

          <div className="nx-chart-grid">
            <figure>
              <figcaption>{t.chartRevenue}</figcaption>
              <BarChart
                labels={snap.weeks.map((w) => w.label)}
                values={snap.weeks.map((w) => w.revenueMinor)}
                format={money}
                summaryTemplate={t.chartSeriesSummary}
              />
            </figure>
            <figure>
              <figcaption>{t.chartActivity}</figcaption>
              <LineChart
                labels={snap.weeks.map((w) => w.label)}
                values={snap.weeks.map((w) => w.touches)}
                summaryTemplate={t.chartSeriesSummary}
              />
            </figure>
          </div>

          <div className="nx-table-toolbar">
            <h2 className="nx-table-toolbar__title">{t.tableTitle}</h2>
            <div className="nx-filters">
              <label>
                <span>{t.filterPeriod}</span>
                <select
                  className="nx-select"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as Period)}
                  data-testid="dash-period"
                >
                  <option value="7">{t.period7}</option>
                  <option value="30">{t.period30}</option>
                  <option value="90">{t.period90}</option>
                </select>
              </label>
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
              <caption className="nx-sr-only">{t.tableTitle}</caption>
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

      {notice ? (
        <p className="nx-notice" role="status">
          {notice}
        </p>
      ) : null}

      {emailOpen ? (
        <div className="nx-modal" role="dialog" aria-modal="true">
          <form className="nx-modal__panel" onSubmit={sendEmail}>
            <h2>{t.emailModalTitle}</h2>
            <p className="nx-lede">{t.emailModalLede}</p>
            <label className="nx-field" style={{ marginTop: "1rem" }}>
              <span>{t.emailLabel}</span>
              <input
                className="nx-input-plain"
                type="email"
                required
                value={emailTo}
                onChange={(e) => setEmailTo(e.target.value)}
                placeholder={t.emailPlaceholder}
              />
            </label>
            <div className="nx-modal__actions">
              <button
                type="button"
                className="nx-btn nx-btn-ghost"
                onClick={() => setEmailOpen(false)}
              >
                {t.emailCancel}
              </button>
              <button type="submit" className="nx-btn nx-btn-primary">
                {t.emailSend}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  );
}

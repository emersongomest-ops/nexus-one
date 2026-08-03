"use client";

import { useCallback, useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { getAccessToken, getTenantId } from "@/lib/session";
import { SATELLITE_PROBES, SATELLITE_PRODUCT_TAB, newCorrelationId, type WorkspaceProductTab } from "@/lib/services";
import { obsLinksByRole } from "@/lib/obsLinks";

type ProbeResult = {
  healthOk: boolean | null;
  healthMs: number | null;
  sampleOk: boolean | null;
  sampleStatus: number | null;
  sampleMs: number | null;
  error: string | null;
};

const idle: ProbeResult = {
  healthOk: null,
  healthMs: null,
  sampleOk: null,
  sampleStatus: null,
  sampleMs: null,
  error: null,
};

export function ServicesHubPanel({
  tenantId,
  onOpenProduct,
}: {
  tenantId: string | null;
  onOpenProduct?: (tab: WorkspaceProductTab) => void;
}) {
  const { t } = usePrefs();
  const [results, setResults] = useState<Record<string, ProbeResult>>({});
  const [running, setRunning] = useState(false);

  const runProbes = useCallback(async () => {
    setRunning(true);
    const token = getAccessToken();
    const tenant = tenantId ?? getTenantId();
    const headers: Record<string, string> = {
      Accept: "application/json",
      "X-Correlation-Id": newCorrelationId(),
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (tenant) headers["X-Tenant-Id"] = tenant;

    try {
      const res = await fetch("/api/probes", { headers, cache: "no-store" });
      const body = (await res.json()) as {
        results?: Array<{
          id: string;
          healthOk: boolean;
          healthMs: number | null;
          sampleOk: boolean | null;
          sampleStatus: number | null;
          sampleMs: number | null;
          error: string | null;
        }>;
        error?: string;
      };

      if (!res.ok || !body.results) {
        setResults(
          Object.fromEntries(
            SATELLITE_PROBES.map((p) => [
              p.id,
              { ...idle, healthOk: false, error: body.error ?? `bff ${res.status}` },
            ]),
          ),
        );
        return;
      }

      const next: Record<string, ProbeResult> = {};
      for (const row of body.results) {
        next[row.id] = {
          healthOk: row.healthOk,
          healthMs: row.healthMs,
          sampleOk: row.sampleOk,
          sampleStatus: row.sampleStatus,
          sampleMs: row.sampleMs,
          error: row.error,
        };
      }
      setResults(next);
    } catch (err) {
      setResults(
        Object.fromEntries(
          SATELLITE_PROBES.map((p) => [
            p.id,
            {
              ...idle,
              healthOk: false,
              error: err instanceof Error ? err.message : "network",
            },
          ]),
        ),
      );
    } finally {
      setRunning(false);
    }
  }, [tenantId]);

  useEffect(() => {
    void runProbes();
  }, [runProbes]);

  return (
    <section className="nx-services" data-testid="services-hub">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.servicesBadge}</p>
          <h1>{t.servicesTitle}</h1>
          <p className="nx-lede">{t.servicesLede}</p>
        </div>
        <div className="nx-dash-actions">
          <button
            type="button"
            className="nx-btn nx-btn-primary"
            onClick={() => void runProbes()}
            disabled={running}
            data-testid="services-refresh"
          >
            {running ? t.servicesProbing : t.servicesRefresh}
          </button>
        </div>
      </div>

      <ul className="nx-services__grid">
        {SATELLITE_PROBES.map((probe) => {
          const row = results[probe.id] ?? idle;
          const healthLabel =
            row.healthOk === null
              ? "…"
              : row.healthOk
                ? t.servicesHealthOk
                : t.servicesHealthFail;
          const sampleLabel =
            !probe.samplePath
              ? t.servicesSampleSkip
              : row.sampleOk === null
                ? "…"
                : row.sampleOk
                  ? t.servicesSampleOk
                  : `${t.servicesSampleFail} (${row.sampleStatus ?? "—"})`;

          return (
            <li
              key={probe.id}
              className="nx-services__card"
              data-testid={`service-${probe.id}`}
              data-health={
                row.healthOk === null ? "pending" : row.healthOk ? "ok" : "fail"
              }
              data-sample={
                !probe.samplePath
                  ? "skip"
                  : row.sampleOk === null
                    ? "pending"
                    : row.sampleOk
                      ? "ok"
                      : "fail"
              }
            >
              <div className="nx-services__card-head">
                <h2>{probe.name}</h2>
                <span className="nx-services__port">:{probe.port}</span>
              </div>
              <dl className="nx-services__meta">
                <div>
                  <dt>{t.servicesHealth}</dt>
                  <dd data-ok={row.healthOk === true ? "true" : "false"}>
                    {healthLabel}
                    {row.healthMs != null ? ` · ${row.healthMs}ms` : ""}
                  </dd>
                </div>
                <div>
                  <dt>{t.servicesSample}</dt>
                  <dd data-ok={row.sampleOk === true ? "true" : "false"}>
                    {sampleLabel}
                    {row.sampleMs != null ? ` · ${row.sampleMs}ms` : ""}
                  </dd>
                </div>
              </dl>
              {row.error ? (
                <p className="nx-services__error">{row.error}</p>
              ) : null}
              {(() => {
                const product = SATELLITE_PRODUCT_TAB[probe.id];
                if (!product || !onOpenProduct) return null;
                return (
                  <button
                    type="button"
                    className="nx-btn nx-btn-ghost"
                    data-testid={`service-open-${probe.id}`}
                    onClick={() => onOpenProduct(product)}
                  >
                    {t.servicesOpenProduct}
                  </button>
                );
              })()}
            </li>
          );
        })}
      </ul>

      <div className="nx-account-form" data-testid="obs-links" style={{ marginTop: "1.5rem" }}>
        <h2 className="nx-account-form__title">{t.obsTitle}</h2>
        <p className="nx-lede nx-lede--soft">{t.obsLede}</p>

        <div className="nx-obs-hub" data-testid="obs-hub">
          {obsLinksByRole("hub").map((link) => (
            <a
              key={link.id}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="nx-btn nx-btn-primary nx-obs-hub__cta"
              data-testid={`obs-link-${link.id}`}
            >
              {t.obsOpenHub.replace("{tool}", link.label)}
            </a>
          ))}
          <p className="nx-lede nx-lede--soft">{t.obsHubHint}</p>
        </div>

        <h3 className="nx-obs-section__title">{t.obsCoreTitle}</h3>
        <ul className="nx-list">
          {obsLinksByRole("core").map((link) => (
            <li key={link.id} className="nx-list__item nx-obs-card">
              <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="nx-text-link"
                data-testid={`obs-link-${link.id}`}
              >
                {link.label}
              </a>
              <span className="nx-lede nx-lede--soft"> — {link.hint}</span>
              <p className="nx-lede nx-lede--soft">
                <code>{link.href}</code>
              </p>
            </li>
          ))}
        </ul>

        <h3 className="nx-obs-section__title">{t.obsSupportTitle}</h3>
        <ul className="nx-list nx-obs-support">
          {obsLinksByRole("support").map((link) => (
            <li key={link.id} className="nx-list__item">
              <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="nx-text-link"
                data-testid={`obs-link-${link.id}`}
              >
                {link.label}
              </a>
              <span className="nx-lede nx-lede--soft"> — {link.hint}</span>
            </li>
          ))}
        </ul>
        <p className="nx-lede nx-lede--soft">{t.obsComposeHint}</p>
        <p className="nx-lede nx-lede--soft" data-testid="obs-iframe-note">
          {t.obsNoEmbedNote}
        </p>
      </div>
    </section>
  );
}

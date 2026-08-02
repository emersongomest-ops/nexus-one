/**
 * Lab observability UI links (ADR-NX-024 / D-OBS-UI).
 * Defaults match PLATFORM_COMPOSE host ports. Override via NEXT_PUBLIC_OBS_*.
 */

export type ObsToolId = "grafana" | "prometheus" | "loki" | "jaeger";

export type ObsLink = {
  id: ObsToolId;
  label: string;
  href: string;
  hint: string;
};

function envUrl(key: string, fallback: string): string {
  const raw =
    typeof process !== "undefined" ? process.env[key]?.trim() : undefined;
  if (raw && /^https?:\/\//i.test(raw)) return raw.replace(/\/$/, "");
  return fallback;
}

/** Allowlisted lab bases — never accept user-supplied hosts. */
export function labObservabilityLinks(): ObsLink[] {
  return [
    {
      id: "grafana",
      label: "Grafana",
      href: envUrl("NEXT_PUBLIC_OBS_GRAFANA_URL", "http://localhost:3001"),
      hint: "dashboards · Loki/Prometheus/Jaeger datasources",
    },
    {
      id: "prometheus",
      label: "Prometheus",
      href: envUrl("NEXT_PUBLIC_OBS_PROMETHEUS_URL", "http://localhost:9090"),
      hint: "metrics · /targets",
    },
    {
      id: "loki",
      label: "Loki",
      href: envUrl("NEXT_PUBLIC_OBS_LOKI_URL", "http://localhost:3100"),
      hint: "logs API · query via Grafana",
    },
    {
      id: "jaeger",
      label: "Jaeger",
      href: envUrl("NEXT_PUBLIC_OBS_JAEGER_URL", "http://localhost:16686"),
      hint: "traces UI",
    },
  ];
}

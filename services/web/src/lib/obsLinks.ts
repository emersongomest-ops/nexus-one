/**
 * Lab observability UI links (ADR-NX-024 / D-OBS-UI).
 * Defaults match PLATFORM_COMPOSE host ports. Override via NEXT_PUBLIC_OBS_*.
 *
 * Grafana is the product dashboard hub; Telescope covers Core Laravel requests;
 * Prometheus/Loki/Jaeger are depth tools (usually queried via Grafana).
 */

export type ObsToolId =
  | "grafana"
  | "telescope"
  | "prometheus"
  | "loki"
  | "jaeger";

export type ObsLinkRole = "hub" | "core" | "support";

export type ObsLink = {
  id: ObsToolId;
  label: string;
  href: string;
  hint: string;
  role: ObsLinkRole;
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
      hint: "Hub de dashboards (métricas, logs e traces)",
      role: "hub",
    },
    {
      id: "telescope",
      label: "Laravel Telescope",
      href: envUrl(
        "NEXT_PUBLIC_OBS_TELESCOPE_URL",
        "http://localhost:8001/telescope",
      ),
      hint: "Inspector de requests/jobs/exceptions do Core",
      role: "core",
    },
    {
      id: "prometheus",
      label: "Prometheus",
      href: envUrl("NEXT_PUBLIC_OBS_PROMETHEUS_URL", "http://localhost:9090"),
      hint: "targets · queries — preferir via Grafana",
      role: "support",
    },
    {
      id: "loki",
      label: "Loki",
      href: envUrl("NEXT_PUBLIC_OBS_LOKI_URL", "http://localhost:3100"),
      hint: "API de logs — preferir Explore no Grafana",
      role: "support",
    },
    {
      id: "jaeger",
      label: "Jaeger",
      href: envUrl("NEXT_PUBLIC_OBS_JAEGER_URL", "http://localhost:16686"),
      hint: "UI de traces — preferir via Grafana",
      role: "support",
    },
  ];
}

export function obsLinksByRole(role: ObsLinkRole): ObsLink[] {
  return labObservabilityLinks().filter((l) => l.role === role);
}

import { describe, expect, it } from "vitest";
import { labObservabilityLinks, obsLinksByRole } from "./obsLinks";

describe("obsLinks ADR-NX-024", () => {
  it("returns allowlisted lab tools including Telescope", () => {
    const links = labObservabilityLinks();
    expect(links.map((l) => l.id).sort()).toEqual([
      "grafana",
      "jaeger",
      "loki",
      "prometheus",
      "telescope",
    ]);
    for (const link of links) {
      expect(link.href).toMatch(/^https?:\/\//);
      expect(link.label.length).toBeGreaterThan(0);
      expect(["hub", "core", "support"]).toContain(link.role);
    }
  });

  it("defaults match PLATFORM_COMPOSE ports", () => {
    const byId = Object.fromEntries(
      labObservabilityLinks().map((l) => [l.id, l.href]),
    );
    expect(byId.grafana).toBe("http://localhost:3001");
    expect(byId.telescope).toBe("http://localhost:8001/telescope");
    expect(byId.prometheus).toBe("http://localhost:9090");
    expect(byId.loki).toBe("http://localhost:3100");
    expect(byId.jaeger).toBe("http://localhost:16686");
  });

  it("groups Grafana as hub and Telescope as core", () => {
    expect(obsLinksByRole("hub").map((l) => l.id)).toEqual(["grafana"]);
    expect(obsLinksByRole("core").map((l) => l.id)).toEqual(["telescope"]);
    expect(obsLinksByRole("support").map((l) => l.id).sort()).toEqual([
      "jaeger",
      "loki",
      "prometheus",
    ]);
  });
});

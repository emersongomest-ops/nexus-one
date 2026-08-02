import { describe, expect, it } from "vitest";
import { labObservabilityLinks } from "./obsLinks";

describe("obsLinks ADR-NX-024", () => {
  it("returns four allowlisted lab tools with http(s) hrefs", () => {
    const links = labObservabilityLinks();
    expect(links.map((l) => l.id).sort()).toEqual([
      "grafana",
      "jaeger",
      "loki",
      "prometheus",
    ]);
    for (const link of links) {
      expect(link.href).toMatch(/^https?:\/\//);
      expect(link.label.length).toBeGreaterThan(0);
    }
  });

  it("defaults match PLATFORM_COMPOSE ports", () => {
    const byId = Object.fromEntries(
      labObservabilityLinks().map((l) => [l.id, l.href]),
    );
    expect(byId.grafana).toBe("http://localhost:3001");
    expect(byId.prometheus).toBe("http://localhost:9090");
    expect(byId.loki).toBe("http://localhost:3100");
    expect(byId.jaeger).toBe("http://localhost:16686");
  });
});

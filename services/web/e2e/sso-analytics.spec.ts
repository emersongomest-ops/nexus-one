import { expect, test } from "@playwright/test";

/**
 * Smoke SSO multi-serviço (ADR-NX-008 §5 / RNF-NX-005).
 * Requer Analytics :8008. Core :8001 opcional (token real); fallback headers em NEXUS_AUTH_MODE=dev.
 */
const coreBase = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8001";
const analyticsBase =
  process.env.NEXT_PUBLIC_ANALYTICS_BASE ?? "http://localhost:8008";
const email = process.env.NEXUS_E2E_EMAIL ?? "demo@nexus.local";
const password = process.env.NEXUS_E2E_PASSWORD ?? "demo123456";

test.describe("SSO analytics", () => {
  test("same Bearer + correlation_id Core → Analytics overview", async ({
    request,
  }) => {
    test.setTimeout(45_000);
    const corr = `pw-sso-${Date.now()}`;

    let token = "dev-bearer-playwright";
    let tenantId = "tenant-e2e-local";

    let coreReachable = false;
    try {
      const coreUp = await request.get(`${coreBase}/up`, {
        timeout: 3_000,
        failOnStatusCode: false,
      });
      coreReachable = coreUp.ok();
    } catch {
      coreReachable = false;
    }

    if (coreReachable) {
      const tokenRes = await request.post(`${coreBase}/api/v1/auth/token`, {
        data: { email, password, device_name: "playwright-sso" },
        headers: { "X-Correlation-Id": corr, Accept: "application/json" },
        timeout: 15_000,
      });
      expect(tokenRes.ok(), await tokenRes.text()).toBeTruthy();
      const tokenBody = await tokenRes.json();
      token = tokenBody.token as string;
      tenantId = tokenBody.default_tenant_id as string;
      expect(token).toBeTruthy();
      expect(tenantId).toBeTruthy();
    } else {
      test.info().annotations.push({
        type: "note",
        description:
          "Core /up unreachable — using NEXUS_AUTH_MODE=dev headers (compose default on Windows)",
      });
    }

    const overview = await request.get(
      `${analyticsBase}/api/v1/analytics/overview?period=30`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "X-Tenant-Id": tenantId,
          "X-Correlation-Id": corr,
          Accept: "application/json",
          "X-User-Id": "1",
          "X-Tenant-Role": "owner",
        },
        timeout: 15_000,
      },
    );

    expect(overview.status(), await overview.text()).toBe(200);
    expect(overview.headers()["x-correlation-id"]).toBe(corr);
    expect(overview.headers()["x-service"]).toBe("analytics");
    const body = await overview.json();
    expect(body.source).toBe("demo_catalog");
    expect(Number.isInteger(body.kpis.revenue_minor)).toBeTruthy();
  });
});

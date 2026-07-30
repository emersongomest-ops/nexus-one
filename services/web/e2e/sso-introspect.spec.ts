import { expect, test } from "@playwright/test";

/**
 * SSO introspect default (ADR-NX-008 §5) — Bearer Core, sem X-User-Id.
 */
const coreBase = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8001";
const tiBase =
  process.env.NEXT_PUBLIC_TICKET_INTELLIGENCE_BASE ?? "http://localhost:8003";
const billingBase =
  process.env.NEXT_PUBLIC_BILLING_BASE ?? "http://localhost:8007";
const analyticsBase =
  process.env.NEXT_PUBLIC_ANALYTICS_BASE ?? "http://localhost:8008";
const email = process.env.NEXUS_DEMO_EMAIL ?? "demo@nexus.local";
const password = process.env.NEXUS_DEMO_PASSWORD ?? "demo123456";

test.describe("SSO introspect (compose default)", () => {
  test("Bearer Core → analytics/billing/TI sem X-User-Id", async ({
    request,
  }) => {
    test.setTimeout(60_000);
    const corr = `introspect-${Date.now()}`;

    const tokenRes = await request.post(`${coreBase}/api/v1/auth/token`, {
      data: { email, password, device_name: "pw-introspect" },
      headers: { Accept: "application/json", "X-Correlation-Id": corr },
    });
    expect(tokenRes.ok(), await tokenRes.text()).toBeTruthy();
    const { token, default_tenant_id } = await tokenRes.json();

    const auth = {
      Authorization: `Bearer ${token}`,
      "X-Tenant-Id": default_tenant_id as string,
      "X-Correlation-Id": corr,
      Accept: "application/json",
    };

    const analytics = await request.get(
      `${analyticsBase}/api/v1/analytics/overview?period=30`,
      { headers: auth },
    );
    expect(analytics.status(), await analytics.text()).toBe(200);
    expect(analytics.headers()["x-correlation-id"]).toBe(corr);

    const billing = await request.get(`${billingBase}/api/v1/billing/plans`, {
      headers: auth,
    });
    expect(billing.status(), await billing.text()).toBe(200);

    const tickets = await request.get(`${tiBase}/api/v1/tickets`, {
      headers: auth,
    });
    expect([200, 404]).toContain(tickets.status());
    expect(tickets.status()).not.toBe(401);
  });

  test("satélite sem Bearer → 401", async ({ request }) => {
    const res = await request.get(
      `${analyticsBase}/api/v1/analytics/overview?period=30`,
      { headers: { Accept: "application/json" } },
    );
    expect(res.status()).toBe(401);
  });
});

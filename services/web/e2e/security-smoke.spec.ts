import { expect, test } from "@playwright/test";

/**
 * Smoke de vulnerabilidade (baseline 06-seguranca + SECURITY_GUIDE).
 * Requer: Core :8001, Analytics :8008, Billing :8007, Web (baseURL).
 * Não substitui pentest — gates automáticos do portfólio.
 */
const coreBase = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8001";
const analyticsBase =
  process.env.NEXT_PUBLIC_ANALYTICS_BASE ?? "http://localhost:8008";
const billingBase =
  process.env.NEXT_PUBLIC_BILLING_BASE ?? "http://localhost:8007";

test.describe("security-smoke", () => {
  test("API Core /me sem Bearer → 401", async ({ request }) => {
    const res = await request.get(`${coreBase}/api/v1/me`, {
      headers: { Accept: "application/json" },
    });
    expect(res.status()).toBe(401);
  });

  test("API Core /me com Bearer lixo → 401", async ({ request }) => {
    const res = await request.get(`${coreBase}/api/v1/me`, {
      headers: {
        Accept: "application/json",
        Authorization: "Bearer totally-invalid-token",
      },
    });
    expect(res.status()).toBe(401);
  });

  test("Analytics overview sem auth → 401", async ({ request }) => {
    const res = await request.get(
      `${analyticsBase}/api/v1/analytics/overview?period=30`,
      { headers: { Accept: "application/json" } },
    );
    expect(res.status()).toBe(401);
  });

  test("Billing plans sem auth → 401", async ({ request }) => {
    const res = await request.get(`${billingBase}/api/v1/billing/plans`, {
      headers: { Accept: "application/json" },
    });
    expect([401, 404]).toContain(res.status());
    // 404 se rota diferente; nunca 200 anônimo
    expect(res.status()).not.toBe(200);
  });

  test("Login com credenciais inválidas não vaza stack/SQL", async ({
    request,
  }) => {
    const res = await request.post(`${coreBase}/api/v1/auth/token`, {
      data: {
        email: "attacker@evil.test",
        password: "' OR 1=1 --",
        device_name: "vuln-smoke",
      },
      headers: { Accept: "application/json" },
    });
    expect(res.status()).toBe(401);
    const text = await res.text();
    expect(text.toLowerCase()).not.toMatch(/sqlstate|stack trace|select \*|pdoexception/);
  });

  test("XSS refletido no login: payload não executa como HTML", async ({
    page,
  }) => {
    const payload = '<img src=x onerror=alert(1) data-xss="1">';
    let dialogOpened = false;
    page.on("dialog", async (dialog) => {
      dialogOpened = true;
      await dialog.dismiss();
    });

    await page.goto("/");
    const accept = page.getByRole("button", { name: /aceito|accept|acepto/i });
    if (await accept.isVisible().catch(() => false)) {
      await accept.click();
    }
    await page.locator("#email").fill(payload);
    await page.locator("#password").fill("x");
    await page.getByRole("button", { name: /Continuar|Continue/i }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('img[data-xss="1"]')).toHaveCount(0);
    expect(dialogOpened).toBe(false);
  });

  test("CORS: Origin não allowlisted não recebe ACAO permissivo", async ({
    request,
  }) => {
    const res = await request.fetch(`${coreBase}/api/v1/me`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://evil.example",
        "Access-Control-Request-Method": "GET",
        Accept: "application/json",
      },
    });
    const acao = res.headers()["access-control-allow-origin"];
    if (acao) {
      expect(acao).not.toBe("*");
      expect(acao).not.toBe("https://evil.example");
    }
  });

  test("IDOR leve: /me com token válido não retorna outro user_id forjado por header", async ({
    request,
  }) => {
    const email = process.env.NEXUS_DEMO_EMAIL ?? "demo@nexus.local";
    const password = process.env.NEXUS_DEMO_PASSWORD ?? "demo123456";
    const tokenRes = await request.post(`${coreBase}/api/v1/auth/token`, {
      data: { email, password, device_name: "vuln-idor" },
      headers: { Accept: "application/json" },
    });
    expect(tokenRes.ok(), await tokenRes.text()).toBeTruthy();
    const { token, default_tenant_id } = await tokenRes.json();

    const me = await request.get(`${coreBase}/api/v1/me`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        "X-Tenant-Id": default_tenant_id,
        "X-User-Id": "999999",
      },
    });
    expect(me.ok()).toBeTruthy();
    const body = await me.json();
    expect(body.user_id).not.toBe(999999);
  });
});

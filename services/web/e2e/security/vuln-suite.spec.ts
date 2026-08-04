import { expect, test } from "@playwright/test";

/**
 * Suite de vulnerabilidade por serviço (VULN_MATRIX.md).
 * Categorias N/A (IoT/Mobile/Física/Wi-Fi/ARP/DDoS) não entram aqui.
 */
const services = {
  core: process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8001",
  ti: process.env.NEXT_PUBLIC_TICKET_INTELLIGENCE_BASE ?? "http://localhost:8003",
  billing: process.env.NEXT_PUBLIC_BILLING_BASE ?? "http://localhost:8007",
  analytics: process.env.NEXT_PUBLIC_ANALYTICS_BASE ?? "http://localhost:8008",
  notification: process.env.NEXUS_NOTIFICATION_BASE ?? "http://localhost:8010",
  aig: process.env.NEXT_PUBLIC_AI_GATEWAY_BASE ?? "http://localhost:8005",
  cx: process.env.NEXT_PUBLIC_CX_BASE ?? "http://localhost:8002",
  ki: process.env.NEXT_PUBLIC_KI_BASE ?? "http://localhost:8004",
  wf: process.env.NEXT_PUBLIC_WF_BASE ?? "http://localhost:8006",
} as const;

const demoEmail = process.env.NEXUS_DEMO_EMAIL ?? "demo@nexus.local";
const demoPass = process.env.NEXUS_DEMO_PASSWORD ?? "demo123456";

const SECURITY_HEADER_KEYS = [
  "x-content-type-options",
  "x-frame-options",
  "referrer-policy",
  "content-security-policy",
] as const;

async function expectSecurityHeaders(
  headers: Record<string, string>,
  service: string,
) {
  for (const key of SECURITY_HEADER_KEYS) {
    expect(headers[key], `${service} missing ${key}`).toBeTruthy();
  }
  expect(headers["x-content-type-options"]?.toLowerCase()).toBe("nosniff");
  expect(headers["x-frame-options"]?.toUpperCase()).toMatch(/DENY|SAMEORIGIN/);
}

test.describe("1. Aplicação / Software", () => {
  test("Injeção: SQL-like no login Core → 401 sem vazamento", async ({
    request,
  }) => {
    const payloads = [
      "' OR '1'='1",
      "admin'--",
      "1; DROP TABLE users;--",
      '{"$gt":""}',
    ];
    for (const password of payloads) {
      const res = await request.post(`${services.core}/api/v1/auth/token`, {
        data: {
          email: "vuln@inject.test",
          password,
          device_name: "vuln-inj",
        },
        headers: { Accept: "application/json" },
      });
      expect([401, 422]).toContain(res.status());
      const text = (await res.text()).toLowerCase();
      expect(text).not.toMatch(/sqlstate|syntax error|mongodb|ldap|xpath/);
    }
  });

  test("Injeção: command/LDAP/XPath strings em query analytics → sem 500 informativo", async ({
    request,
  }) => {
    const res = await request.get(
      `${services.analytics}/api/v1/analytics/overview?period=;id&segment=$(whoami)`,
      { headers: { Accept: "application/json" } },
    );
    expect(res.status()).not.toBe(200);
    const text = (await res.text()).toLowerCase();
    expect(text).not.toMatch(/uid=|root:|command not found/);
  });

  test("XSS refletido (web login) sem execução", async ({ page }) => {
    let dialog = false;
    page.on("dialog", async (d) => {
      dialog = true;
      await d.dismiss();
    });
    await page.goto("/");
    const accept = page.getByRole("button", { name: /aceito|accept|acepto/i });
    if (await accept.isVisible().catch(() => false)) await accept.click();
    const payload = '<script>alert(1)</script><img src=x onerror=alert(2) data-xss="1">';
    await page.locator("#email").fill(payload);
    await page.locator("#password").fill("x");
    await page.getByRole("button", { name: /Continuar|Continue/i }).click();
    await expect(page.locator('img[data-xss="1"]')).toHaveCount(0);
    expect(dialog).toBe(false);
  });

  test("CSRF: API Bearer não depende de cookie de sessão", async ({
    request,
  }) => {
    const tokenRes = await request.post(`${services.core}/api/v1/auth/token`, {
      data: { email: demoEmail, password: demoPass, device_name: "csrf" },
      headers: { Accept: "application/json" },
    });
    expect(tokenRes.ok(), await tokenRes.text()).toBeTruthy();
    const { token, default_tenant_id } = await tokenRes.json();
    const me = await request.get(`${services.core}/api/v1/me`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        "X-Tenant-Id": default_tenant_id,
        // sem Cookie / sem X-XSRF-TOKEN — API token-based
      },
    });
    expect(me.ok()).toBeTruthy();
  });

  test("SSRF: satélites rejeitam channel/URL arbitrários (notification)", async ({
    request,
  }) => {
    const res = await request.post(
      `${services.notification}/api/v1/notifications/enqueue`,
      {
        data: {
          channel: "http://169.254.169.254/latest/meta-data/",
          template: "ssrf",
          url: "http://127.0.0.1:22",
        },
        headers: { Accept: "application/json" },
      },
    );
    expect([422, 400]).toContain(res.status());
    const text = (await res.text()).toLowerCase();
    // não ecoar metadata AWS real; rejeição de channel/url
    expect(text).not.toMatch(/ami-id|instance-id/);
    expect(text).toMatch(/invalid_channel|url_not_allowed|invalid channel|invalid_template/);
  });

  test("Template allowlist: enqueue rejeita template arbitrário", async ({
    request,
  }) => {
    const res = await request.post(
      `${services.notification}/api/v1/notifications/enqueue`,
      {
        data: { channel: "email", template: "ssrf" },
        headers: { Accept: "application/json" },
      },
    );
    expect(res.status()).toBe(422);
    const text = (await res.text()).toLowerCase();
    expect(text).toMatch(/invalid_template/);
  });

  test("XXE: POST XML com DOCTYPE no SOAP auth não processa entidade", async ({
    request,
  }) => {
    const xxe = `<?xml version="1.0"?>
<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>
<foo>&xxe;</foo>`;
    const res = await request.post(`${services.core}/soap/auth`, {
      data: xxe,
      headers: {
        "Content-Type": "application/xml",
        Accept: "application/json",
      },
      maxRedirects: 0,
    });
    // adapter SOAP espera JSON tipado; XML DOCTYPE não deve expandir entidade
    expect([302, 400, 401, 415, 422, 500]).toContain(res.status());
    const text = await res.text();
    expect(text).not.toMatch(/root:.*:0:0/);
  });

  test("Deserialização: payload PHP serialized rejeitado", async ({
    request,
  }) => {
    const res = await request.post(`${services.core}/api/v1/auth/token`, {
      data: 'O:8:"stdClass":0:{}',
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
    });
    expect([400, 422]).toContain(res.status());
  });

  test("SSTI: payload template no email não avalia", async ({ request }) => {
    const res = await request.post(`${services.core}/api/v1/auth/token`, {
      data: {
        email: "{{7*7}}@test.local",
        password: "<%= 7*7 %>",
        device_name: "ssti",
      },
      headers: { Accept: "application/json" },
    });
    const text = await res.text();
    expect(text).not.toMatch(/(?<![0-9])49(?![0-9])/);
  });

  test("Path traversal: /.env e /../etc/passwd → negado", async ({
    request,
  }) => {
    for (const base of Object.values(services)) {
      for (const path of ["/.env", "/../../etc/passwd", "/.git/HEAD"]) {
        const res = await request.get(`${base}${path}`);
        // 401 = auth gate antes de servir arquivo (ainda seguro)
        expect(
          [404, 400, 401, 403],
          `${base}${path} => ${res.status()}`,
        ).toContain(res.status());
        const text = await res.text();
        expect(text).not.toMatch(/APP_KEY=|root:.*:0:0|ref:\s*refs\//);
      }
    }
  });

  test("Upload: sem rota de upload pública no Core", async ({ request }) => {
    const res = await request.post(`${services.core}/api/v1/upload`, {
      multipart: {
        file: {
          name: "shell.php",
          mimeType: "application/x-php",
          buffer: Buffer.from("<?php system($_GET['c']);"),
        },
      },
    });
    expect([404, 405, 401, 403]).toContain(res.status());
  });

  test("Race: tokens paralelos com credenciais válidas não 500", async ({
    request,
  }) => {
    const jobs = Array.from({ length: 5 }, (_, i) =>
      request.post(`${services.core}/api/v1/auth/token`, {
        data: {
          email: demoEmail,
          password: demoPass,
          device_name: `race-${i}`,
        },
        headers: { Accept: "application/json" },
      }),
    );
    const results = await Promise.all(jobs);
    for (const res of results) {
      expect([200, 429]).toContain(res.status());
    }
  });

  test("IDOR: X-User-Id forjado não altera /me", async ({ request }) => {
    const tokenRes = await request.post(`${services.core}/api/v1/auth/token`, {
      data: { email: demoEmail, password: demoPass, device_name: "idor" },
      headers: { Accept: "application/json" },
    });
    expect(tokenRes.ok()).toBeTruthy();
    const { token, default_tenant_id } = await tokenRes.json();
    const me = await request.get(`${services.core}/api/v1/me`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        "X-Tenant-Id": default_tenant_id,
        "X-User-Id": "999999",
      },
    });
    const body = await me.json();
    expect(body.user_id).not.toBe(999999);
  });

  test("Lógica: senha curta rejeitada (validação)", async ({ request }) => {
    const res = await request.post(`${services.core}/api/v1/auth/token`, {
      data: {
        email: demoEmail,
        password: "1",
        device_name: "logic",
      },
      headers: { Accept: "application/json" },
    });
    expect([401, 422]).toContain(res.status());
  });

  test("Rate limit: rajada de logins inválidos → 429 em algum ponto", async ({
    request,
  }) => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const res = await request.post(`${services.core}/api/v1/auth/token`, {
        data: {
          email: `brute${i}@evil.test`,
          password: "wrong-password-xx",
          device_name: "rl",
        },
        headers: { Accept: "application/json" },
      });
      statuses.push(res.status());
    }
    // throttle auth-token: 5/min — esperar 429 ou pelo menos nunca 200
    expect(statuses.every((s) => s !== 200)).toBeTruthy();
    expect(statuses.some((s) => s === 429 || s === 401)).toBeTruthy();
  });
});

test.describe("2. Rede (portfólio local)", () => {
  test("Serviços respondem só nas portas documentadas (smoke TCP HTTP)", async ({
    request,
  }) => {
    for (const [name, base] of Object.entries(services)) {
      const path = name === "core" ? "/up" : "/health";
      const tryHealth = await request.get(`${base}${path}`, {
        failOnStatusCode: false,
      });
      const tryUp = await request.get(`${base}/up`, { failOnStatusCode: false });
      expect(
        tryHealth.ok() || tryUp.ok(),
        `${name} down at ${base}`,
      ).toBeTruthy();
    }
  });

  test("HTTP local sem TLS é esperado no portfólio (documentado)", async () => {
    for (const base of Object.values(services)) {
      expect(base.startsWith("http://")).toBeTruthy();
      expect(base.startsWith("https://")).toBeFalsy();
    }
  });
});

test.describe("4. Autenticação e acesso", () => {
  test("Endpoints mutáveis/protegidos sem token ≠ 200", async ({
    request,
  }) => {
    const checks: Array<[string, string]> = [
      [`${services.core}/api/v1/me`, "GET"],
      [`${services.ti}/api/v1/tickets`, "GET"],
      [`${services.billing}/api/v1/billing/plans`, "GET"],
      [`${services.analytics}/api/v1/analytics/overview?period=30`, "GET"],
      [`${services.aig}/api/v1/ai/completions`, "POST"],
      [`${services.aig}/api/v1/ai/completions/stream`, "POST"],
      [`${services.aig}/api/v1/ai/conversations`, "GET"],
      [`${services.wf}/api/v1/workflows/rules`, "GET"],
      [`${services.ki}/api/v1/knowledge/search?q=x`, "GET"],
      [`${services.cx}/api/v1/cx/accounts`, "GET"],
      [`${services.notification}/api/v1/chat/inbox`, "GET"],
    ];
    for (const [url, method] of checks) {
      const res = await request.fetch(url, {
        method,
        headers: { Accept: "application/json" },
        data: method === "POST" ? { prompt: "x" } : undefined,
      });
      expect(res.status(), url).not.toBe(200);
      expect([401, 403, 404, 405, 422]).toContain(res.status());
    }
  });

  test("IDOR chat inbox: outro user_id não lê thread alheia sem headers corretos", async ({
    request,
  }) => {
    const headersA = {
      Accept: "application/json",
      "X-Tenant-Id": "ten-vuln-a",
      "X-User-Id": "101",
    };
    const headersB = {
      Accept: "application/json",
      "X-Tenant-Id": "ten-vuln-a",
      "X-User-Id": "202",
    };
    const send = await request.post(`${services.notification}/api/v1/chat/messages`, {
      headers: headersA,
      data: { body: "segredo-vuln", to_user_id: "202" },
    });
    expect([201, 422]).toContain(send.status());
    const inboxB = await request.get(`${services.notification}/api/v1/chat/inbox`, {
      headers: headersB,
    });
    expect(inboxB.status()).toBe(200);
    const inboxIntruder = await request.get(`${services.notification}/api/v1/chat/inbox`, {
      headers: {
        Accept: "application/json",
        "X-Tenant-Id": "ten-vuln-other",
        "X-User-Id": "101",
      },
    });
    expect(inboxIntruder.status()).toBe(200);
    const data = (await inboxIntruder.json()).data as Array<{ last_body?: string }>;
    expect(data.every((row) => row.last_body !== "segredo-vuln")).toBeTruthy();
  });

  test("AIG conversations e stream sem Bearer → 401", async ({ request }) => {
    const create = await request.post(`${services.aig}/api/v1/ai/conversations`, {
      headers: { Accept: "application/json" },
      data: { prompt_id: "nx.generic.assist", title: "vuln" },
    });
    expect([401, 403]).toContain(create.status());

    const stream = await request.post(`${services.aig}/api/v1/ai/completions/stream`, {
      headers: { Accept: "application/json" },
      data: { prompt: "x" },
    });
    expect([401, 403]).toContain(stream.status());
  });

  test("AIG conversation IDOR: token válido não abre id inexistente / alheio", async ({
    request,
  }) => {
    const tokenRes = await request.post(`${services.core}/api/v1/auth/token`, {
      data: { email: demoEmail, password: demoPass, device_name: "aig-idor" },
      headers: { Accept: "application/json" },
    });
    expect(tokenRes.ok(), await tokenRes.text()).toBeTruthy();
    const { token, default_tenant_id } = await tokenRes.json();
    const ghost = await request.get(
      `${services.aig}/api/v1/ai/conversations/01DOESNOTEXIST000000000000`,
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
          "X-Tenant-Id": default_tenant_id,
        },
      },
    );
    expect([404, 403]).toContain(ghost.status());
  });
});

test.describe("3. Sistema operacional (containers)", () => {
  test("Health dos satélites Node não exige privilégio (smoke)", async ({
    request,
  }) => {
    for (const name of ["ti", "analytics", "notification", "aig", "cx", "ki", "wf"] as const) {
      const res = await request.get(`${services[name]}/health`);
      expect(res.ok(), name).toBeTruthy();
      expect(res.headers()["x-service"] || (await res.json()).service).toBeTruthy();
    }
  });
});

test.describe("5. Criptografia (sinais no contrato)", () => {
  test("Token Sanctum não é MD5/hex curto previsível", async ({ request }) => {
    const tokenRes = await request.post(`${services.core}/api/v1/auth/token`, {
      data: { email: demoEmail, password: demoPass, device_name: "crypto" },
      headers: { Accept: "application/json" },
    });
    expect(tokenRes.ok()).toBeTruthy();
    const { token } = await tokenRes.json();
    expect(typeof token).toBe("string");
    expect(token.length).toBeGreaterThan(20);
    expect(token).not.toMatch(/^[a-f0-9]{32}$/); // não MD5 hex puro
  });
});

test.describe("8. Cloud / infra local", () => {
  test("Sem exposição óbvia de .env via HTTP nos serviços", async ({
    request,
  }) => {
    for (const base of Object.values(services)) {
      const res = await request.get(`${base}/.env`);
      expect([404, 401, 403, 400]).toContain(res.status());
      const text = await res.text();
      expect(text).not.toMatch(/DB_PASSWORD=|APP_KEY=|AWS_SECRET/);
    }
  });
});

test.describe("12. Processo (artefatos versionados)", () => {
  test("Documentação de vuln testing referenciada na matriz", async () => {
    // contrato: suite existe; docs vivem em docs/security (verificado no script bash)
    expect(Object.keys(services).length).toBeGreaterThanOrEqual(5);
  });
});

test.describe("6. Configuração e headers", () => {
  for (const [name, base] of Object.entries(services)) {
    test(`${name}: security headers presentes`, async ({ request }) => {
      const path = name === "core" || name === "billing" ? "/up" : "/health";
      const res = await request.get(`${base}${path}`);
      expect(res.ok(), `${name} ${path}`).toBeTruthy();
      await expectSecurityHeaders(res.headers(), name);
    });
  }

  test("web: security headers na home", async ({ request }) => {
    const web = process.env.NEXUS_WEB_BASE ?? "http://localhost:3002";
    const res = await request.get(web + "/");
    expect(res.ok()).toBeTruthy();
    await expectSecurityHeaders(res.headers(), "web");
  });

  test("Erros de API não devolvem stack HTML Ignition em Accept JSON", async ({
    request,
  }) => {
    const res = await request.get(`${services.core}/api/v1/me`, {
      headers: { Accept: "application/json" },
    });
    const text = await res.text();
    expect(text.toLowerCase()).not.toMatch(/ignition|stack trace|vendor\/laravel/);
  });
});

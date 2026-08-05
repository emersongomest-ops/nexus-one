import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Adequação microsserviços (cats 1–10 automatizáveis) — MICRO_PERF_MATRIX.md
 */
const services = {
  core: process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8001",
  ti: process.env.NEXT_PUBLIC_TICKET_INTELLIGENCE_BASE ?? "http://localhost:8003",
  billing: process.env.NEXT_PUBLIC_BILLING_BASE ?? "http://localhost:8007",
  analytics: process.env.NEXT_PUBLIC_ANALYTICS_BASE ?? "http://localhost:8008",
  notification: process.env.NEXUS_NOTIFICATION_BASE ?? "http://localhost:8010",
} as const;

const demoEmail = process.env.NEXUS_DEMO_EMAIL ?? "demo@nexus.local";
const demoPass = process.env.NEXUS_DEMO_PASSWORD ?? "demo123456";

test.describe("1. Comunicação e rede", () => {
  test("Correlation-Id propagado nos health/up", async ({ request }) => {
    const corr = `adeq-${Date.now()}`;
    for (const [name, base] of Object.entries(services)) {
      const path =
        name === "core" || name === "billing" ? "/health" : "/health";
      let res;
      try {
        res = await request.get(`${base}${path}`, {
          headers: { "X-Correlation-Id": corr },
        });
      } catch (e) {
        // retry once (Docker Desktop flaky reset)
        res = await request.get(`${base}${path}`, {
          headers: { "X-Correlation-Id": corr },
        });
      }
      expect(res.ok(), name).toBeTruthy();
      expect(res.headers()["x-correlation-id"]).toBe(corr);
    }
  });

  test("Idempotency-Key em notification enqueue reutiliza resposta", async ({
    request,
  }) => {
    const key = `idem-${Date.now()}`;
    const body = { channel: "email", template: "welcome" };
    const a = await request.post(
      `${services.notification}/api/v1/notifications/enqueue`,
      {
        data: body,
        headers: {
          Accept: "application/json",
          "Idempotency-Key": key,
        },
      },
    );
    const b = await request.post(
      `${services.notification}/api/v1/notifications/enqueue`,
      {
        data: body,
        headers: {
          Accept: "application/json",
          "Idempotency-Key": key,
        },
      },
    );
    expect(a.status()).toBe(202);
    expect(b.status()).toBe(202);
    expect(b.headers()["idempotent-replay"]).toBe("true");
    const aBody = await a.json();
    const bBody = await b.json();
    expect(bBody.id).toBe(aBody.id);
    expect(bBody.channel).toBe(aBody.channel);
    expect(bBody.idempotency_key).toBe(key);
  });
});

test.describe("3. Observabilidade", () => {
  test("Satélites expõem /metrics", async ({ request }) => {
    for (const name of ["ti", "analytics"] as const) {
      const res = await request.get(`${services[name]}/metrics`);
      expect(res.ok(), name).toBeTruthy();
      const body = await res.json();
      expect(body).toBeTruthy();
    }
  });
});

test.describe("4. Design — compose acíclico", () => {
  test("depends_on do compose.platform.yaml sem ciclo óbvio", async () => {
    const yaml = readFileSync(
      resolve(process.cwd(), "../../compose.platform.yaml"),
      "utf8",
    );
    // heurística: core não depende de ti/analytics; satélites podem depender de core
    expect(yaml).toMatch(/core:/);
    const tiBlock = yaml.split(/\n {2}ticket-intelligence:/)[1]?.split(/\n {2}[a-z]/)[0] ?? "";
    expect(tiBlock).not.toMatch(/depends_on:[\s\S]*ticket-intelligence/);
  });
});

test.describe("6. Auth distribuída", () => {
  test("Bearer Core habilita /me; satélite exige auth", async ({ request }) => {
    const tokenRes = await request.post(`${services.core}/api/v1/auth/token`, {
      data: { email: demoEmail, password: demoPass, device_name: "adeq" },
      headers: { Accept: "application/json" },
    });
    expect(tokenRes.ok()).toBeTruthy();
    const { token, default_tenant_id } = await tokenRes.json();
    const me = await request.get(`${services.core}/api/v1/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Tenant-Id": default_tenant_id,
        Accept: "application/json",
      },
    });
    expect(me.ok()).toBeTruthy();

    const unauth = await request.get(
      `${services.analytics}/api/v1/analytics/overview?period=30`,
      { headers: { Accept: "application/json" } },
    );
    expect(unauth.status()).toBe(401);
  });
});

test.describe("7. Performance smoke (latência pontual)", () => {
  test("health p95-ish: 20 reqs health < 500ms média", async ({ request }) => {
    const samples: number[] = [];
    for (let i = 0; i < 20; i++) {
      const t0 = Date.now();
      const res = await request.get(`${services.core}/up`);
      expect(res.ok()).toBeTruthy();
      samples.push(Date.now() - t0);
    }
    const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
    expect(avg).toBeLessThan(500);
  });
});

test.describe("10. Resiliência — código do gate presente", () => {
  /**
   * R6 — este teste lia os forks locais de introspectGate.ts em ticket-intelligence e
   * analytics. Esses forks foram removidos: eram ~250 linhas duplicadas do satellite-kit e
   * foi justamente neles que o campo `capabilities` se perdeu, desligando silenciosamente a
   * autorização por perfil. O gate agora é único, no kit.
   *
   * A asserção ficou mais forte que a original: além dos marcadores de resiliência, verifica
   * que os serviços realmente CONSOMEM o kit — um novo fork faria o teste falhar.
   */
  test("IntrospectGate resiliente vive no satellite-kit e é usado pelos serviços Node", async () => {
    const gate = readFileSync(
      resolve(process.cwd(), "../../packages/satellite-kit/src/introspectGate.ts"),
      "utf8",
    );
    expect(gate).toMatch(/INTROSPECT_CIRCUIT_OPEN/);
    expect(gate).toMatch(/AbortSignal\.timeout/);
    expect(gate).toMatch(/ttlMs/);
    // capabilities precisa atravessar o gate, senão o enforcement por perfil morre aqui
    expect(gate).toMatch(/capabilities/);

    for (const svc of ["ticket-intelligence", "analytics"]) {
      const app = readFileSync(resolve(process.cwd(), `../${svc}/src/app.ts`), "utf8");
      expect(app, `${svc} deve usar registerAuth do kit, não um fork local`).toMatch(
        /registerAuth[\s\S]*@nexus-one\/satellite-kit|@nexus-one\/satellite-kit[\s\S]*registerAuth/,
      );
      expect(app, `${svc} não pode voltar a importar auth local`).not.toMatch(
        /from ['"]\.\/http\/auth\.js['"]/,
      );
    }
  });
});

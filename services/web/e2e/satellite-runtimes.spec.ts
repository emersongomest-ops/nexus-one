import { expect, test } from "@playwright/test";

const coreBase = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8001";
const cxBase = process.env.NEXT_PUBLIC_CX_BASE ?? "http://localhost:8002";
const kiBase = process.env.NEXT_PUBLIC_KI_BASE ?? "http://localhost:8004";
const aigBase =
  process.env.NEXT_PUBLIC_AI_GATEWAY_BASE ?? "http://localhost:8005";
const wfBase = process.env.NEXT_PUBLIC_WF_BASE ?? "http://localhost:8006";
const email = process.env.NEXUS_DEMO_EMAIL ?? "demo@nexus.local";
const password = process.env.NEXUS_DEMO_PASSWORD ?? "demo123456";

test.describe("scaffold→runtime satélites (CX/KI/AIG/WF)", () => {
  test("health públicos", async ({ request }) => {
    for (const [name, base] of [
      ["cx", cxBase],
      ["ki", kiBase],
      ["aig", aigBase],
      ["wf", wfBase],
    ] as const) {
      const res = await request.get(`${base}/health`);
      expect(res.status(), `${name} health`).toBe(200);
      expect((await res.json()).status).toBe("ok");
    }
  });

  test("Bearer Core → domínio autenticado", async ({ request }) => {
    test.setTimeout(90_000);
    const corr = `sat-${Date.now()}`;
    const tokenRes = await request.post(`${coreBase}/api/v1/auth/token`, {
      data: { email, password, device_name: "pw-sat" },
      headers: { Accept: "application/json", "X-Correlation-Id": corr },
    });
    if (!tokenRes.ok()) {
      test.skip(true, "Core auth unavailable");
    }
    const { token, default_tenant_id } = await tokenRes.json();
    const auth = {
      Authorization: `Bearer ${token}`,
      "X-Tenant-Id": default_tenant_id as string,
      "X-Correlation-Id": corr,
      Accept: "application/json",
    };

    const cx = await request.get(`${cxBase}/api/v1/cx/summary`, { headers: auth });
    expect(cx.status(), await cx.text()).toBe(200);

    const aig = await request.post(`${aigBase}/api/v1/ai/completions`, {
      headers: auth,
      data: { prompt: "boleto venceu?", prompt_id: "nx.finance.boleto" },
    });
    expect(aig.status(), await aig.text()).toBe(200);
    expect((await aig.json()).citations.length).toBeGreaterThan(0);

    const wf = await request.get(`${wfBase}/api/v1/workflows/rules`, {
      headers: auth,
    });
    expect(wf.status(), await wf.text()).toBe(200);

    const ingest = await request.post(`${kiBase}/api/v1/knowledge/documents`, {
      headers: auth,
      data: { title: "FAQ", body: "Como pagar boleto" },
    });
    expect(ingest.status(), await ingest.text()).toBe(201);

    const search = await request.get(`${kiBase}/api/v1/knowledge/search?q=boleto`, {
      headers: auth,
    });
    expect(search.status(), await search.text()).toBe(200);

    const context = await request.post(`${kiBase}/api/v1/knowledge/context`, {
      headers: auth,
      data: { query: "boleto", limit: 5 },
    });
    expect(context.status(), await context.text()).toBe(200);
    const ctxBody = await context.json();
    expect(ctxBody.context_pack).toBeTruthy();
    expect(Array.isArray(ctxBody.citations)).toBe(true);
  });

  test("sem Bearer → 401", async ({ request }) => {
    const res = await request.get(`${aigBase}/api/v1/ai/prompts`);
    expect(res.status()).toBe(401);
  });
});

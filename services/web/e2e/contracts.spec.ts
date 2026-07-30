import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Contract smoke — shape de respostas vs schemas versionados (sem Pact).
 * Validação estrutural leve (chaves obrigatórias + tipos).
 */
const core = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8001";
const notif = process.env.NEXUS_NOTIFICATION_BASE ?? "http://localhost:8010";
const email = process.env.NEXUS_DEMO_EMAIL ?? "demo@nexus.local";
const password = process.env.NEXUS_DEMO_PASSWORD ?? "demo123456";

function assertKeys(obj: Record<string, unknown>, keys: string[]) {
  for (const k of keys) {
    expect(obj, `missing ${k}`).toHaveProperty(k);
  }
}

test.describe("API contracts (leve)", () => {
  test("schemas JSON existem em docs/api/schemas", async () => {
    for (const f of [
      "auth-token-response.json",
      "me-response.json",
      "enqueue-notification-response.json",
    ]) {
      const raw = readFileSync(
        resolve(process.cwd(), `../../docs/api/schemas/${f}`),
        "utf8",
      );
      expect(JSON.parse(raw).$id).toBeTruthy();
    }
  });

  test("AuthToken + Me batem contrato", async ({ request }) => {
    const tokenRes = await request.post(`${core}/api/v1/auth/token`, {
      data: { email, password, device_name: "contract" },
      headers: { Accept: "application/json" },
    });
    expect(tokenRes.ok(), await tokenRes.text()).toBeTruthy();
    const tokenBody = await tokenRes.json();
    assertKeys(tokenBody, ["token", "token_type", "default_tenant_id"]);
    expect(typeof tokenBody.token).toBe("string");
    expect(tokenBody.token.length).toBeGreaterThan(20);

    const me = await request.get(`${core}/api/v1/me`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${tokenBody.token}`,
        "X-Tenant-Id": tokenBody.default_tenant_id,
      },
    });
    expect(me.ok(), await me.text()).toBeTruthy();
    const meBody = await me.json();
    assertKeys(meBody, ["user_id", "tenant_id"]);
    expect(Number.isInteger(meBody.user_id)).toBeTruthy();
  });

  test("Enqueue notification bate contrato", async ({ request }) => {
    const res = await request.post(`${notif}/api/v1/notifications/enqueue`, {
      data: { channel: "email", template: "contract" },
      headers: { Accept: "application/json" },
    });
    expect(res.status()).toBe(202);
    const body = await res.json();
    assertKeys(body, ["accepted", "id", "channel", "status"]);
    expect(body.accepted).toBe(true);
    expect(["email", "sms", "push"]).toContain(body.channel);
  });
});

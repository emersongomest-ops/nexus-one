import { expect, test } from "@playwright/test";

const notif =
  process.env.NEXUS_NOTIFICATION_BASE ?? "http://localhost:8010";

test.describe("notification outbox + rabbit", () => {
  test("enqueue → published → delivered (poll)", async ({ request }) => {
    test.setTimeout(45_000);
    const key = `e2e-${Date.now()}`;
    const res = await request.post(`${notif}/api/v1/notifications/enqueue`, {
      data: { channel: "email", template: "e2e-welcome" },
      headers: {
        Accept: "application/json",
        "Idempotency-Key": key,
        "X-Correlation-Id": key,
      },
    });
    expect(res.status(), await res.text()).toBe(202);
    const body = await res.json();
    expect(body.id).toBeTruthy();
    expect(body.status).toBe("pending");

    let delivered = false;
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      const d = await request.get(
        `${notif}/api/v1/notifications/delivered/${body.id}`,
        { headers: { Accept: "application/json" } },
      );
      if (d.status() === 200) {
        const j = await d.json();
        expect(j.outbox_id).toBe(body.id);
        expect(j.channel).toBe("email");
        delivered = true;
        break;
      }
    }
    expect(delivered, "message not delivered within 30s").toBeTruthy();

    const metrics = await request.get(`${notif}/metrics`);
    expect(metrics.ok()).toBeTruthy();
    const m = await metrics.json();
    expect(m.delivered).toBeGreaterThan(0);
  });
});

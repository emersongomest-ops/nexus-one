/**
 * U7 — smoke: login → critical workspace tabs render without crash.
 * Run: npx playwright test e2e/workspace-ui-smoke.spec.ts
 */
import { expect, test } from "@playwright/test";

const EMAIL = process.env.NEXUS_DEMO_EMAIL ?? "demo@nexus.local";
const PASS = process.env.NEXUS_DEMO_PASSWORD ?? "demo123456";

async function waitLoginHydrated(page: import("@playwright/test").Page) {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await expect(page.getByTestId("login-form")).toHaveAttribute(
    "data-hydrated",
    "1",
    { timeout: 30000 },
  );
}

async function dismissPrivacyIfPresent(page: import("@playwright/test").Page) {
  const accept = page.getByRole("button", { name: /Aceito|Accept|Acepto/i });
  if (await accept.isVisible().catch(() => false)) {
    await accept.click();
  }
}

async function login(page: import("@playwright/test").Page) {
  await page.goto("/");
  await waitLoginHydrated(page);
  await dismissPrivacyIfPresent(page);
  await page.locator("#email").fill(EMAIL);
  await page.locator("#password").fill(PASS);
  await page.locator("#email").dispatchEvent("input");
  await page.locator("#password").dispatchEvent("input");
  await page.getByRole("button", { name: /Continuar|Continue/i }).click();
  await expect(page).toHaveURL(/\/workspace/, { timeout: 60000 });
  await dismissPrivacyIfPresent(page);
}

async function openNav(
  page: import("@playwright/test").Page,
  name: RegExp,
) {
  const primary = page.getByRole("button", { name }).first();
  if (await primary.isVisible().catch(() => false)) {
    await primary.click();
    return;
  }
  const more = page.getByTestId("nav-more");
  await expect(more).toBeVisible({ timeout: 10000 });
  await more.click();
  const item = page.getByRole("menuitem", { name }).first();
  await expect(item).toBeVisible({ timeout: 10000 });
  await item.click();
}

test.describe("workspace UI smoke U7", () => {
  test.describe.configure({ mode: "serial" });
  test.setTimeout(180_000);

  test("critical tabs render", async ({ page }) => {
    await login(page);

    await expect(page.locator(".nx-dash")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("kpi-revenue")).toBeVisible({ timeout: 25000 });

    await openNav(page, /Tickets|Chamados/i);
    await expect(page.getByTestId("tickets-panel")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("tickets-toolbar")).toBeVisible();
    await expect(
      page.locator(
        '[data-testid="tickets-empty"], [data-testid="tickets-dashboard"], .nx-ticket-inbox__item',
      ).first(),
    ).toBeVisible({ timeout: 25000 });

    await openNav(page, /Base|Knowledge|Conhecimento/i);
    await expect(page.getByTestId("knowledge-panel")).toBeVisible({ timeout: 15000 });

    await openNav(page, /Kanban/i);
    await expect(page.getByTestId("work-kanban-panel")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("work-board-select")).toBeVisible();

    const more = page.getByTestId("nav-more");
    if (await more.isVisible().catch(() => false)) {
      await more.click();
      const members = page.getByRole("menuitem", {
        name: /^(Membros|Members|Miembros)$/i,
      });
      if (await members.isVisible().catch(() => false)) {
        await members.click();
        await expect(page.getByTestId("team-panel")).toBeVisible({ timeout: 15000 });
      } else {
        await page.keyboard.press("Escape");
      }

      await more.click();
      const audit = page.getByRole("menuitem", { name: /Auditoria|Audit/i });
      if (await audit.isVisible().catch(() => false)) {
        await audit.click();
        await expect(page.getByTestId("audit-logs-panel")).toBeVisible({
          timeout: 15000,
        });
      } else {
        await page.keyboard.press("Escape");
      }

      await more.click();
      const diag = page.getByRole("menuitem", {
        name: /Diagnóstico|Diagnostics/i,
      });
      if (await diag.isVisible().catch(() => false)) {
        await diag.click();
        await expect(page.getByTestId("services-hub")).toBeVisible({ timeout: 15000 });
      } else {
        await page.keyboard.press("Escape");
      }
    }
  });
});

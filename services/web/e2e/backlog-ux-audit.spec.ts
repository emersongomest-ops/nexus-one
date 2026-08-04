/**
 * U0 — backlog UX visual audit: login + open key workspace panels, save screenshots.
 * Run: cd services/web && npx playwright test e2e/backlog-ux-audit.spec.ts
 */
import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const EMAIL = process.env.NEXUS_DEMO_EMAIL ?? "demo@nexus.local";
const PASS = process.env.NEXUS_DEMO_PASSWORD ?? "demo123456";
const shotDir = path.join("e2e", "screenshots", "backlog-ux");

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

async function shot(page: import("@playwright/test").Page, name: string) {
  fs.mkdirSync(shotDir, { recursive: true });
  await page.screenshot({
    path: path.join(shotDir, name),
    fullPage: true,
  });
}

async function openNav(
  page: import("@playwright/test").Page,
  tabTestIdOrLabel: RegExp | string,
) {
  // primary tabs or Mais menu
  const primary = page.getByRole("button", { name: tabTestIdOrLabel }).first();
  if (await primary.isVisible().catch(() => false)) {
    await primary.click();
    return;
  }
  const more = page.getByTestId("nav-more");
  if (await more.isVisible().catch(() => false)) {
    await more.click();
    const item = page.getByRole("menuitem", { name: tabTestIdOrLabel }).first();
    await expect(item).toBeVisible({ timeout: 10000 });
    await item.click();
  }
}

test.describe("backlog UX audit U0", () => {
  test.describe.configure({ mode: "serial" });
  test.setTimeout(180_000);

  test("capture workspace panels", async ({ page }) => {
    await login(page);
    await expect(
      page.getByTestId("kpi-revenue").or(page.getByTestId("dashboard-loading")),
    ).toBeVisible({ timeout: 25000 });
    // Prefer KPIs when analytics answers; tolerate timeout/error UI.
    await page
      .getByTestId("kpi-revenue")
      .waitFor({ state: "visible", timeout: 20000 })
      .catch(() => undefined);
    await shot(page, "00-dashboard.png");

    await openNav(page, /Tickets|Chamados/i);
    await expect(page.getByTestId("tickets-panel")).toBeVisible({ timeout: 15000 });
    await page
      .getByTestId("tickets-toolbar")
      .waitFor({ state: "visible", timeout: 15000 });
    await page
      .locator(
        '[data-testid="tickets-empty"], [data-testid="tickets-dashboard"], .nx-ticket-inbox__item, .nx-loading',
      )
      .first()
      .waitFor({ state: "visible", timeout: 20000 })
      .catch(() => undefined);
    await page.waitForTimeout(800);
    await shot(page, "01-tickets.png");

    await openNav(page, /Base|Knowledge|Conhecimento/i);
    await expect(page.getByTestId("knowledge-panel")).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(800);
    await shot(page, "02-knowledge.png");

    await openNav(page, /Kanban|Work/i);
    await expect(page.getByTestId("work-kanban-panel")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("work-board-select")).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(800);
    await shot(page, "03-kanban.png");

    // Mais → Admin / System
    const more = page.getByTestId("nav-more");
    if (await more.isVisible().catch(() => false)) {
      await more.click();
      // Prefer Admin → Membros/Members (not Times ops / Equipes)
      const team = page.getByRole("menuitem", {
        name: /^(Membros|Members|Miembros)$/i,
      });
      if (await team.isVisible().catch(() => false)) {
        await team.click();
        await page.waitForTimeout(2500);
        await shot(page, "04-team.png");
      } else {
        await page.keyboard.press("Escape");
      }

      await more.click();
      const audit = page.getByRole("menuitem", { name: /Auditoria|Audit/i });
      if (await audit.isVisible().catch(() => false)) {
        await audit.click();
        await page.waitForTimeout(2500);
        await shot(page, "05-audit.png");
      } else {
        await page.keyboard.press("Escape");
      }

      await more.click();
      const logs = page.getByRole("menuitem", { name: /Logs app|App logs/i });
      if (await logs.isVisible().catch(() => false)) {
        await logs.click();
        await page.waitForTimeout(2500);
        await shot(page, "06-app-logs.png");
      } else {
        await page.keyboard.press("Escape");
      }

      await more.click();
      const tenants = page.getByRole("menuitem", {
        name: /Ambientes|Environments|Entornos/i,
      });
      if (await tenants.isVisible().catch(() => false)) {
        await tenants.click();
        await page.waitForTimeout(2500);
        await shot(page, "07-tenants.png");
      } else {
        await page.keyboard.press("Escape");
      }
    }

    const files = fs.readdirSync(shotDir).filter((f) => f.endsWith(".png"));
    expect(files.length).toBeGreaterThanOrEqual(6);
  });
});

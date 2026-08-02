import { expect, test } from "@playwright/test";

const EMAIL = process.env.NEXUS_DEMO_EMAIL ?? "demo@nexus.local";
const PASS = process.env.NEXUS_DEMO_PASSWORD ?? "demo123456";

async function login(page: import("@playwright/test").Page) {
  await page.goto("/");
  const accept = page.getByRole("button", { name: /Aceito|Accept|Acepto/i });
  if (await accept.isVisible().catch(() => false)) {
    await accept.click();
  }
  await page.locator("#email").fill(EMAIL);
  await page.locator("#password").fill(PASS);
  await page.getByRole("button", { name: /Continuar|Continue/i }).click();
  await expect(page).toHaveURL(/\/workspace/, { timeout: 60_000 });
  const accept2 = page.getByRole("button", { name: /Aceito|Accept|Acepto/i });
  if (await accept2.isVisible().catch(() => false)) {
    await accept2.click();
  }
}

async function openMore(page: import("@playwright/test").Page) {
  const more = page.getByTestId("nav-more");
  await expect(more).toBeVisible();
  if ((await more.getAttribute("aria-expanded")) !== "true") {
    await more.click();
  }
}

test.describe("MVP product workspace", () => {
  test.setTimeout(120_000);

  test("tenant switch changes KPIs; team + billing modules visible", async ({
    page,
  }) => {
    await login(page);

    await expect(page.getByTestId("nav-accounts")).toBeVisible();
    await expect(page.getByTestId("nav-tickets")).toBeVisible();
    await openMore(page);
    await expect(page.getByTestId("nav-team")).toBeVisible();
    await expect(page.getByTestId("nav-billing")).toBeVisible();
    await expect(page.getByTestId("nav-account")).toBeVisible();
    await expect(page.getByTestId("nav-diagnostics")).toBeVisible();

    await expect(page.getByTestId("kpi-revenue")).toBeVisible({ timeout: 45_000 });
    const revenueA = (await page.getByTestId("kpi-revenue").textContent())?.trim();
    const accountsA = (await page.getByTestId("kpi-accounts").textContent())?.trim();
    expect(revenueA).toBeTruthy();

    const tenant = page.getByTestId("tenant-switch");
    const options = await tenant.locator("option").allTextContents();
    expect(options.length).toBeGreaterThanOrEqual(2);
    const current = await tenant.inputValue();
    const other = await tenant.locator("option").nth(1).getAttribute("value");
    expect(other).toBeTruthy();
    if (other && other !== current) {
      await tenant.selectOption(other);
      await expect
        .poll(async () => (await page.getByTestId("kpi-revenue").textContent())?.trim(), {
          timeout: 45_000,
        })
        .not.toBe(revenueA);
      const accountsB = (await page.getByTestId("kpi-accounts").textContent())?.trim();
      expect(accountsB).not.toBe(accountsA);
    }

    await openMore(page);
    await page.getByTestId("nav-team").click();
    await expect(page.getByTestId("team-panel")).toBeVisible();
    await page.getByTestId("team-invite-open").click();
    await expect(page.getByTestId("team-invite-email")).toBeVisible();
    await expect(page.getByTestId("team-invite-password")).toBeVisible();

    await openMore(page);
    await page.getByTestId("nav-billing").click();
    await expect(page.getByTestId("billing-panel")).toBeVisible();
    await expect(page.getByTestId("billing-plan-starter")).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByTestId("billing-plan-pro")).toBeVisible();

    await openMore(page);
    await page.getByTestId("nav-account").click();
    await expect(page.getByTestId("account-panel")).toBeVisible();
    await expect(page.getByTestId("account-name")).toBeVisible();
  });
});

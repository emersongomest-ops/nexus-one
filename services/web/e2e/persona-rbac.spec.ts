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

test.describe("Demo HQ vs Partner agent personas", () => {
  test.setTimeout(120_000);

  test("Demo shows HQ nav; Partner hides team/billing and shows agent copy", async ({
    page,
  }) => {
    await login(page);

    await expect(page.getByTestId("persona-lede")).toBeVisible({
      timeout: 45_000,
    });
    await openMore(page);
    await expect(page.getByTestId("nav-team")).toBeVisible();
    await expect(page.getByTestId("nav-billing")).toBeVisible();
    await expect(page.getByTestId("nav-workflows")).toBeVisible();
    await expect(page.getByTestId("nav-notifications")).toBeVisible();
    await expect(page.getByTestId("nav-knowledge")).toBeVisible();
    await expect(page.getByTestId("nav-ai")).toBeVisible();
    await expect(page.getByTestId("nav-diagnostics")).toBeVisible();

    const tenant = page.getByTestId("tenant-switch");
    const options = tenant.locator("option");
    const count = await options.count();
    expect(count).toBeGreaterThanOrEqual(2);

    let partnerValue: string | null = null;
    for (let i = 0; i < count; i++) {
      const label = (await options.nth(i).textContent()) ?? "";
      if (/partner/i.test(label)) {
        partnerValue = await options.nth(i).getAttribute("value");
        break;
      }
    }
    expect(partnerValue).toBeTruthy();
    await tenant.selectOption(partnerValue!);

    await expect(page.getByTestId("persona-lede")).toContainText(/parceiro|partner|agente|agent/i, {
      timeout: 45_000,
    });
    await expect(page.getByTestId("nav-team")).toHaveCount(0);
    await expect(page.getByTestId("nav-billing")).toHaveCount(0);
    await expect(page.getByTestId("nav-workflows")).toHaveCount(0);
    await expect(page.getByTestId("nav-notifications")).toHaveCount(0);
    // Demo user is platform.super — diagnostics stay (ADR-NX-011); tenant admin tabs do not.
    await openMore(page);
    await expect(page.getByTestId("nav-diagnostics")).toBeVisible();
    await expect(page.getByTestId("nav-ai")).toHaveCount(0);
    await expect(page.getByTestId("nav-tickets")).toBeVisible();
    await expect(page.getByTestId("nav-accounts")).toBeVisible();
    await expect(page.getByTestId("nav-knowledge")).toBeVisible();

    await page.getByTestId("nav-accounts").click();
    await expect(page.getByTestId("accounts-readonly")).toBeVisible({
      timeout: 30_000,
    });
  });
});

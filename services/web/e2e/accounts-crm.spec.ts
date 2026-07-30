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

test.describe("CX accounts CRM", () => {
  test.setTimeout(150_000);

  test("create account; Demo vs Partner lists differ", async ({ page }) => {
    await login(page);

    await page.getByTestId("nav-accounts").click();
    await expect(page.getByTestId("accounts-panel")).toBeVisible();
    await page.getByTestId("accounts-new").click();
    await expect(page.getByTestId("account-form")).toBeVisible();

    const unique = `E2E Conta ${Date.now()}`;
    await page.getByTestId("account-form-name").fill(unique);
    await page.getByTestId("account-form-owner").fill("QA Bot");
    await page.getByTestId("account-form-mrr").fill("2500000");
    await page.getByTestId("account-form-touches").fill("12");
    await page.getByTestId("account-form-save").click();

    await expect(page.getByTestId("accounts-table")).toBeVisible({ timeout: 45_000 });
    await expect(page.getByText(unique)).toBeVisible({ timeout: 30_000 });

    const namesA = await page.locator("[data-testid=accounts-table] tbody tr td:first-child").allTextContents();
    const joinedA = namesA.join("|");

    const tenant = page.getByTestId("tenant-switch");
    const current = await tenant.inputValue();
    const other = await tenant.locator("option").nth(1).getAttribute("value");
    if (other && other !== current) {
      await tenant.selectOption(other);
      await page.getByTestId("nav-accounts").click();
      await expect(page.getByTestId("accounts-table")).toBeVisible({ timeout: 45_000 });
      const namesB = await page
        .locator("[data-testid=accounts-table] tbody tr td:first-child")
        .allTextContents();
      expect(namesB.join("|")).not.toBe(joinedA);
      expect(namesB.join("|")).not.toContain(unique);
    }
  });
});

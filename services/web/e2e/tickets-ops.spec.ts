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

test.describe("ticket operations", () => {
  test.setTimeout(120_000);

  test("create ticket; Demo vs Partner queues differ", async ({ page }) => {
    await login(page);

    await page.getByTestId("nav-tickets").click();
    await expect(page.getByTestId("tickets-panel")).toBeVisible();
    await expect(page.getByTestId("ticket-create-form")).toBeVisible();

    await expect(page.getByTestId("tickets-table")).toBeVisible({ timeout: 45_000 });
    const subjectsA = await page
      .getByTestId("ticket-subject-cell")
      .allTextContents();
    expect(subjectsA.length).toBeGreaterThan(0);
    const joinedA = subjectsA.join("|");

    const unique = `E2E ticket ${Date.now()}`;
    await page.getByTestId("ticket-subject").fill(unique);
    await page.getByTestId("ticket-create").click();
    await expect(page.getByText(unique)).toBeVisible({ timeout: 30_000 });

    const tenant = page.getByTestId("tenant-switch");
    const current = await tenant.inputValue();
    const other = await tenant.locator("option").nth(1).getAttribute("value");
    expect(other).toBeTruthy();
    if (other && other !== current) {
      await tenant.selectOption(other);
      await page.getByTestId("nav-tickets").click();
      await expect(page.getByTestId("tickets-table")).toBeVisible({ timeout: 45_000 });
      const subjectsB = await page
        .getByTestId("ticket-subject-cell")
        .allTextContents();
      expect(subjectsB.length).toBeGreaterThan(0);
      const joinedB = subjectsB.join("|");
      expect(joinedB).not.toBe(joinedA);
      expect(joinedB).not.toContain(unique);
    }
  });
});

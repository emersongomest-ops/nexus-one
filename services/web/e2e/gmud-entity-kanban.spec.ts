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

test.describe("ADR-NX-043 numbers + GMUD entity", () => {
  test.setTimeout(150_000);

  test("TK number on create; KB card; GMUD happy path approve+advance", async ({
    page,
  }) => {
    await login(page);

    await page.getByTestId("nav-tickets").click();
    await page.getByTestId("tickets-new").click();
    const unique = `E2E TK ${Date.now()}`;
    await page.getByTestId("ticket-subject").fill(unique);
    await page.getByTestId("ticket-description").fill("Numero rastreavel.");
    await page.getByTestId("ticket-create").click();
    await expect(page.getByText(unique).first()).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("ticket-subject-cell").filter({ hasText: unique }).click();
    await expect(page.getByTestId("ticket-drawer")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator("body")).toContainText(/TK-\d{4}-\d+/);

    await page.getByTestId("nav-kanban").click();
    await expect(page.getByTestId("work-kanban-panel")).toBeVisible({
      timeout: 45_000,
    });
    const cardTitle = `E2E KB ${Date.now()}`;
    await page.getByTestId("work-card-title").fill(cardTitle);
    await page.getByTestId("work-card-create").click();
    await expect(page.getByText(cardTitle).first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator("body")).toContainText(/KB-\d{4}-\d+/);

    await page.getByTestId("nav-gmud").click();
    await expect(page.getByTestId("gmud-entity-panel")).toBeVisible();
    await page.getByTestId("gmud-create-open").click();
    await page.getByTestId("gmud-area").fill("TI Lab");
    await page.getByTestId("gmud-what-why").fill("Mudanca e2e");
    const approverPick = page.getByTestId("gmud-approvers-pick");
    await approverPick.getByRole("combobox").click();
    await approverPick.locator(".nx-multi-pick__option").first().click();
    await page.getByTestId("gmud-create").click();
    await expect(page.getByTestId("gmud-drawer")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator("body")).toContainText(/GM-\d{4}-\d+/);
    await page.getByTestId("gmud-approve").click();
    await page.getByTestId("gmud-advance").click();
    await expect(page.getByTestId("gmud-stages")).toContainText(/aprovado|analise|Análise|Analysis/i, {
      timeout: 30_000,
    });
  });
});

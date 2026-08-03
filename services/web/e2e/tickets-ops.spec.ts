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

test.describe("ticket desk", () => {
  test.setTimeout(150_000);

  test("compose with description; reply thread; tenants differ", async ({
    page,
  }) => {
    await login(page);

    await page.getByTestId("nav-tickets").click();
    await expect(page.getByTestId("tickets-panel")).toBeVisible();
    await expect(page.getByTestId("nav-kanban")).toBeVisible();
    await expect(page.getByTestId("nav-gmud")).toBeVisible();
    await page.getByTestId("nav-kanban").click();
    await expect(page.getByTestId("tickets-panel")).toHaveAttribute(
      "data-mode",
      "kanban",
    );
    await expect(page.getByTestId("tickets-kanban")).toBeVisible({
      timeout: 45_000,
    });
    await page.getByTestId("nav-gmud").click();
    await expect(page.getByTestId("tickets-panel")).toHaveAttribute(
      "data-mode",
      "gmud",
    );
    await expect(page.getByTestId("gmud-queue")).toBeVisible();
    await page.getByTestId("nav-tickets").click();
    await expect(page.getByTestId("tickets-panel")).toHaveAttribute(
      "data-mode",
      "list",
    );
    await page.getByTestId("tickets-new").click();
    await expect(page.getByTestId("ticket-create-modal")).toBeVisible();
    await expect(page.getByTestId("ticket-description")).toBeVisible();
    await expect(page.getByTestId("ticket-theme")).toBeVisible();
    await expect(page.getByTestId("tickets-table")).toBeVisible({ timeout: 45_000 });

    const unique = `E2E desk ${Date.now()}`;
    await page.getByTestId("ticket-subject").fill(unique);
    await page.getByTestId("ticket-description").fill("Detalhe operacional do e2e.");
    await page.getByTestId("ticket-theme").selectOption("technical");
    await page.getByTestId("ticket-create").click();

    await expect(page.getByText(unique).first()).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("ticket-subject-cell").filter({ hasText: unique }).click();
    await expect(page.getByTestId("ticket-detail-description")).toContainText(
      "Detalhe operacional",
      { timeout: 30_000 },
    );

    await page.getByTestId("ticket-reply").fill("Resposta do agente no e2e.");
    await page.getByTestId("ticket-reply-send").click();
    await expect(page.getByText("Resposta do agente no e2e.")).toBeVisible({
      timeout: 30_000,
    });

    await expect(page.getByTestId("tickets-export")).toBeEnabled();

    const subjectsA = await page
      .getByTestId("ticket-subject-cell")
      .allTextContents();
    const joinedA = subjectsA.join("|");

    const tenant = page.getByTestId("tenant-switch");
    const current = await tenant.inputValue();
    const other = await tenant.locator("option").nth(1).getAttribute("value");
    if (other && other !== current) {
      await tenant.selectOption(other);
      await page.getByTestId("nav-tickets").click();
      await expect(page.getByTestId("tickets-table")).toBeVisible({ timeout: 45_000 });
      const subjectsB = await page
        .getByTestId("ticket-subject-cell")
        .allTextContents();
      expect(subjectsB.join("|")).not.toBe(joinedA);
      expect(subjectsB.join("|")).not.toContain(unique);
    }
  });
});

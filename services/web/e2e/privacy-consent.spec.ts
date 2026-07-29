import { expect, test } from "@playwright/test";

/**
 * BDD: docs/bdd/privacy-consent.feature
 * RN-SEC-001 · RN-FE-001
 */
test.describe("privacy-consent.feature", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.removeItem("nexus.privacy_consent");
    });
  });

  test("Scenario: Banner de captura no login até aceite", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("region", { name: /captura|privacidade|privacy|datos/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /privacidade|privacy/i })).toHaveAttribute(
      "href",
      "/privacy",
    );
    await expect(page.getByRole("link", { name: /termos|terms/i })).toHaveAttribute(
      "href",
      "/terms",
    );
  });

  test("Scenario: Aceite persiste e esconde o banner", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /aceito|accept|acepto/i }).click();
    await expect(
      page.getByRole("region", { name: /captura|privacidade|privacy|datos/i }),
    ).toHaveCount(0);
    const stored = await page.evaluate(() =>
      localStorage.getItem("nexus.privacy_consent"),
    );
    expect(stored).toBeTruthy();
  });

  test("Scenario: Páginas de política são públicas", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.goto("/terms");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});

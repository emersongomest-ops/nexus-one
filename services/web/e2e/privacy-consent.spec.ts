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
    await expect(
      page.getByRole("region", { name: /captura|privacidade|privacy|datos/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /privacidade|privacy/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /termos|terms/i }),
    ).toBeVisible();
  });

  test("Scenario: Política e termos abrem como modal sobre o login", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /workspace|entrar|sign in/i })).toBeVisible();

    await page.getByRole("button", { name: /privacidade|privacy/i }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading")).toBeVisible();
    // Login permanece atrás do overlay (não “tela branca” vazia)
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await dialog.getByRole("button", { name: /fechar|close|cerrar/i }).click();
    await expect(dialog).toHaveCount(0);

    await page.getByRole("button", { name: /termos|terms/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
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

  test("Scenario: Deep links públicos abrem modal no login", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page).toHaveURL(/legal=privacy/);
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();

    await page.goto("/terms");
    await expect(page).toHaveURL(/legal=terms/);
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
  });

  test("Scenario: Placeholder da senha presente", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /aceito|accept|acepto/i }).click();
    const password = page.locator("#password");
    await expect(password).toHaveAttribute("placeholder", /.+/);
  });
});

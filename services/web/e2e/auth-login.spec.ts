import { expect, test } from "@playwright/test";
import path from "node:path";

/**
 * BDD: docs/bdd/auth-login.feature
 * RN-AUTH-001 · RN-CORE-005 · RF-NX-003 · RF-NX-004
 */
const EMAIL = process.env.NEXUS_DEMO_EMAIL ?? "demo@nexus.local";
const PASS = process.env.NEXUS_DEMO_PASSWORD ?? "demo123456";
const shotDir = path.join("e2e", "screenshots");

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

async function fillLogin(
  page: import("@playwright/test").Page,
  email: string,
  password: string,
) {
  await waitLoginHydrated(page);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator("#email").dispatchEvent("input");
  await page.locator("#password").dispatchEvent("input");
}

test.describe("auth-login.feature", () => {
  test.describe.configure({ mode: "serial" });
  test.setTimeout(90_000);

  test("Scenario: Login com membership ativa + Logout", async ({ page }) => {
    await page.goto("/");
    await waitLoginHydrated(page);
    await dismissPrivacyIfPresent(page);
    await page.screenshot({
      path: path.join(shotDir, "01-login.png"),
      fullPage: true,
    });

    await fillLogin(page, EMAIL, PASS);
    await page.getByRole("button", { name: /Continuar|Continue/i }).click();
    await expect(page).toHaveURL(/\/workspace/, { timeout: 60000 });
    await dismissPrivacyIfPresent(page);

    const nextBadge = page.locator("nextjs-portal, [data-nextjs-toast]");
    await expect(nextBadge).toHaveCount(0);

    await page.screenshot({
      path: path.join(shotDir, "02-workspace.png"),
      fullPage: true,
    });

    const tenantSelect = page.locator(".nx-tenant-switch select").first();
    await expect(tenantSelect).toBeVisible({ timeout: 20000 });
    const options = await tenantSelect.locator("option").allTextContents();
    expect(options.some((t) => /Nexus Demo/i.test(t))).toBeTruthy();
    expect(options.some((t) => /Nexus Partner/i.test(t))).toBeTruthy();

    await page.getByTestId("user-menu-trigger").click();
    await page.getByTestId("user-menu-leave").click();
    await expect(page).toHaveURL((url) => url.pathname === "/", {
      timeout: 20000,
    });
    const token = await page.evaluate(() =>
      sessionStorage.getItem("nexus.access_token"),
    );
    expect(token).toBeNull();
    await page.screenshot({
      path: path.join(shotDir, "04-after-logout.png"),
      fullPage: true,
    });
  });

  test("Scenario: Login com credenciais inválidas permanece no login", async ({
    page,
  }) => {
    await page.goto("/");
    await fillLogin(page, EMAIL, "senha-errada-xyz");
    await page.getByRole("button", { name: /Continuar|Continue/i }).click();

    await expect(page).toHaveURL((url) => {
      return url.pathname === "/" && !url.search.includes("password=");
    });
    const loginError = page.getByTestId("login-error");
    await expect(loginError).toBeVisible({ timeout: 15000 });
    await expect(loginError).not.toHaveText(/^\s*$/);
    await expect(
      page.getByRole("button", { name: /Entrando|Signing in|Entrando…/i }),
    ).toHaveCount(0);
    await dismissPrivacyIfPresent(page);
    await page.screenshot({
      path: path.join(shotDir, "03-login-error.png"),
      fullPage: true,
    });
  });
});

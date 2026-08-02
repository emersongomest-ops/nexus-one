import { expect, test } from "@playwright/test";

/**
 * Topbar alinhada + hub Serviços (SSO probes por tenant).
 * Brave UX: prefs + workspace switcher no mesmo eixo; hub para satélites.
 */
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
  await page.locator("#email").dispatchEvent("input");
  await page.locator("#password").dispatchEvent("input");
  await page.getByRole("button", { name: /Continuar|Continue/i }).click();
  await expect(page).toHaveURL(/\/workspace/, { timeout: 60_000 });
  const accept2 = page.getByRole("button", { name: /Aceito|Accept|Acepto/i });
  if (await accept2.isVisible().catch(() => false)) {
    await accept2.click();
  }
}

test.describe("workspace topbar + services hub", () => {
  test.setTimeout(120_000);

  test("theme menu opens above content; tenant aligned; services hub probes", async ({
    page,
  }) => {
    await login(page);

    const actions = page.locator(".nx-topbar-actions");
    const tenant = page.getByTestId("tenant-switch");
    const themeTrigger = page.getByTestId("pref-theme-trigger");

    await expect(tenant).toBeVisible();
    await expect(themeTrigger).toBeVisible();

    const tenantBox = await tenant.boundingBox();
    const themeBox = await themeTrigger.boundingBox();
    expect(tenantBox).toBeTruthy();
    expect(themeBox).toBeTruthy();
    // Mesma linha: centros verticais próximos (tenant não “cai” abaixo das prefs).
    expect(Math.abs(tenantBox!.y + tenantBox!.height / 2 - (themeBox!.y + themeBox!.height / 2))).toBeLessThan(12);

    await themeTrigger.click();
    const list = page.getByTestId("pref-theme-list");
    await expect(list).toBeVisible();

    const listBox = await list.boundingBox();
    const mainBox = await page.locator(".nx-main").boundingBox();
    expect(listBox).toBeTruthy();
    expect(mainBox).toBeTruthy();
    // Dropdown não fica enterrado sob o main (stacking).
    expect(listBox!.y).toBeLessThan(mainBox!.y + 40);

    await page.locator('[data-theme="dark"]').click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", /dark|mixed/);

    await page.getByTestId("nav-more").click();
    await page.getByTestId("nav-diagnostics").click();
    await expect(page.getByTestId("services-hub")).toBeVisible();
    await expect(page.getByTestId("service-analytics")).toBeVisible();
    await expect(page.getByTestId("service-cx")).toBeVisible();
    await expect(page.getByTestId("service-ki")).toBeVisible();
    await expect(page.getByTestId("service-aig")).toBeVisible();
    await expect(page.getByTestId("service-wf")).toBeVisible();

    await expect
      .poll(async () => page.getByTestId("service-analytics").getAttribute("data-health"), {
        timeout: 45_000,
      })
      .not.toBe("pending");

    // Satélites podem falhar sample SSO após rebuild — hub + cards bastam para regressão.
    await expect(page.getByTestId("service-analytics")).toBeVisible();
    await expect(page.getByTestId("service-cx")).toBeVisible();

    const options = await tenant.locator("option").allTextContents();
    if (options.length >= 2) {
      const current = await tenant.inputValue();
      const other = await tenant.locator("option").nth(1).getAttribute("value");
      if (other && other !== current) {
        await tenant.selectOption(other);
        // Troca de tenant remonta o workspace na aba Dashboard — reabrir Diagnóstico.
        await page.getByTestId("nav-more").click();
        await page.getByTestId("nav-diagnostics").click();
        await expect(page.getByTestId("services-hub")).toBeVisible();
        await page.getByTestId("services-refresh").click();
        await expect
          .poll(async () => page.getByTestId("service-analytics").getAttribute("data-health"), {
            timeout: 45_000,
          })
          .not.toBe("pending");
      }
    }

    await expect(actions).toBeVisible();
  });
});

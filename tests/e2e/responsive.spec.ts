import { expect, test } from "@playwright/test";

const widths = [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920, 2560];

async function useLocalTestMode(page: import("@playwright/test").Page) {
  // Keep CI isolated from the clinic's Supabase project and avoid a real sign-in flow.
  // Browser tests use synthetic, browser-local data only.
  await page.route("**/config.js", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: "window.SUPABASE_CONFIG = { url: '', anon: '', allowSignup: false };",
  }));
}

test("clinical workspace fits the required viewport matrix @visual", async ({ page }, testInfo) => {
  await useLocalTestMode(page);
  await page.goto("/prescription-runtime.html");
  await expect(page.locator("#main")).toBeVisible();
  await expect(page.locator('nav button[data-t="new"]')).toBeVisible();
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({ viewport: window.innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth }));
    expect(Math.max(dimensions.document, dimensions.body), "horizontal overflow at " + width + "px: " + JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport);
    await page.screenshot({ path: testInfo.outputPath("workspace-" + width + ".png"), fullPage: true, animations: "disabled" });
  }
});

test("workspace navigation changes the active clinical section", async ({ page }) => {
  await useLocalTestMode(page);
  await page.goto("/prescription-runtime.html");
  for (const [tab, section] of [["patients", "#t-patients"], ["history", "#t-history"], ["reports", "#t-reports"], ["settings", "#t-settings"], ["new", "#t-new"]]) {
    await page.locator('nav button[data-t="' + tab + '"]').click();
    await expect(page.locator(section)).toBeVisible();
    await expect(page.locator('nav button[data-t="' + tab + '"]')).toHaveAttribute("aria-current", "page");
  }
});

test("clinic homepage remains usable without horizontal overflow across viewports @visual", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /A healthier smile starts with/i })).toBeVisible();
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({ viewport: window.innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth }));
    expect(Math.max(dimensions.document, dimensions.body), "homepage horizontal overflow at " + width + "px: " + JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport);
    await page.screenshot({ path: testInfo.outputPath("homepage-" + width + ".png"), fullPage: true, animations: "disabled" });
  }
});

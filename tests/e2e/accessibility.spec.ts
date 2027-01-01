import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

async function useLocalTestMode(page: import("@playwright/test").Page) {
  // Keep CI isolated from the clinic's Supabase project and avoid a real sign-in flow.
  // Browser tests use synthetic, browser-local data only.
  await page.route("**/config.js", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: "window.SUPABASE_CONFIG = { url: '', anon: '', allowSignup: false };",
  }));
}

test("axe accessibility baseline is captured for the clinical workspace @a11y", async ({ page }, testInfo) => {
  await useLocalTestMode(page);
  await page.goto("/prescription-runtime.html");
  await expect(page.locator("#main")).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const report = {
    url: page.url(),
    capturedAt: new Date().toISOString(),
    violationCount: results.violations.length,
    violations: results.violations.map(({ id, impact, description, help, nodes }) => ({
      id, impact, description, help,
      affected: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
    })),
  };
  await testInfo.attach("axe-accessibility-baseline.json", { body: JSON.stringify(report, null, 2), contentType: "application/json" });
  console.warn("axe baseline violations: " + JSON.stringify(report.violations));
  expect(results.violations, "Clinical workspace must have no WCAG 2.2 AA axe violations").toEqual([]);
  for (const [tab, section] of [["new", "#t-new"], ["patients", "#t-patients"], ["history", "#t-history"], ["reports", "#t-reports"], ["settings", "#t-settings"]]) {
    await page.locator('nav button[data-t="' + tab + '"]').click();
    await expect(page.locator(section)).toBeVisible();
    await page.waitForTimeout(350);
    const sectionResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    console.warn("clinical " + tab + " axe violations: " + JSON.stringify(sectionResults.violations));
    expect(sectionResults.violations, "Clinical " + tab + " section must have no WCAG 2.2 AA axe violations").toEqual([]);
  }
});

test("reduced-motion preference does not hide or disable clinical navigation @a11y", async ({ page }) => {
  await useLocalTestMode(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/prescription-runtime.html");
  expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
  await page.locator('nav button[data-t="patients"]').click();
  await expect(page.locator("#t-patients")).toBeVisible();
});

test("clinic homepage axe accessibility baseline is captured @a11y", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /A healthier smile starts with/i })).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const report = {
    url: page.url(),
    capturedAt: new Date().toISOString(),
    violationCount: results.violations.length,
    violations: results.violations.map(({ id, impact, description, help, nodes }) => ({
      id, impact, description, help,
      affected: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
    })),
  };
  await testInfo.attach("homepage-axe-accessibility-baseline.json", { body: JSON.stringify(report, null, 2), contentType: "application/json" });
  console.warn("homepage axe baseline violations: " + JSON.stringify(report.violations));
  expect(results).toHaveProperty("violations");
});

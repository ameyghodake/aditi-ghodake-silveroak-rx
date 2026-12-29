import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("axe accessibility baseline is captured for the clinical workspace @a11y", async ({ page }, testInfo) => {
  await page.goto("/legacy.html");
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
  console.info("axe baseline: " + report.violationCount + " violations captured; see attached report.");
  expect(results).toHaveProperty("violations");
});

test("reduced-motion preference does not hide or disable clinical navigation @a11y", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/legacy.html");
  expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
  await page.locator('nav button[data-t="patients"]').click();
  await expect(page.locator("#t-patients")).toBeVisible();
});

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

async function useLocalTestMode(page: import("@playwright/test").Page) {
  await page.route("**/config.js", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: "window.SUPABASE_CONFIG = { url: '', anon: '', allowSignup: false };",
  }));
}

test("equipment workspace is a separate private noindex entry", async ({ page }) => {
  await useLocalTestMode(page);
  await page.goto("/equipment.html");
  await expect(page).toHaveTitle(/Equipment Workspace/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex,nofollow");
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute("content", /img-src 'self' data: blob:/);
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).not.toHaveAttribute("content", /images\.unsplash\.com/);
  await expect(page.getByRole("heading", { name: "Equipment, accounted for." })).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
});

test("equipment sign-in passes WCAG 2.2 AA axe checks", async ({ page }) => {
  await useLocalTestMode(page);
  await page.goto("/equipment.html");
  await expect(page.getByRole("heading", { name: "Equipment, accounted for." })).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  console.warn("equipment sign-in axe violations: " + JSON.stringify(results.violations));
  expect(results.violations, "Equipment sign-in must have no WCAG 2.2 AA axe violations").toEqual([]);
});

test("equipment workspace is linked from the private clinical workspace, not the public clinic homepage", async ({ page }) => {
  await useLocalTestMode(page);
  await page.goto("/prescription-runtime.html");
  const equipmentLink = page.locator(".equipment-nav-link[href=" + JSON.stringify("equipment.html") + "]");
  const attendanceLink = page.locator(".equipment-nav-link[href=" + JSON.stringify("attendance.html") + "]");
  await expect(equipmentLink).toBeVisible();
  await expect(equipmentLink).toHaveAttribute("href", "equipment.html");
  await expect(equipmentLink.locator("xpath=..")).toHaveClass(/sidebar-modules/);
  await expect(page.locator("#nav .equipment-nav-link")).toHaveCount(0);
  await expect(page.getByText("CLINIC TOOLS")).toBeVisible();
  await expect(equipmentLink.locator("svg.ic")).toBeVisible();
  await expect(equipmentLink).toHaveAccessibleName("Equipment & Assets");
  await expect(attendanceLink).toBeVisible();
  await expect(attendanceLink).toHaveAccessibleName("Employee Attendance");
  await page.goto("/equipment.html");
  await expect(page.getByRole("heading", { name: "Equipment, accounted for." })).toBeVisible();

  await page.goto("/");
  await expect(page.getByRole("heading", { name: /A healthier smile starts with/i })).toBeVisible();
  await expect(page.locator(".equipment-nav-link")).toHaveCount(0);
});

test("equipment sign-in view has no horizontal overflow on supported screens", async ({ page }) => {
  await useLocalTestMode(page);
  await page.goto("/equipment.html");
  for (const width of [320, 375, 390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));
    expect(Math.max(dimensions.document, dimensions.body),
      "equipment workspace overflow: " + JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport);
  }
});

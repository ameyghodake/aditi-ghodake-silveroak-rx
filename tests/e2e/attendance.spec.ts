import { expect, test } from "@playwright/test";

async function useLocalTestMode(page: import("@playwright/test").Page) {
  await page.route("**/config.js", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: "window.SUPABASE_CONFIG = { url: '', anon: '', allowSignup: false };",
  }));
}

test("attendance is a private noindex workspace and reuses the clinic sign-in entry", async ({ page }) => {
  await useLocalTestMode(page);
  await page.goto("/attendance.html");
  await expect(page).toHaveTitle(/Attendance Workspace/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex,nofollow");
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute("content", /connect-src 'self' https:\/\/\*\.supabase\.co/);
  await expect(page.getByRole("heading", { name: "Attendance workspace" })).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
});

test("shared kiosk opens without an employee account and never exposes owner navigation", async ({ page }) => {
  await useLocalTestMode(page);
  await page.goto("/attendance.html?mode=kiosk");
  await expect(page.getByText(/Attendance kiosk is unavailable/)).toBeVisible();
  await expect(page.locator(".att-sidebar")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Attendance workspace" })).toHaveCount(0);
});

test("attendance entry remains separate from the public clinic homepage", async ({ page }) => {
  await useLocalTestMode(page);
  await page.goto("/prescription-runtime.html");
  const attendanceLink = page.locator('.equipment-nav-link[href="attendance.html"]');
  await expect(attendanceLink).toBeVisible();
  await expect(attendanceLink).toHaveAccessibleName("Employee Attendance");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /A healthier smile starts with/i })).toBeVisible();
  await expect(page.locator('a[href="attendance.html"]')).toHaveCount(0);
});

test("attendance sign-in layout has no horizontal overflow on mobile, tablet or desktop", async ({ page }) => {
  await useLocalTestMode(page);
  await page.goto("/attendance.html");
  for (const width of [320, 360, 375, 390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));
    expect(Math.max(dimensions.document, dimensions.body),
      "attendance workspace overflow: " + JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport);
  }
});

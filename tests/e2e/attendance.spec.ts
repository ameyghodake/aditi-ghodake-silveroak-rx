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

test("kiosk completes check-in and check-out with one automatic action", async ({ page }) => {
  await page.route("**/config.js", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: "window.SUPABASE_CONFIG = { url: 'https://clinic-test.supabase.co', anon: 'test-anon', allowSignup: false };",
  }));
  await page.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js", route => route.abort());
  await page.addInitScript(() => {
    localStorage.setItem("silveroak.attendance.kiosk-token", "test-kiosk-token-which-is-long-enough-for-the-kiosk");
    let actionCount = 0;
    const browserWindow = window as Window & {
      SUPABASE_CONFIG?: { url: string; anon: string };
      supabase?: unknown;
    };
    browserWindow.supabase = {
      createClient: () => ({
        auth: {
          getSession: async () => ({ data: { session: null }, error: null }),
          onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
        },
        rpc: async (name: string) => {
          if (name === "attendance_kiosk_employees") {
            return { data: [{ id: "employee-1", full_name: "Aarav", role: "Assistant" }], error: null };
          }
          if (name === "attendance_kiosk_action") {
            actionCount += 1;
            return {
              data: {
                ok: true,
                event: actionCount === 1 ? "CHECK_IN" : "CHECK_OUT",
                employee: "Aarav",
                timestamp: "2026-12-31T12:00:00.000Z",
                session_id: "session-1",
              },
              error: null,
            };
          }
          return { data: null, error: null };
        },
      }),
    };
  });

  await page.goto("/attendance.html?mode=kiosk");
  await expect(page.getByLabel("Your name")).toBeVisible();
  await page.getByLabel("Your name").selectOption("employee-1");
  await page.getByLabel("Personal PIN").fill("123456");
  await page.getByRole("button", { name: "Record attendance" }).click();
  await expect(page.getByRole("status")).toContainText("Aarav · Checked in at 17:30");

  await page.getByLabel("Your name").selectOption("employee-1");
  await page.getByLabel("Personal PIN").fill("123456");
  await page.getByRole("button", { name: "Record attendance" }).click();
  await expect(page.getByRole("status")).toContainText("Aarav · Checked out at 17:30");
});

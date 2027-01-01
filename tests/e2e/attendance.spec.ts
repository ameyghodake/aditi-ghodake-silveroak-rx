import AxeBuilder from "@axe-core/playwright";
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
  await expect(page.getByRole("heading", { name: "Attendance" })).toBeVisible();
  await expect(page.locator(".att-login-card .att-logo")).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
});

test("attendance sign-in and kiosk entry pass WCAG 2.2 AA axe checks", async ({ page }) => {
  await useLocalTestMode(page);
  await page.goto("/attendance.html");
  await expect(page.getByRole("heading", { name: "Attendance" })).toBeVisible();
  const signIn = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  console.warn("attendance sign-in axe violations: " + JSON.stringify(signIn.violations));
  expect(signIn.violations, "Attendance sign-in must have no WCAG 2.2 AA axe violations").toEqual([]);

  await page.goto("/attendance.html?mode=kiosk");
  await expect(page.getByText(/Attendance kiosk is unavailable/)).toBeVisible();
  const kiosk = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  console.warn("attendance kiosk axe violations: " + JSON.stringify(kiosk.violations));
  expect(kiosk.violations, "Unconnected attendance kiosk must have no WCAG 2.2 AA axe violations").toEqual([]);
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
    localStorage.removeItem("silveroak.attendance.kiosk-token");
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

  await page.goto("/attendance.html?mode=kiosk#setup=test-kiosk-token-which-is-long-enough-for-the-kiosk");
  await expect(page).toHaveURL(/attendance\.html\?mode=kiosk$/);
  await expect(page.getByRole("group", { name: "Your name" })).toBeVisible();
  await expect(page.locator(".att-logo-kiosk")).toBeVisible();
  await expect(page.getByLabel("Kiosk connection code")).toHaveCount(0);
  const storedToken = await page.evaluate(() => localStorage.getItem("silveroak.attendance.kiosk-token"));
  expect(storedToken).toBe("test-kiosk-token-which-is-long-enough-for-the-kiosk");
  await page.getByRole("radio", { name: /Aarav/ }).check();
  await page.getByLabel("Personal PIN").fill("123456");
  await page.getByRole("button", { name: "Record attendance" }).click();
  await expect(page.getByRole("status")).toContainText("Aarav · Checked in at 17:30");

  await page.getByRole("radio", { name: /Aarav/ }).check();
  await page.getByLabel("Personal PIN").fill("123456");
  await page.getByRole("button", { name: "Record attendance" }).click();
  await expect(page.getByRole("status")).toContainText("Aarav · Checked out at 17:30");
});

test("owner dashboard shows the five-second attendance summary and remains responsive", async ({ page }) => {
  await page.route("**/config.js", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: "window.SUPABASE_CONFIG = { url: 'https://clinic-test.supabase.co', anon: 'test-anon', allowSignup: false };",
  }));
  await page.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js", route => route.abort());
  await page.addInitScript(() => {
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
    }).format(new Date());
    const rows: Record<string, unknown[]> = {
      clinic_employees: [
        { id: "employee-1", full_name: "Aarav", role: "Assistant", active: true, created_at: new Date().toISOString() },
        { id: "employee-2", full_name: "Mira", role: "Receptionist", active: true, created_at: new Date().toISOString() },
      ],
      clinic_attendance_sessions: [
        {
          id: "session-closed", employee_id: "employee-1", work_date: today,
          check_in_at: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
          check_out_at: new Date().toISOString(), check_in_source: "KIOSK", check_out_source: "KIOSK",
        },
        {
          id: "session-open", employee_id: "employee-1", work_date: today,
          check_in_at: new Date().toISOString(), check_out_at: null,
          check_in_source: "KIOSK", check_out_source: null,
        },
      ],
      clinic_attendance_leave_requests: [{
        id: "leave-half-day", employee_id: "employee-1", starts_on: today, ends_on: today,
        leave_type: "CASUAL", duration: "HALF_DAY", reason: "", status: "APPROVED", review_note: "",
      }],
    };
    const browserWindow = window as Window & {
      SUPABASE_CONFIG?: { url: string; anon: string };
      supabase?: unknown;
    };
    browserWindow.supabase = {
      createClient: () => ({
        auth: {
          getSession: async () => ({ data: { session: { user: { id: "owner-1", email: "owner@silveroak.test" } } }, error: null }),
          onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
        },
        rpc: async (name: string) => {
          if (name === "attendance_owner_clinic") return { data: "clinic-1", error: null };
          if (name === "attendance_list_kiosks") return { data: [], error: null };
          if (name === "attendance_create_kiosk") return { data: { kiosk_id: "tablet-1", token: "test-kiosk-token-which-is-long-enough-for-the-kiosk", label: "Reception tablet" }, error: null };
          return { data: null, error: null };
        },
        from: (table: string) => {
          const query: Record<string, unknown> = {};
          const filters: Record<string, unknown> = {};
          for (const method of ["select", "eq", "gte", "lte", "is", "order"]) {
            query[method] = (column: string, value: unknown) => {
              if (method === "is") filters[column] = value;
              return query;
            };
          }
          query.maybeSingle = async () => ({
            data: { settings: { attendance: { timezone: "Asia/Kolkata", start_time: "10:30", end_time: "19:00", grace_minutes: 10 } } },
            error: null,
          });
          query.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => {
            let result = rows[table] || [];
            if (filters.check_out_at === null) {
              result = result.filter(row => (row as { check_out_at?: string | null }).check_out_at === null);
            }
            return Promise.resolve({ data: result, error: null }).then(resolve, reject);
          };
          return query;
        },
      }),
    };
  });

  await page.goto("/attendance.html");
  await expect(page.getByRole("heading", { name: "Attendance" })).toBeVisible();
  await expect(page.locator(".att-brand img")).toBeVisible();
  await expect(page.locator(".att-sidebar nav svg.att-icon")).toHaveCount(5);
  await expect(page.locator(".att-sidebar nav svg.att-icon").first()).toHaveAttribute("stroke", "currentColor");
  await expect(page.getByText("Present today")).toBeVisible();
  await expect(page.getByText("Currently working")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Connect the reception tablet" })).toBeVisible();
  await expect(page.locator(".att-metrics article")).toHaveCount(5);
  await expect(page.locator(".att-team-row").filter({ hasText: "Aarav" })).toContainText("Aarav");
  await expect(page.locator(".att-status.working")).toContainText("Working");
  const dashboardAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  console.warn("attendance owner dashboard axe violations: " + JSON.stringify(dashboardAxe.violations));
  expect(dashboardAxe.violations, "Attendance owner dashboard must have no WCAG 2.2 AA axe violations").toEqual([]);

  for (const width of [320, 360, 375, 390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));
    expect(Math.max(dimensions.document, dimensions.body),
      "owner dashboard overflow: " + JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport);
  }

  await page.getByRole("button", { name: "Calendar" }).click();
  await expect(page.locator(".att-month-totals")).toContainText("1 present");
  await expect(page.locator(".att-month-totals")).toContainText("0.5 leave days");
  await expect(page.locator(".att-month-totals")).toContainText("4h");
  const todayButton = page.locator(".att-calendar-grid button").filter({ hasText: "Today" });
  await expect(todayButton).toBeVisible();
  await todayButton.click();
  const addMissedAttendance = page.getByRole("button", { name: /Add missed attendance for Mira on/ });
  await expect(addMissedAttendance).toBeVisible();
  await addMissedAttendance.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Add missed attendance" })).toBeVisible();
  await expect(page.locator("#correct-in")).toBeFocused();
  await page.getByRole("button", { name: "Close" }).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator("#correct-reason")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Close" })).toBeFocused();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Team" }).click();
  await page.getByRole("button", { name: "Set up tablet" }).click();
  await expect(page.getByText("Tablet setup link created")).toBeVisible();
  await expect(page.locator(".att-token-reveal code")).toContainText("#setup=");
  await expect(page.getByRole("link", { name: "Open on this device" })).toHaveAttribute("href", /attendance\.html\?mode=kiosk#setup=/);

  for (const width of [320, 360, 375, 390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));
    expect(Math.max(dimensions.document, dimensions.body),
      "owner dashboard overflow: " + JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport);
  }
});

async function openKiosk(page: import("@playwright/test").Page, mode: "lost-response" | "offline") {
  await page.route("**/config.js", route => route.fulfill({ contentType: "application/javascript", body: "window.SUPABASE_CONFIG = { url: 'https://clinic-test.supabase.co', anon: 'test-anon' };" }));
  await page.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js", route => route.abort());
  await page.addInitScript((scenario) => {
    const ids: string[] = [];
    (window as unknown as { __ids: string[] }).__ids = ids;
    (window as unknown as { supabase: unknown }).supabase = { createClient: () => ({
      auth: { getSession: async () => ({ data: { session: null }, error: null }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }) },
      rpc: async (name: string, args: { p_request_id: string }) => {
        if (name === "attendance_kiosk_employees") {
          return scenario === "offline" ? { data: null, error: { message: "Failed to fetch" } }
            : { data: [{ id: "employee-1", full_name: "Aarav", role: "Assistant" }], error: null };
        }
        ids.push(args.p_request_id);
        if (ids.length === 1) return { data: null, error: { message: "Failed to fetch" } };
        return { data: { ok: true, event: "CHECK_IN", employee: "Aarav", timestamp: "2026-12-31T05:00:00.000Z" }, error: null };
      },
    }) };
  }, mode);
  await page.goto("/attendance.html?mode=kiosk#setup=test-kiosk-token-which-is-long-enough-for-the-kiosk");
}

test("retrying after a lost response reuses the request ID, so check-in cannot become check-out", async ({ page }) => {
  await openKiosk(page, "lost-response");
  await page.getByRole("radio", { name: /Aarav/ }).check();
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await page.getByLabel("Personal PIN").fill("123456");
    await page.getByRole("button", { name: "Record attendance" }).click();
    await expect(page.getByRole(attempt ? "status" : "alert")).toBeVisible();
  }
  const ids = await page.evaluate(() => (window as unknown as { __ids: string[] }).__ids);
  expect(ids).toHaveLength(2);
  expect(ids[1]).toBe(ids[0]);
});

test("a network failure does not disconnect the reception tablet", async ({ page }) => {
  await openKiosk(page, "offline");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("silveroak.attendance.kiosk-token"))).toContain("test-kiosk-token");
});

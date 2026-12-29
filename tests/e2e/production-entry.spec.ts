import { expect, test } from "@playwright/test";

test("production root opens the clinic homepage, then the prescription maker in the same app", async ({ page }) => {
  await page.route("**/config.js", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: "window.SUPABASE_CONFIG = { url: '', anon: '', allowSignup: false };",
  }));
  await page.goto("/legacy.html");
  await expect(page).toHaveURL(/\\/$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page).toHaveTitle("Silver Oak Dental Clinic");
  await expect(page.getByRole("heading", { name: /A healthier smile starts with/i })).toBeVisible();
  await expect(page.locator(".site-nav").getByRole("button", { name: "Prescription Maker" })).toBeVisible();
  await page.getByRole("button", { name: /Open prescription maker/i }).click();
  await expect(page.getByRole("button", { name: /Back to homepage/i })).toBeVisible();
  const clinicalApp = page.frameLocator('iframe[title="Silver Oak Dental Clinic prescription maker"]');
  await expect(clinicalApp.locator("#main")).toBeVisible();
  await expect(clinicalApp.locator('nav button[data-t="new"]')).toBeVisible();
  await page.getByRole("button", { name: /Back to homepage/i }).click();
  await expect(page.getByRole("heading", { name: /A healthier smile starts with/i })).toBeVisible();
});

import { expect, test } from "@playwright/test";

test("production root and legacy entry expose only the public clinic homepage", async ({ page }) => {
  await page.goto("/legacy.html");
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/");
  await expect(page).toHaveTitle("Silver Oak — Dentistry Beyond Artistry | Dental Clinic");
  await expect(page.getByRole("heading", { name: /A healthier smile starts with/i })).toBeVisible();
  await expect(page.locator(".site-nav")).toContainText("Dental care");
  await expect(page.locator(".site-nav")).toContainText("Your visit");
  await expect(page.locator(".site-nav")).toContainText("Prepare");
  await expect(page.locator(".site-nav")).toContainText("Find us");
  await expect(page.locator(".site-nav")).not.toContainText(/prescription|workspace|clinical/i);
  await expect(page.locator('a[href*="prescription-runtime"]')).toHaveCount(1);
  await expect(page.getByRole("link", { name: /Staff workspace/i })).toHaveAttribute("href", "./prescription-runtime.html");
  await expect(page.locator("iframe")).toHaveCount(0);
});

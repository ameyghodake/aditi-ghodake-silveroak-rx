import { expect, test } from "@playwright/test";

test("production root forwards to the preserved clinical application", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/legacy\\.html$/);
  await expect(page.locator("#main")).toBeVisible();
  await expect(page.locator('nav button[data-t="new"]')).toBeVisible();
});

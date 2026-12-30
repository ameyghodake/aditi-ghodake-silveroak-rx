import { expect, test } from "@playwright/test";

test("equipment workspace is a separate private noindex entry", async ({ page }) => {
  await page.goto("/equipment.html");
  await expect(page).toHaveTitle(/Equipment Workspace/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex,nofollow");
  await expect(page.getByRole("heading", { name: "Equipment, accounted for." })).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
});

test("equipment sign-in view has no horizontal overflow on supported screens", async ({ page }) => {
  await page.goto("/equipment.html");
  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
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

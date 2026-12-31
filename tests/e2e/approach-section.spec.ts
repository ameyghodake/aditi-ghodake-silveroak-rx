import { expect, test } from "@playwright/test";

const widths = [320, 360, 375, 390, 430, 620, 768, 900, 1024, 1280, 1440, 1920];

test("Your visit communicates the three steps clearly", async ({ page }) => {
  await page.goto("/#your-visit");
  const section = page.locator("#your-visit");
  await expect(section).toBeVisible();
  await expect(section.getByRole("heading", { level: 2 })).toContainText("Know your next step.");
  await expect(section.getByRole("heading", { level: 2 })).toContainText("Feel part of every decision.");
  await expect(section.locator(".approach-principle")).toHaveCount(3);
  for (const title of ["Start with a conversation", "Understand your options", "Choose the next step"]) {
    await expect(section.getByRole("heading", { level: 3, name: title })).toBeVisible();
  }
  await expect(section.getByRole("link", { name: /What to bring/i })).toHaveAttribute("href", "#patient-guide");
  const illustrations = section.locator(".approach-artwork img");
  await expect(illustrations).toHaveCount(3);
  for (const illustration of await illustrations.all()) {
    await illustration.scrollIntoViewIfNeeded();
    await expect(illustration).toBeVisible();
    await expect.poll(() => illustration.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  }
});

test("Your visit stays readable and has no horizontal overflow across viewport sizes @visual", async ({ page }, testInfo) => {
  await page.goto("/#your-visit");
  const section = page.locator("#your-visit");
  await expect(section).toBeVisible();
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));
    expect(Math.max(dimensions.document, dimensions.body), "Your visit horizontal overflow at " + width + "px").toBeLessThanOrEqual(dimensions.viewport);
    await expect(section.getByRole("heading", { level: 2 })).toBeVisible();
    await testInfo.attach("your-visit-" + width + ".png", {
      body: await section.screenshot({ animations: "disabled" }),
      contentType: "image/png",
    });
  }
});

test("Your visit respects reduced-motion preferences", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#your-visit");
  const card = page.locator(".approach-principle").first();
  await expect(card).toBeVisible();
  await expect.poll(() => card.evaluate(element => getComputedStyle(element).transitionProperty)).toBe("none");
});

import { expect, test } from "@playwright/test";

const widths = [320, 360, 375, 390, 430, 620, 768, 900, 1024, 1280, 1440, 1920];

test("Our approach communicates the three care principles clearly", async ({ page }) => {
  await page.goto("/#approach");

  const section = page.locator("#approach");
  await expect(section).toBeVisible();
  await expect(section.getByRole("heading", { level: 2 })).toContainText("Good care is more than a treatment.");
  await expect(section.getByRole("heading", { level: 2 })).toContainText("It’s how you feel along the way.");
  await expect(section.locator(".approach-principle")).toHaveCount(3);

  for (const title of ["Listen first", "Explain clearly", "Care beyond today"]) {
    await expect(section.getByRole("heading", { level: 3, name: title })).toBeVisible();
  }

  await expect(section.getByRole("link", { name: /See what to expect/i })).toHaveAttribute("href", "#patient-guide");

  const illustrations = section.locator(".approach-artwork img");
  await expect(illustrations).toHaveCount(3);
  for (const illustration of await illustrations.all()) {
    await illustration.scrollIntoViewIfNeeded();
    await expect(illustration).toBeVisible();
    await expect.poll(() => illustration.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await expect.poll(() => illustration.evaluate((image: HTMLImageElement) => image.naturalHeight)).toBeGreaterThan(0);
  }
});

test("Our approach stays readable and has no horizontal overflow across viewport sizes @visual", async ({ page }, testInfo) => {
  await page.goto("/#approach");
  const section = page.locator("#approach");
  await expect(section).toBeVisible();

  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));
    expect(
      Math.max(dimensions.document, dimensions.body),
      "Our approach horizontal overflow at " + width + "px: " + JSON.stringify(dimensions),
    ).toBeLessThanOrEqual(dimensions.viewport);

    await expect(section.getByRole("heading", { level: 2 })).toBeVisible();
    await testInfo.attach("approach-" + width + ".png", {
      body: await section.screenshot({ animations: "disabled" }),
      contentType: "image/png",
    });
  }
});

test("Our approach respects reduced-motion preferences", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#approach");
  const card = page.locator(".approach-principle").first();
  await expect(card).toBeVisible();
  const transitionDuration = await card.evaluate((element) => getComputedStyle(element).transitionDuration);
  expect(transitionDuration.split(",").every((duration) => ["0s", "0.0s"].includes(duration.trim()))).toBe(true);
});

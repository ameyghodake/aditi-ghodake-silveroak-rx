import { expect, test } from "@playwright/test";

const widths = [320, 360, 375, 390, 430, 620, 768, 900, 1024, 1280, 1440, 1920];

test("Dental Care explains the clinic's published care areas without overpromising", async ({ page }) => {
  await page.goto("/#services");

  const section = page.locator("#services");
  await expect(section).toBeVisible();
  await expect(section.getByRole("heading", { level: 2 })).toContainText("Care that helps you");
  await expect(section.getByRole("heading", { level: 2 })).toContainText("move forward with confidence.");
  await expect(section.locator(".dental-care-option")).toHaveCount(2);

  await expect(section.getByRole("heading", { level: 3, name: "Restorative dentistry" })).toBeVisible();
  await expect(section.getByRole("heading", { level: 3, name: "Prosthetic dentistry" })).toBeVisible();
  await expect(section.getByText(/after an individual dental assessment/i)).toBeVisible();
  await expect(section.getByText(/clinical suitability/i)).toBeVisible();

  await expect(section.getByRole("link", { name: /Talk to the clinic/i })).toHaveAttribute("href", "tel:+917798363387");
  await expect(section.getByRole("link", { name: /Ask about your care/i })).toHaveAttribute("href", "tel:+917798363387");

  const illustrations = section.locator(".dental-care-artwork img");
  await expect(illustrations).toHaveCount(2);
  for (const illustration of await illustrations.all()) {
    await illustration.scrollIntoViewIfNeeded();
    await expect(illustration).toBeVisible();
    await expect.poll(() => illustration.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await expect.poll(() => illustration.evaluate((image: HTMLImageElement) => image.naturalHeight)).toBeGreaterThan(0);
  }
});

test("Dental Care remains readable and has no horizontal overflow across viewport sizes @visual", async ({ page }, testInfo) => {
  await page.goto("/#services");
  const section = page.locator("#services");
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
      "Dental Care horizontal overflow at " + width + "px: " + JSON.stringify(dimensions),
    ).toBeLessThanOrEqual(dimensions.viewport);

    await expect(section.getByRole("heading", { level: 2 })).toBeVisible();
    await testInfo.attach("dental-care-" + width + ".png", {
      body: await section.screenshot({ animations: "disabled" }),
      contentType: "image/png",
    });
  }
});

test("Dental Care respects reduced-motion preferences", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#services");
  const card = page.locator(".dental-care-option").first();
  await expect(card).toBeVisible();
  const transitionProperty = await card.evaluate((element) => getComputedStyle(element).transitionProperty);
  expect(transitionProperty).toBe("none");
});

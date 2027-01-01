import { expect, test } from "@playwright/test";

const widths = [320, 360, 375, 390, 430, 620, 768, 900, 1024, 1280, 1440, 1920];

test("Dental Care presents the supplied treatment catalogue without clinical overpromising", async ({ page }) => {
  await page.goto("/#services");
  const section = page.locator("#services");
  await expect(section).toBeVisible();
  await expect(section.getByRole("heading", { level: 2 })).toContainText("Specialist care for");
  await expect(section.locator(".dental-care-option")).toHaveCount(11);
  for (const treatment of [
    /Dental implants/i, /Root canal treatment/i, /Cosmetic dentistry/i,
    /Metal-free, ceramic/i, /Orthodontics/i, /Periodontal/i,
    /Oral hygiene/i, /Tooth extraction/i, /Smile design/i,
    /Full-mouth rehabilitation/i, /Flexible and BPS dentures/i,
  ]) {
    await expect(section.getByRole("heading", { level: 3 }).filter({ hasText: treatment })).toBeVisible();
  }
  await expect(section.getByText(/clinically appropriate options/i)).toBeVisible();
  await expect(section.getByRole("link", { name: /Meet our dental team/i })).toHaveAttribute("href", "#clinic-profile");
  await expect(section.getByRole("link", { name: /Find a clinic/i })).toHaveAttribute("href", "#visit-us");
  await expect(section.getByText(/availability varies by location and clinician/i)).toBeVisible();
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
    expect(Math.max(dimensions.document, dimensions.body), "Dental Care horizontal overflow at " + width + "px: " + JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport);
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
  expect(await card.evaluate(element => getComputedStyle(element).transitionProperty)).toBe("none");
});

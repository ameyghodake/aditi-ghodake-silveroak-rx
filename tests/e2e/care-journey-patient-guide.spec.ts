import { expect, test } from "@playwright/test";

const widths = [320, 360, 375, 390, 430, 620, 680, 768, 900, 1024, 1280, 1440, 1920];

test("care journey explains the four visit stages in a clear sequence", async ({ page }) => {
  await page.goto("/#your-visit");
  const section = page.locator("#your-visit");
  await expect(section.getByRole("heading", { name: /Know what to expect/i })).toBeVisible();
  await expect(section.locator("ol > li")).toHaveCount(4);
  for (const heading of ["Tell us what matters", "Understand your oral health", "Review your options", "Know what happens next"]) {
    await expect(section.getByRole("heading", { name: heading })).toBeVisible();
  }
  await expect(section.getByRole("link", { name: /Prepare for your visit/i })).toHaveAttribute("href", "#patient-guide");
  await expect(section.getByText(/Decisions about care should be made with your dental professional/i)).toBeVisible();
});

test("patient guide presents all preparation reminders and a working clinic contact", async ({ page }) => {
  await page.goto("/#patient-guide");
  const section = page.locator("#patient-guide");
  await expect(section.getByRole("heading", { name: /A little preparation/i })).toBeVisible();
  await expect(section.locator(".patient-guide-list > li")).toHaveCount(4);
  await expect(section.getByText(/current medicines and known allergies/i)).toBeVisible();
  await expect(section.getByText(/symptoms, when they started/i)).toBeVisible();
  await expect(section.getByText(/previous dental records or reports/i)).toBeVisible();
  await expect(section.getByText(/treatment options, expected costs, and aftercare/i)).toBeVisible();
  await expect(section.getByRole("link", { name: /Call the clinic/i })).toHaveAttribute("href", "tel:+917798363387");
  await expect(section.getByText(/urgent or rapidly worsening symptoms/i)).toBeVisible();
});

test("care journey and patient guide remain responsive without horizontal overflow", async ({ page }) => {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    for (const id of ["your-visit", "patient-guide"]) await expect(page.locator("#" + id)).toBeAttached();
    const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
    expect(dimensions.content, "horizontal overflow at " + width + "px").toBeLessThanOrEqual(dimensions.viewport);
  }
});

test("care journey and patient guide respect reduced-motion preferences", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const journeyLink = page.locator(".journey-guide-link");
  const guideLink = page.locator(".patient-guide-panel-foot a");
  await expect.poll(() => journeyLink.evaluate(el => getComputedStyle(el).transitionDuration)).toBe("0s");
  await expect.poll(() => guideLink.evaluate(el => getComputedStyle(el).transitionDuration)).toBe("0s");
});

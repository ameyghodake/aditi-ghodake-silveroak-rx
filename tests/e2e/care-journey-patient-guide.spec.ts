import { expect, test } from "@playwright/test";

const widths = [320, 360, 375, 390, 430, 620, 680, 768, 900, 1024, 1280, 1440, 1920];

test("the three-step visit journey is concise and easy to scan", async ({ page }) => {
  await page.goto("/#your-visit");
  const section = page.locator("#your-visit");
  await expect(section.getByRole("heading", { name: /Know your next step/i })).toBeVisible();
  await expect(section.locator(".approach-principle")).toHaveCount(3);
  for (const heading of ["Start with a conversation", "Understand your options", "Choose the next step"]) {
    await expect(section.getByRole("heading", { name: heading })).toBeVisible();
  }
  await expect(section.getByRole("link", { name: /What to bring/i })).toHaveAttribute("href", "#patient-guide");
});

test("patient guide presents short preparation reminders and a working clinic contact", async ({ page }) => {
  await page.goto("/#patient-guide");
  const section = page.locator("#patient-guide");
  await expect(section.getByRole("heading", { name: /A little preparation/i })).toBeVisible();
  await expect(section.locator(".patient-guide-list > li")).toHaveCount(4);
  await expect(section.locator(".patient-guide-list")).toBeVisible();
  await expect(section.locator(".patient-guide-check svg")).toHaveCount(4);
  for (const phrase of [/current medicines and known allergies/i, /symptoms and when they started/i, /previous dental records or reports/i, /treatment options, costs and aftercare/i]) {
    await expect(section.getByText(phrase)).toBeVisible();
  }
  await expect(section.getByRole("link", { name: /Call the clinic/i })).toHaveAttribute("href", "tel:+917798363387");
  await expect(section.getByText(/urgent or rapidly worsening symptoms/i)).toBeVisible();
});

test("visit journey and patient guide remain responsive without horizontal overflow", async ({ page }) => {
  await page.goto("/");
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));
    expect(Math.max(dimensions.document, dimensions.body), "horizontal overflow at " + width + "px").toBeLessThanOrEqual(dimensions.viewport);
    for (const id of ["your-visit", "patient-guide"]) {
      const section = page.locator("#" + id);
      await expect(section).toBeVisible();
      await expect(section.locator("h2")).toBeVisible();
    }
  }
});

test("visit journey and patient guide respect reduced-motion preferences", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const selector of [".approach-principle", ".approach-text-link", ".patient-guide-check", ".patient-guide-panel-foot a"]) {
    await expect.poll(() => page.locator(selector).first().evaluate(el => getComputedStyle(el).transitionProperty)).toBe("none");
  }
});

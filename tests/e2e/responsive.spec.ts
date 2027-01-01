import { expect, test } from "@playwright/test";

const widths = [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920, 2560];

async function useLocalTestMode(page: import("@playwright/test").Page) {
  // Keep CI isolated from the clinic's Supabase project and avoid a real sign-in flow.
  // Browser tests use synthetic, browser-local data only.
  await page.route("**/config.js", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: "window.SUPABASE_CONFIG = { url: '', anon: '', allowSignup: false };",
  }));
}

test("clinical workspace fits the required viewport matrix @visual", async ({ page }, testInfo) => {
  await useLocalTestMode(page);
  await page.goto("/prescription-runtime.html");
  await expect(page.locator("#main")).toBeVisible();
  await expect(page.locator('nav button[data-t="new"]')).toBeVisible();
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({ viewport: window.innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth }));
    expect(Math.max(dimensions.document, dimensions.body), "horizontal overflow at " + width + "px: " + JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport);
    await page.screenshot({ path: testInfo.outputPath("workspace-" + width + ".png"), fullPage: true, animations: "disabled" });
  }
});

test("workspace navigation changes the active clinical section", async ({ page }) => {
  await useLocalTestMode(page);
  await page.goto("/prescription-runtime.html");
  for (const [tab, section] of [["patients", "#t-patients"], ["history", "#t-history"], ["reports", "#t-reports"], ["settings", "#t-settings"], ["new", "#t-new"]]) {
    await page.locator('nav button[data-t="' + tab + '"]').click();
    await expect(page.locator(section)).toBeVisible();
    await expect(page.locator('nav button[data-t="' + tab + '"]')).toHaveAttribute("aria-current", "page");
  }
});


test("mobile clinical navigation keeps concise labels visible and usable", async ({ page }) => {
  await useLocalTestMode(page);
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto("/prescription-runtime.html");
  await expect(page.locator(".app-sidebar nav")).toHaveCSS("flex-direction", "row");
  const navHeight = await page.locator(".app-sidebar nav").evaluate((element) => element.getBoundingClientRect().height);
  expect(navHeight).toBeLessThan(70);
  const labelWidths = await page.locator(".app-sidebar nav button .short").evaluateAll((elements) =>
    elements.map((element) => ({ client: element.clientWidth, scroll: element.scrollWidth })),
  );
  expect(labelWidths.every((label) => label.scroll <= label.client)).toBeTruthy();
  for (const [tab, label] of [["new", "New Rx"], ["patients", "Patients"], ["history", "History"], ["reports", "Reports"], ["settings", "Settings"]]) {
    const button = page.locator('#nav button[data-t="' + tab + '"]');
    await expect(button.locator(".short")).toBeVisible();
    await expect(button).toHaveAccessibleName(label);
  }
});

test("private clinic workspaces preserve the Silver Oak forest-green and cream palette", async ({ page }) => {
  await useLocalTestMode(page);

  await page.goto("/prescription-runtime.html");
  const prescriptionTheme = await page.evaluate(() => ({
    deep: getComputedStyle(document.documentElement).getPropertyValue("--so-deep").trim(),
    accent: getComputedStyle(document.documentElement).getPropertyValue("--so-accent").trim(),
  }));
  expect(prescriptionTheme.deep).toBe("#102d27");
  expect(prescriptionTheme.accent).toBe("#286b58");

  await page.goto("/attendance.html");
  await expect(page.locator(".att-login")).toBeVisible();
  const attendanceTheme = await page.evaluate(() => ({
    deep: getComputedStyle(document.documentElement).getPropertyValue("--att-forest-deep").trim(),
    accent: getComputedStyle(document.documentElement).getPropertyValue("--att-forest").trim(),
    browserTheme: document.querySelector('meta[name="theme-color"]')?.getAttribute("content"),
  }));
  expect(attendanceTheme.deep).toBe("#102d27");
  expect(attendanceTheme.accent).toBe("#173d35");
  expect(attendanceTheme.browserTheme).toBe("#142d3a");

  await page.goto("/equipment.html");
  await expect(page.locator(".equipment-auth")).toBeVisible();
  const equipmentTheme = await page.evaluate(() => ({
    canvas: getComputedStyle(document.querySelector(".equipment-auth")!).backgroundColor,
    brand: getComputedStyle(document.querySelector(".equipment-brand-mark")!).backgroundColor,
  }));
  expect(equipmentTheme.canvas).toBe("rgb(244, 243, 237)");
  expect(equipmentTheme.brand).toBe("rgb(23, 61, 53)");
});

test("clinical workspace uses calm solid surfaces and restrained entrance motion", async ({ page }) => {
  await useLocalTestMode(page);
  await page.goto("/prescription-runtime.html");
  const visualPolicy = await page.evaluate(() => ({
    bodyBackgroundImage: getComputedStyle(document.body).backgroundImage,
    sidebarBackgroundImage: getComputedStyle(document.querySelector(".app-sidebar")!).backgroundImage,
    topbarBackdropFilter: getComputedStyle(document.querySelector(".topbar")!).backdropFilter,
    cardAnimationDuration: getComputedStyle(document.querySelector(".card")!).animationDuration,
  }));
  expect(visualPolicy.bodyBackgroundImage).toBe("none");
  expect(visualPolicy.sidebarBackgroundImage).toBe("none");
  expect(visualPolicy.topbarBackdropFilter).toBe("none");
  expect(parseFloat(visualPolicy.cardAnimationDuration) * (visualPolicy.cardAnimationDuration.endsWith("ms") ? 1 : 1000)).toBeLessThanOrEqual(300);
});

test("clinic homepage remains usable without horizontal overflow across viewports @visual", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /A healthier smile starts with/i })).toBeVisible();
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({ viewport: window.innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth }));
    expect(Math.max(dimensions.document, dimensions.body), "homepage horizontal overflow at " + width + "px: " + JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport);
    await page.screenshot({ path: testInfo.outputPath("homepage-" + width + ".png"), fullPage: true, animations: "disabled" });
  }
});

test("complete clinic logo is used in the homepage header and footer", async ({ page }) => {
  await page.goto("/");
  const headerLogo = page.locator("header.site-header .brand-logo");
  const footerLogo = page.locator("footer.site-footer .brand-logo");

  await expect(headerLogo).toHaveAttribute("src", /silver-oak-dentistry-logo\.svg/);
  await expect(footerLogo).toHaveAttribute("src", /silver-oak-dentistry-logo-reversed\.svg/);
  await expect(headerLogo).toBeVisible();
  await expect(footerLogo).toBeVisible();
  await expect.poll(() => headerLogo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect.poll(() => footerLogo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect.poll(() => headerLogo.evaluate((image: HTMLImageElement) => image.naturalHeight)).toBeGreaterThan(0);
  await expect.poll(() => footerLogo.evaluate((image: HTMLImageElement) => image.naturalHeight)).toBeGreaterThan(0);
  await expect(page.locator(".brand-copy, .brand-mark")).toHaveCount(0);

  for (const width of [320, 375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(headerLogo).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));
    expect(Math.max(dimensions.document, dimensions.body)).toBeLessThanOrEqual(dimensions.viewport);
  }
});

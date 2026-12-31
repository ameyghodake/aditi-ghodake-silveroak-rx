import { expect, test } from "@playwright/test";

test("visit section presents accurate clinic details and purposeful actions", async ({ page }) => {
  await page.goto("/#visit-us");
  const section = page.locator("#visit-us");
  await expect(section.getByRole("heading", { name: /Your healthier smile starts here/i })).toBeVisible();
  await expect(section.getByText(/FIND YOUR WAY TO SILVER OAK/i)).toBeVisible();
  await expect(section.locator(".visit-map-frame img")).toHaveAttribute("src", "/visit-route-illustration.svg");
  await expect(section.locator("address")).toContainText("Shirala Naka");
  await expect(section.locator("address")).toContainText("Uran Ishwarpur");
  await expect(section.getByText(/Monday – Sunday/i)).toBeVisible();
  const directions = section.getByRole("link", { name: /Get directions/i });
  await expect(directions).toHaveAttribute("href", /google\.com\/maps/);
  await expect(directions).toHaveAttribute("target", "_blank");
  await expect(directions).toHaveAttribute("rel", "noopener noreferrer");
  await expect(section.getByRole("link", { name: /Call Silver Oak Dentistry at \+91 77983 63387/i })).toHaveAttribute("href", "tel:+917798363387");
  const whatsapp = section.getByRole("link", { name: /Message Silver Oak Dentistry on WhatsApp/i });
  await expect(whatsapp).toHaveAttribute("href", "https://wa.me/917798363387");
  await expect(whatsapp).toHaveAttribute("target", "_blank");
  await expect(whatsapp).toHaveAttribute("rel", "noopener noreferrer");
  await expect(section.getByRole("link", { name: /Open location in Google Maps/i })).toHaveAttribute("href", /google\.com\/maps/);
});

test("visit section actions open the intended destination and support keyboard use", async ({ page }) => {
  await page.goto("/");
  const directions = page.locator(".visit-directions-button");
  await directions.focus();
  await expect(directions).toBeFocused();
  const popupPromise = page.waitForEvent("popup");
  await directions.click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL(/google\.com\/maps\/place\/Silver\+oak\+dentistry/);
  await popup.close();
  const call = page.locator(".visit-call-button");
  await expect(call).toHaveAttribute("href", "tel:+917798363387");
  await expect(page.getByRole("link", { name: /Message Silver Oak Dentistry on WhatsApp/i })).toBeVisible();
  await expect(call).toBeVisible();
  await page.locator(".visit-card-directions").focus();
  await expect(page.locator(".visit-card-directions")).toBeFocused();
});

test("homepage navigation and calls to action all point to valid destinations", async ({ page }) => {
  await page.goto("/");
  const internalLinks = page.locator('a[href^="#"]');
  const count = await internalLinks.count();
  for (let i = 0; i < count; i += 1) {
    const href = await internalLinks.nth(i).getAttribute("href");
    expect(href, "internal link must have a fragment").toBeTruthy();
    if (href && href !== "#") await expect(page.locator(href)).toHaveCount(1);
  }
  const telephoneLinks = page.locator('a[href^="tel:"]');
  expect(await telephoneLinks.count()).toBeGreaterThan(0);
  for (let i = 0; i < await telephoneLinks.count(); i += 1) {
    await expect(telephoneLinks.nth(i)).toHaveAttribute("href", /^tel:\+?[0-9]+$/);
  }
  const externalLinks = page.locator('a[target="_blank"]');
  for (let i = 0; i < await externalLinks.count(); i += 1) {
    await expect(externalLinks.nth(i)).toHaveAttribute("rel", /noopener/);
  }
  for (const [label, fragment] of [["Our approach", "approach"], ["Dental care", "services"], ["Patient guide", "patient-guide"], ["Find us", "visit-us"]]) {
    const link = page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: label });
    await link.click();
    await expect(page).toHaveURL(new RegExp("#" + fragment + "$"));
  }
});

test("visit section remains balanced and usable from mobile to wide desktop", async ({ page }) => {
  await page.goto("/");
  for (const width of [320, 360, 375, 390, 430, 620, 720, 760, 980, 1040, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));
    expect(Math.max(dimensions.document, dimensions.body), "horizontal overflow at " + width + "px").toBeLessThanOrEqual(dimensions.viewport);
    await expect(page.locator("#visit-us h2")).toBeVisible();
    await expect(page.locator(".visit-directions-button")).toBeVisible();
    await expect(page.locator(".visit-call-button")).toBeVisible();
  }
  const alignment = await page.locator(".visit-us-shell").evaluate(el => {
    const shell = el.getBoundingClientRect();
    const copy = el.querySelector(".visit-us-copy")!.getBoundingClientRect();
    const visual = el.querySelector(".visit-us-visual")!.getBoundingClientRect();
    return { shellLeft: shell.left, shellRight: shell.right, copyTop: copy.top, visualTop: visual.top, gap: visual.left - copy.right };
  });
  expect(alignment.gap).toBeGreaterThan(20);
  expect(alignment.gap).toBeLessThan(110);
});

test("visit section motion respects reduced-motion preference", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
  await expect(page.locator("#visit-us h2")).toBeVisible();
  await expect.poll(() => page.locator(".visit-directions-button").evaluate(el => getComputedStyle(el).transitionProperty)).toBe("none");
  const svgResponse = await page.request.get("/visit-route-illustration.svg");
  expect(svgResponse.ok()).toBeTruthy();
  const svgMarkup = await svgResponse.text();
  expect(svgMarkup).toContain("@media (prefers-reduced-motion: reduce)");
  expect(svgMarkup).toContain(".route-traveller");
  expect(svgMarkup).toContain("animation: none !important");
});

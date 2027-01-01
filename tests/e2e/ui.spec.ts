import { expect, test, type Page } from "@playwright/test";

async function openDesk(page: Page, width: number, height = 812) {
  await page.setViewportSize({ width, height });
  await page.route("**/config.js", (route) => route.fulfill({ contentType: "application/javascript", body: "window.SUPABASE_CONFIG = { url: '', anon: '' };" }));
  await page.addInitScript(() => {
    // Make the fixture unambiguously local-only before config.js and the runtime execute.
    // This prevents a repository/deployment config from opening the real sign-in modal
    // and intercepting the form interaction under test.
    Object.defineProperty(window, "SUPABASE_CONFIG", {
      configurable: true,
      get: () => ({ url: "", anon: "" }),
    });
    const patient = { uid: "p1", name: "Asha Patil", phone: "9822000001", age: "34", gender: "Female", allergies: "penicillin" };
    const rx = Array.from({ length: 12 }, (_, i) => ({ uid: "r" + i, id: Date.now() - i * 86_400_000, date: "01 Jan 2027", patient, dx: "Dental caries", meds: [{ n: "Amoxicillin + Clavulanate 625 mg", f: "1-0-1", d: "5 days", i: "After food" }], advice: "", follow: "", sent: false }));
    localStorage.setItem("dentrx.v1", JSON.stringify({ settings: {}, patients: [patient], rx }));
  });
  await page.goto("/prescription-runtime.html");
}
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test("prescription views with data never scroll sideways @visual", async ({ page }) => {
  await openDesk(page, 1280);
  for (const width of [320, 375, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const tab of ["new", "patients", "history", "reports", "settings"]) {
      await page.evaluate((name) => (window as unknown as { showTab: (t: string) => void }).showTab(name), tab);
      await expect.poll(() => overflow(page), { message: tab + " at " + width }).toBeLessThanOrEqual(0);
    }
  }
});

test("a long medicine name is fully visible in the entry field", async ({ page }) => {
  for (const width of [375, 1280]) {
    await openDesk(page, width);
    await page.locator("#addMed").click();
    const input = page.locator('#meds [data-k="n"]');
    await input.fill("Amoxicillin + Clavulanate 625 mg");
    await expect.poll(() => input.evaluate((el: HTMLInputElement) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  }
});

test("phone: tab bar sits at the bottom and history actions are on screen", async ({ page }) => {
  await openDesk(page, 375);
  const nav = await page.locator("#nav").boundingBox();
  expect(nav!.y + nav!.height).toBeGreaterThan(790);
  await page.locator('#nav button[data-t="history"]').click();
  const send = page.locator("#hList [data-pdf]").first();
  const box = await send.boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(375);
});

test("the closed WhatsApp dialog is hidden from keyboard and screen readers", async ({ page }) => {
  await openDesk(page, 1280);
  await expect(page.locator("#attach")).toBeHidden();
});

test("the prescription is fully opaque the instant the page switches to print @visual", async ({ page }) => {
  await openDesk(page, 1280);
  await page.waitForTimeout(1200);
  await page.emulateMedia({ media: "print" });
  const opacity = await page.locator("#paper").evaluate((paper) => {
    let value = 1;
    for (let node: Element | null = paper; node; node = node.parentElement) value *= Number(getComputedStyle(node).opacity);
    return value;
  });
  expect(opacity).toBe(1);
  await expect(page.locator("#t-new")).toHaveCSS("animation-name", "none");
});

test("homepage headline accent matches the headline size", async ({ page }) => {
  await page.goto("/");
  const sizes = await page.locator("#hero-title").evaluate((h1) => [getComputedStyle(h1).fontSize, getComputedStyle(h1.querySelector("em")!).fontSize]);
  expect(sizes[1]).toBe(sizes[0]);
});

test("phone contact bar is hidden over the hero and appears after it", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const bar = page.getByRole("navigation", { name: "Quick contact" });
  await expect(bar).toBeHidden();
  await page.locator("#services").scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 600);
  await expect(bar).toBeVisible();
  await expect(bar.getByRole("link", { name: "Call" })).toHaveAttribute("href", "tel:+917798363387");
});

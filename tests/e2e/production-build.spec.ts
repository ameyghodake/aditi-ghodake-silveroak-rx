import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("built production site renders the expanded homepage and opens the clinical workspace without browser errors", async ({ page }) => {
  const pageErrors: string[] = [];
  const failedLocalRequests: string[] = [];
  const badLocalResponses: string[] = [];

  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("requestfailed", request => {
    if (new URL(request.url()).origin === new URL(page.url() || "http://127.0.0.1:4174").origin) {
      failedLocalRequests.push(request.url());
    }
  });
  page.on("response", response => {
    if (new URL(response.url()).origin === "http://127.0.0.1:4174" && response.status() >= 400) {
      badLocalResponses.push(`${response.status()} ${response.url()}`);
    }
  });

  await page.route("**/config.js", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: "window.SUPABASE_CONFIG = { url: '', anon: '', allowSignup: false };",
  }));

  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page).toHaveTitle("Silver Oak Dental Clinic");
  await expect(page.getByRole("heading", { name: /A healthier smile starts with/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Know what to expect/i })).toBeAttached();
  await expect(page.getByRole("heading", { name: /Make the most of/i })).toBeAttached();
  await expect(page.getByRole("list").filter({ has: page.getByText(/Bring a list of current medicines/i) })).toBeAttached();
  await expect(page.getByRole("link", { name: "Patient guide" })).toHaveAttribute("href", "#patient-guide");
  await expect(page.locator(".hero-section")).toBeVisible();
  await expect(page.locator(".site-header")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await expect.poll(() => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return Boolean(registration?.active);
  })).toBe(true);

  await page.getByRole("button", { name: /Open prescription maker/i }).click();
  const clinical = page.frameLocator('iframe[title="Silver Oak Dental Clinic prescription maker"]');
  await expect(clinical.locator("#main")).toBeVisible();
  await expect(clinical.locator('nav button[data-t="new"]')).toBeVisible();
  await expect(clinical.locator(".app-sidebar")).toBeVisible();

  const runtimeHtml = await readFile(new URL("../../prescription-runtime.html", import.meta.url), "utf8");
  const declaredStylesheets = [...runtimeHtml.matchAll(/href="css\/([^"]+\\.css)"/g)].map(([, name]) => name);
  expect(declaredStylesheets).toEqual([
    "base.css",
    "clinical-components.css",
    "workspace-visuals.css",
    "prescription-workspace.css",
    "theme.css",
    "layout.css",
    "accessibility.css",
    "interactions.css",
    "brand-theme.css",
  ]);
  expect(declaredStylesheets.some(name => /download|refinement|refresh|polish|fixes/i.test(name ?? ""))).toBe(false);

  const bundledStylesheets = await clinical.locator('link[rel="stylesheet"]').evaluateAll(links =>
    links.map(link => new URL((link as HTMLLinkElement).href))
      .filter(url => url.origin === location.origin)
      .map(url => url.pathname)
  );
  expect(bundledStylesheets).toHaveLength(1);
  expect(bundledStylesheets[0]).toMatch(/prescriptionRuntime-.*\\.css$/);

  expect(pageErrors, "uncaught browser exceptions").toEqual([]);
  expect(failedLocalRequests, "failed same-origin requests").toEqual([]);
  expect(badLocalResponses, "same-origin HTTP errors").toEqual([]);
});

test("expanded homepage stays usable without horizontal overflow across key viewport widths", async ({ page }) => {
  for (const width of [320, 375, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /A healthier smile starts with/i })).toBeVisible();
    await expect(page.locator("#your-visit")).toBeAttached();
    await expect(page.locator("#patient-guide")).toBeAttached();
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));
    expect(dimensions.content, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(dimensions.viewport);
    expect(await page.locator("h1").count()).toBe(1);
  }
});

test("legacy entry redirects to the homepage in the production build", async ({ page }) => {
  await page.goto("/legacy.html", { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: /A healthier smile starts with/i })).toBeVisible();
});

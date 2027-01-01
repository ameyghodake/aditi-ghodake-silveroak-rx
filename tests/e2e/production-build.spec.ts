import { expect, test } from "@playwright/test";

test("production homepage is a customer-facing clinic website with working contact details", async ({ page }) => {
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

  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page).toHaveTitle("Silver Oak — Dentistry Beyond Artistry | Dental Clinic");
  await expect.poll(() => page.locator("#root").innerText()).not.toContain("The homepage is starting");
  const inlineExecutableScripts = await page.locator("script:not([src])").count();
  expect(inlineExecutableScripts, "CSP-compatible production HTML must not contain inline scripts").toBe(0);
  await expect(page.getByRole("heading", { name: /A healthier smile starts with/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Know your next step/i })).toBeAttached();
  await expect(page.getByRole("heading", { name: /A little preparation/i })).toBeAttached();
  await expect(page.getByRole("heading", { name: /Your healthier smile/i })).toBeAttached();
  await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Find us" })).toHaveAttribute("href", "#visit-us");
  await expect(page.getByRole("link", { name: "Your visit" }).first()).toHaveAttribute("href", "#your-visit");
  const phoneLinks = page.locator('a[href="tel:+917798363387"]');
  await expect(phoneLinks).toHaveCount(4);
  await expect(phoneLinks.first()).toBeVisible();
  await expect(phoneLinks.last()).toBeVisible();
  await expect(page.locator('a[href*="google.com/maps/search/"]')).toHaveCount(2);
  await expect(page.locator(".hero-section")).toBeVisible();
  await expect(page.locator(".site-header")).toBeVisible();
  await expect(page.locator(".visit-details-card address")).toContainText("Islampur");

  const homepageIllustrations = page.locator(
    ".dental-care-artwork img, .approach-artwork img, .visit-map-frame img",
  );
  await expect(homepageIllustrations).toHaveCount(4);
  await homepageIllustrations.evaluateAll(images => {
    images.forEach(image => { (image as HTMLImageElement).loading = "eager"; });
  });
  await expect.poll(async () => homepageIllustrations.evaluateAll(images =>
    images.every(image => {
      const img = image as HTMLImageElement;
      return img.complete && img.naturalWidth > 0;
    }),
  ), { message: "all homepage SVG illustrations must load from the deployed base path" }).toBe(true);
  const illustrationSources = await homepageIllustrations.evaluateAll(images =>
    images.map(image => (image as HTMLImageElement).getAttribute("src") ?? ""),
  );
  expect(illustrationSources.every(source => !source.startsWith("/")),
    "homepage illustrations must use base-path-safe relative URLs").toBe(true);
  await expect(page.locator(".visit-detail").filter({ hasText: "OPENING HOURS" })).toContainText("By appointment");
  await expect(page.locator(".site-nav")).not.toContainText(/prescription|workspace|clinical/i);
  await expect(page.locator("body")).not.toContainText(/prescription maker|prescription desk|private clinical workspace/i);
  await expect(page.locator('a[href*="prescription-runtime"]')).toHaveCount(1);
  await expect(page.locator('a[href="./prescription-runtime.html"]')).toHaveCount(1);
  await expect(page.getByRole("link", { name: /Staff workspace/i })).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);

  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await expect.poll(() => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return Boolean(registration?.active);
  })).toBe(true);

  expect(pageErrors, "uncaught browser exceptions").toEqual([]);
  expect(failedLocalRequests, "failed same-origin requests").toEqual([]);
  expect(badLocalResponses, "same-origin HTTP errors").toEqual([]);
});

test("staff workspace footer link opens the private clinical workspace behind its sign-in gate", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "supabase", {
      configurable: true,
      value: {
        createClient: () => ({
          auth: {
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
            getSession: async () => ({ data: { session: null } }),
          },
        }),
      },
    });
  });
  await page.route("**/config.js", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: "window.SUPABASE_CONFIG = { url: 'https://clinic-test.supabase.co', anon: 'test-publishable-key', allowSignup: false };",
  }));

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("link", { name: /Staff workspace/i }).click();
  await expect(page).toHaveURL(/prescription-runtime\.html$/);
  await expect(page).toHaveTitle(/Silver Oak Dental Clinic – Prescriptions/);
  await expect(page.locator("#auth")).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Silver Oak Dental Clinic" })).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex,nofollow");
});

test("expanded homepage stays usable without horizontal overflow across key viewport widths", async ({ page }) => {
  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /A healthier smile starts with/i })).toBeVisible();
    await expect(page.locator("#your-visit")).toBeAttached();
    await expect(page.locator("#patient-guide")).toBeAttached();
    await expect(page.locator("#services")).toBeAttached();
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));
    const overflowingElements = await page.evaluate(() => {
      const viewportWidth = document.documentElement.clientWidth;
      return Array.from(document.querySelectorAll<HTMLElement>("body *"))
        .map(element => {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return {
            tag: element.tagName.toLowerCase(),
            id: element.id,
            className: typeof element.className === "string" ? element.className : "",
            right: Math.round(rect.right),
            width: Math.round(rect.width),
            minWidth: style.minWidth,
            position: style.position,
            overflowX: style.overflowX,
            text: (element.textContent || "").trim().slice(0, 80),
            ancestors: [element.parentElement, element.parentElement?.parentElement, element.parentElement?.parentElement?.parentElement]
              .filter((parent): parent is HTMLElement => Boolean(parent))
              .map(parent => ({ tag: parent.tagName.toLowerCase(), id: parent.id, className: typeof parent.className === "string" ? parent.className : "" })),
          };
        })
        .filter(element => element.right > viewportWidth + 1 && element.width > 0)
        .sort((a, b) => b.right - a.right)
        .slice(0, 12);
    });
    expect(
      dimensions.content,
      `horizontal overflow at ${width}px; offending elements: ${JSON.stringify(overflowingElements)}`,
    ).toBeLessThanOrEqual(dimensions.viewport);
    expect(await page.locator("h1").count()).toBe(1);
  }
});



test("homepage SVG illustrations render on a narrow mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/", { waitUntil: "networkidle" });

  const illustrations = page.locator(
    ".dental-care-artwork img, .approach-artwork img, .visit-map-frame img",
  );
  await expect(illustrations).toHaveCount(4);

  await expect.poll(async () => illustrations.evaluateAll(images =>
    images.every(image => {
      const img = image as HTMLImageElement;
      return img.complete && img.naturalWidth > 0 && img.naturalHeight > 0;
    }),
  ), { message: "all homepage SVG illustrations should load on mobile without lazy-load deferral" }).toBe(true);

  for (const illustration of await illustrations.all()) {
    await illustration.scrollIntoViewIfNeeded();
    await expect(illustration).toBeVisible();
    const dimensions = await illustration.evaluate(image => {
      const rect = image.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });
    expect(dimensions.width, "mobile SVG should have a rendered width").toBeGreaterThan(0);
    expect(dimensions.height, "mobile SVG should have a rendered height").toBeGreaterThan(0);
  }
});

test("production attendance entry is built as a private noindex workspace", async ({ page }) => {
  await page.route("**/config.js", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: "window.SUPABASE_CONFIG = { url: '', anon: '', allowSignup: false };",
  }));
  await page.goto("/attendance.html", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveTitle(/Attendance Workspace/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex,nofollow");
  await expect(page.getByRole("heading", { name: "Attendance" })).toBeVisible();
  await expect(page.locator(".att-sidebar")).toHaveCount(0);
});

test("legacy entry redirects to the public clinic homepage", async ({ page }) => {
  await page.goto("/legacy.html", { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: /A healthier smile starts with/i })).toBeVisible();
});

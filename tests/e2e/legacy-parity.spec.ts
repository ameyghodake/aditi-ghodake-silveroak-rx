import { expect, test } from "@playwright/test";

test("existing clinical regression suite passes against the preserved legacy runtime", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/tests/index.html");
  const summary = page.locator("#summary");
  await expect(summary).toContainText(/^(PASS|FAIL):/, { timeout: 210_000 });
  const result = await summary.innerText();
  expect(result, "legacy browser regression suite reported failures").toMatch(/^PASS: \d+ passed, 0 failed, \d+ total$/);
});


test("prescription output can switch between English and Marathi and remembers the choice", async ({ page }) => {
  // Run against deterministic local-only data; do not allow repository config to open cloud auth.
  await page.route("**/config.js", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: "window.SUPABASE_CONFIG = { url: '', anon: '', allowSignup: false };",
  }));
  await page.goto("/prescription-runtime.html");
  const english = page.locator("#rxLangEn");
  const marathi = page.locator("#rxLangMr");

  await expect(english).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".preview-toolbar #rxLangEn")).toBeVisible();
  await marathi.click();
  await expect(marathi).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("lang", "mr");

  await page.locator("#pName").fill("Asha Patil");
  await page.locator("#dx").fill("Acute pulpitis");
  await page.locator("#advice").fill("Avoid hot food/drink for 2 hours\nSoft diet for 2 days");
  await page.locator("#addMed").click();
  await page.locator('#meds [data-k="n"]').fill("Amoxicillin 500 mg");

  await expect(page.locator("#paper")).toContainText("निदान:");
  await expect(page.locator("#paper")).toContainText("जेवणानंतर");
  await expect(page.locator("#paper")).toContainText("२ तास गरम अन्न किंवा पेय घेणे टाळा");
  await expect(page.locator("#paper")).toContainText("Get well soon");
  await expect(page.locator("#paper")).not.toContainText("लवकर बरे व्हा");
  const message = await page.evaluate(() => {
    const app = window as typeof window & { buildMessage: (rx: unknown) => string };
    return app.buildMessage({
      date: "30 Dec 2026",
      patient: { name: "Asha Patil", age: "", gender: "Female", allergies: "" },
      dx: "Acute pulpitis",
      meds: [{ n: "Amoxicillin 500 mg", f: "1-1-1", d: "5 days", i: "After food" }],
      advice: "Avoid hot food/drink for 2 hours",
      follow: ""
    });
  });
  expect(message).toContain("औषधे");
  expect(message).toContain("२ तास गरम अन्न किंवा पेय घेणे टाळा");
  expect(message).toContain("Get well soon");

  await english.click();
  await expect(english).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#paper")).toContainText("Diagnosis:");
  await expect(page.locator("#paper")).toContainText("After food");
  await expect(page.locator("#paper")).toContainText("Avoid hot food/drink for 2 hours");

  await marathi.click();
  await page.reload();
  await expect(marathi).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("lang", "mr");
});

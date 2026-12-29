import { expect, test } from "@playwright/test";

test("existing clinical regression suite passes against the preserved legacy runtime", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/tests/index.html");
  const summary = page.locator("#summary");
  await expect(summary).toContainText(/^(PASS|FAIL):/, { timeout: 210_000 });
  const result = await summary.innerText();
  const failures = await page.locator("#out .bad").allTextContents();
  expect(result + (failures.length ? "\\n" + failures.join("\\n") : ""), "legacy browser regression suite reported failures").toMatch(/^PASS: \d+ passed, 0 failed, \d+ total$/);
});

import { expect, test } from "@playwright/test";

test("prescription composer requires clinician-entered structured medicine details", async ({ page }) => {
  await page.route("**/config.js", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: 'window.SUPABASE_CONFIG = { url: "", anon: "", allowSignup: false };',
  }));

  await page.goto("/prescription-runtime.html");
  await expect(page.locator("#localMode")).toBeVisible();
  await expect(page.locator("#meds .med")).toHaveCount(0);
  await expect(page.locator("#tplChips")).toContainText("No verified medicine catalogue is connected");
  await expect(page.locator("#warns")).toContainText("Allergy status not recorded");
  await expect(page.locator("#pAllStatus")).toHaveValue("unknown");
  await page.locator("#pAllStatus").selectOption("none");
  await expect(page.locator("#paper")).toContainText("No known allergies recorded");
  await page.locator("#pAllStatus").selectOption("known");
  await expect(page.locator("#pAll")).toBeEnabled();
  await expect(page.locator("#pAll")).toHaveAttribute("required", "");
  await page.locator("#pAll").fill("Clinician-recorded allergy");
  await expect(page.locator("#paper")).toContainText("Clinician-recorded allergy");
  await page.locator("#pAllStatus").selectOption("unknown");
  await expect(page.locator("#pAll")).toBeDisabled();

  await page.getByRole("button", { name: "+ Add custom medicine" }).click();
  await expect(page.locator("#warns")).toContainText("missing name");
  for (const field of ["n", "strength", "dose", "route", "frequency", "duration", "quantity"]) {
    await expect(page.locator(`#med-0-${field}`)).toHaveAttribute("required", "");
  }

  await page.locator("#med-0-n").fill("Clinician-entered medicine");
  await page.locator("#med-0-strength").fill("Verified strength");
  await page.locator("#med-0-dose").fill("Clinician-entered dosage");
  await page.locator("#med-0-route").selectOption("Oral");
  await page.locator("#med-0-frequency").fill("Clinician-entered frequency");
  await page.locator("#med-0-duration").fill("Clinician-entered duration");
  await page.locator("#med-0-quantity").fill("Clinician-entered quantity");
  await expect(page.locator("#paper")).toContainText("Clinician-entered medicine");
  await expect(page.locator("#paper")).toContainText("Strength: Verified strength");
  await expect(page.locator("#paper")).toContainText("Dosage: Clinician-entered dosage");
  await expect(page.locator("#paper")).toContainText("Route: Oral");

  await page.getByRole("button", { name: "+ Add custom medicine" }).click();
  await page.locator("#med-1-n").fill("Clinician-entered medicine");
  await page.locator("#med-1-strength").fill("Verified strength");
  await expect(page.locator("#warns")).toContainText("Possible duplicate medicine at entry 2");
});

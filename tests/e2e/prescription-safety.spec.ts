import { expect, test } from "@playwright/test";

type DemoPatient = {
  uid?: string;
  name: string;
  phone: string;
  age: string;
  gender: string;
  allergies: string;
};

type PrescriptionMedicine = {
  n: string;
  strength: string;
  dose: string;
  route: string;
  frequency: string;
  duration: string;
  quantity: string;
};

type ClinicalWindow = Window & {
  medicineIssues: (medicines: unknown[]) => string[];
  importDb: (backup: { patients: DemoPatient[]; rx: unknown[] }) => void;
  upsertPatient: (patient: Omit<DemoPatient, "uid">) => DemoPatient;
  reconcilePatientAllergies: (patient: Pick<DemoPatient, "name" | "phone" | "allergies">) => boolean;
  syncAllergyInput: (render?: boolean) => void;
  buildMessage: (prescription: {
    date: string;
    patient: { name: string; age?: string; allergies: string };
    dx: string;
    meds: PrescriptionMedicine[];
    advice: string;
    follow: string;
  }) => string;
};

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
  const malformedMedicationIssues = await page.evaluate(() => (window as unknown as ClinicalWindow).medicineIssues([null, {}]));
  expect(malformedMedicationIssues).toHaveLength(2);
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

  const allergyPreservation = await page.evaluate(() => {
    const app = window as unknown as ClinicalWindow;
    app.importDb({
      patients: [{ uid: 'existing', name: 'Existing Patient', phone: '9876543210', age: '35', gender: 'Other', allergies: 'Penicillin' }],
      rx: [],
    });
    return app.upsertPatient({ name: 'Existing Patient', phone: '9876543210', age: '35', gender: 'Other', allergies: '' }).allergies;
  });
  expect(allergyPreservation).toBe("Penicillin");

  const previousAllergyReview = await page.evaluate(() => {
    const app = window as unknown as ClinicalWindow;
    app.importDb({
      patients: [{ uid: 'existing', name: 'Existing Patient', phone: '9876543210', age: '35', gender: 'Other', allergies: 'Penicillin' }],
      rx: [],
    });
    const blocked = app.reconcilePatientAllergies({ name: 'Existing Patient', phone: '9876543210', allergies: '' });
    return {
      blocked,
      status: (document.querySelector("#pAllStatus") as HTMLSelectElement).value,
      allergies: (document.querySelector("#pAll") as HTMLInputElement).value,
    };
  });
  expect(previousAllergyReview.blocked).toBe(true);
  expect(previousAllergyReview.status).toBe("known");
  expect(previousAllergyReview.allergies).toBe("Penicillin");

  const conflictOverride = await page.evaluate(() => {
    const app = window as unknown as ClinicalWindow;
    (document.querySelector("#pAllStatus") as HTMLSelectElement).value = "none";
    (document.querySelector("#pAll") as HTMLInputElement).value = "";
    app.syncAllergyInput(false);
    window.confirm = () => false;
    const denied = app.reconcilePatientAllergies({ name: "Existing Patient", phone: "9876543210", allergies: "No known allergies" });
    window.confirm = () => true;
    const approved = app.reconcilePatientAllergies({ name: "Existing Patient", phone: "9876543210", allergies: "No known allergies" });
    return { denied, approved };
  });
  expect(conflictOverride.denied).toBe(true);
  expect(conflictOverride.approved).toBe(false);

  const textMessage = await page.evaluate(() => (window as unknown as ClinicalWindow).buildMessage({
    date: '29 Dec 2026',
    patient: { name: 'Sample Patient', allergies: 'No known allergies' },
    dx: 'Test diagnosis',
    meds: [{ n: 'Sample medicine', strength: '10 mg', dose: '1 tablet', route: 'Oral', frequency: 'Once daily', duration: '3 days', quantity: '3' }],
    advice: '',
    follow: '',
  }));
  expect(textMessage).toContain("Allergy status:");
  expect(textMessage).toContain("No known allergies recorded");
  await expect(page.locator("#paper")).toContainText("Strength: Verified strength");
  await expect(page.locator("#paper")).toContainText("Dosage: Clinician-entered dosage");
  await expect(page.locator("#paper")).toContainText("Route: Oral");

  await page.getByRole("button", { name: "+ Add custom medicine" }).click();
  await page.locator("#med-1-n").fill("Clinician-entered medicine");
  await page.locator("#med-1-strength").fill("Verified strength");
  await expect(page.locator("#warns")).toContainText("Possible duplicate medicine at entry 2");
});

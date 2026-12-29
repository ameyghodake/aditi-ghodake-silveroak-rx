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
  validate: (needPhone: boolean) => unknown;
  upsertPatient: (patient: Omit<DemoPatient, "uid">) => DemoPatient;
  drawRx: (context: CanvasRenderingContext2D, width: number, height: number, prescription: {
    date: string;
    language?: string;
    patient: { name: string; age?: string; gender?: string; allergies: string };
    dx: string;
    meds: PrescriptionMedicine[];
    advice: string;
    follow: string;
  }, paint: boolean) => number;
  makePDF: (prescription: {
    date: string;
    language?: string;
    patient: { name: string; age?: string; gender?: string; allergies: string };
    dx: string;
    meds: PrescriptionMedicine[];
    advice: string;
    follow: string;
  }) => Promise<Blob>;
  buildMessage: (prescription: {
    date: string;
    language?: string;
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
  await expect(page.locator("#tplChips [data-medicine-id]")).toHaveCount(12);
  await expect(page.locator("#medicineCatalogNotice")).toContainText("Strength, dosage, route, frequency, duration and quantity stay blank");
  await expect(page.locator("#medicineCatalogNotice")).toContainText("No interaction or contraindication checker is connected");
  await expect(page.locator("#warns")).not.toContainText("Allergy");
  await expect(page.locator("#pAllStatus")).toHaveValue("unknown");
  await expect(page.locator("#paper")).not.toContainText("Allergies");
  await page.locator("#pAllStatus").selectOption("none");
  await expect(page.locator("#paper")).toContainText("No known allergies");
  await page.locator("#pAllStatus").selectOption("known");
  await expect(page.locator("#pAll")).toBeEnabled();
  await expect(page.locator("#pAll")).not.toHaveAttribute("required");
  await page.locator("#pAll").fill("Clinician-recorded allergy");
  await expect(page.locator("#paper")).toContainText("Clinician-recorded allergy");
  await expect(page.locator("#paper")).not.toContainText("clinician review required");
  await page.locator("#pAllStatus").selectOption("unknown");
  await expect(page.locator("#pAll")).toBeDisabled();
  await expect(page.locator("#paper")).not.toContainText("Allergies");

  await page.locator("#dx").fill("Acute pulpitis");
  await page.getByRole("button", { name: "मराठी" }).click();
  await expect(page.locator("#langMr")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#paper")).toHaveAttribute("lang", "mr");
  await expect(page.locator("#paper")).toContainText("रुग्ण");
  await expect(page.locator("#paper")).toContainText("पुरुष");
  await expect(page.locator("#paper")).not.toContainText("ॲलर्जी");
  await expect(page.locator("#paper")).toContainText("निदान");
  await expect(page.locator("#advChips button").first()).toContainText("२ तास गरम अन्न किंवा पेय घेणे टाळा.");
  await page.locator("#advChips button").first().click();
  await expect(page.locator("#advice")).toHaveValue("२ तास गरम अन्न किंवा पेय घेणे टाळा.");
  await expect(page.locator("#rxLanguage")).toHaveValue("mr");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.locator("#paper")).toHaveAttribute("lang", "en");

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

  const textMessage = await page.evaluate(() => (window as unknown as ClinicalWindow).buildMessage({
    date: '29 Dec 2026',
    language: 'mr',
    patient: { name: 'Sample Patient', allergies: 'No known allergies' },
    dx: 'Test diagnosis',
    meds: [{ n: 'Sample medicine', strength: '10 mg', dose: '1 tablet', route: 'Oral', frequency: 'Once daily', duration: '3 days', quantity: '3' }],
    advice: 'Avoid hot food/drink for 2 hours\nCustom clinician note',
    follow: '',
  }));
  expect(textMessage).toContain("ॲलर्जी:");
  expect(textMessage).toContain("माहितीनुसार कोणतीही ॲलर्जी नाही");
  expect(textMessage).toContain("औषधपत्र");
  expect(textMessage).toContain("रुग्ण:");
  expect(textMessage).toContain("सक्रिय घटकाचे प्रमाण: 10 mg");
  expect(textMessage).toContain("औषध देण्याचा मार्ग: तोंडावाटे");
  expect(textMessage).toContain("Once daily");
  expect(textMessage).toContain("२ तास गरम अन्न किंवा पेय घेणे टाळा.");
  expect(textMessage).toContain("Custom clinician note");
  expect(textMessage).not.toContain("Avoid hot food/drink for 2 hours");
  const unspecifiedAllergyMessage = await page.evaluate(() => (window as unknown as ClinicalWindow).buildMessage({
    date: '29 Dec 2026',
    language: 'mr',
    patient: { name: 'Sample Patient', allergies: '' },
    dx: '',
    meds: [],
    advice: '',
    follow: '',
  }));
  expect(unspecifiedAllergyMessage).not.toContain("ॲलर्जी");

  const pdfResult = await page.evaluate(async () => {
    const app = window as unknown as ClinicalWindow;
    const blob = await app.makePDF({
      date: "29 Dec 2026",
      language: "mr",
      patient: { name: "Sample Patient", age: "32", gender: "Other", allergies: "No known allergies" },
      dx: "Test diagnosis",
      meds: [{ n: "Sample medicine", strength: "10 mg", dose: "1 tablet", route: "Oral", frequency: "Once daily", duration: "3 days", quantity: "3" }],
      advice: "गरम पेय टाळा",
      follow: "",
    });
    return { type: blob.type, size: blob.size };
  });
  expect(pdfResult.type).toBe("application/pdf");
  expect(pdfResult.size).toBeGreaterThan(1000);

  const pdfText = await page.evaluate(() => {
    const app = window as unknown as ClinicalWindow;
    const renderText = (allergies: string) => {
      const text: string[] = [];
      const context = {
        measureText: (value: string) => ({ width: value.length * 12 }),
        fillText: (value: string) => { text.push(value); },
        fillRect: () => undefined,
      } as unknown as CanvasRenderingContext2D;
      app.drawRx(context, 1240, 6000, {
        date: "29 Dec 2026",
        language: "mr",
        patient: { name: "Sample Patient", age: "32", gender: "Other", allergies },
        dx: "Test diagnosis",
        meds: [{ n: "Sample medicine", strength: "10 mg", dose: "1 tablet", route: "Oral", frequency: "Once daily", duration: "3 days", quantity: "3" }],
        advice: "Avoid hot food/drink for 2 hours",
        follow: "",
      }, true);
      return text.join(" ");
    };
    return { unspecified: renderText(""), explicitNone: renderText("No known allergies") };
  });
  expect(pdfText.unspecified).not.toContain("ॲलर्जी");
  expect(pdfText.explicitNone).toContain("ॲलर्जी: माहितीनुसार कोणतीही ॲलर्जी नाही");
  expect(pdfText.unspecified).toContain("सक्रिय घटकाचे प्रमाण");
  expect(pdfText.unspecified).toContain("इतर");
  expect(pdfText.unspecified).toContain("२ तास गरम अन्न किंवा पेय घेणे टाळा.");
  await expect(page.locator("#paper")).toContainText("Strength: Verified strength");
  await expect(page.locator("#paper")).toContainText("Dosage: Clinician-entered dosage");
  await expect(page.locator("#paper")).toContainText("Route: Oral");
  await page.getByRole("button", { name: "मराठी" }).click();
  await expect(page.locator("#paper")).toContainText("औषधे");
  await expect(page.locator("#paper")).toContainText("सक्रिय घटकाचे प्रमाण: Verified strength");
  await expect(page.locator("#paper")).toContainText("मात्रा: Clinician-entered dosage");
  await expect(page.locator("#paper")).toContainText("औषध देण्याचा मार्ग: तोंडावाटे");
  await expect(page.locator("#paper")).toContainText("Clinician-entered medicine");
  await page.getByRole("button", { name: "English" }).click();

  await page.locator("#pName").fill("Sample Patient");
  await page.locator('nav button[data-t="settings"]').click();
  await page.locator("#sReg").fill("DENT-12345");
  await page.locator("#sPhone").fill("9000000000");
  await page.locator("#sSave").click();
  await page.locator('nav button[data-t="new"]').click();
  const allergyGateCheck = await page.evaluate(() => {
    const app = window as unknown as ClinicalWindow;
    const originalConfirm = window.confirm;
    let confirmCalls = 0;
    window.confirm = () => { confirmCalls += 1; return false; };
    try {
      return { valid: Boolean(app.validate(false)), confirmCalls };
    } finally {
      window.confirm = originalConfirm;
    }
  });
  expect(allergyGateCheck.valid).toBe(true);
  expect(allergyGateCheck.confirmCalls).toBe(0);

  await page.getByRole("button", { name: "+ Add custom medicine" }).click();
  await page.locator("#med-1-n").fill("Clinician-entered medicine");
  await page.locator("#med-1-strength").fill("Verified strength");
  await expect(page.locator("#warns")).toContainText("Possible duplicate medicine at entry 2");
});


test("language controls remain visible; diagnosis search and manual medicine entry work", async ({ page }) => {
  await page.route("**/config.js", route => route.fulfill({ status: 200, contentType: "application/javascript", body: 'window.SUPABASE_CONFIG = { url: "", anon: "", allowSignup: false };' }));
  await page.goto("/prescription-runtime.html");
  await expect(page.locator("#langEn")).toBeVisible();
  await expect(page.locator("#langMr")).toBeVisible();
  await page.locator("#langMr").click();
  await expect(page.locator("#rxLanguage")).toHaveValue("mr");
  await expect(page.locator("#langMr")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#paper")).toHaveAttribute("lang", "mr");
  await page.locator("#langEn").click();
  await expect(page.locator("#langEn")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#dxSearch").fill("reversible pulpitis");
  await page.locator('#dxChips [data-dx-id="reversible-pulpitis"]').click();
  await expect(page.locator("#paper")).toContainText("Diagnosis: Reversible pulpitis");
  await expect(page.locator("#medCatalogSearch")).toHaveCount(0);
  await expect(page.locator("#pBpSystolic, #pBpDiastolic, #pGlucose, #pHbA1c")).toHaveCount(0);
  await page.getByRole("button", { name: "+ Add medicine" }).click();
  await page.locator("#med-0-n").fill("Clinician-selected medicine");
  await expect(page.locator("#med-0-n")).toHaveValue("Clinician-selected medicine");
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.locator("#langEn")).toBeVisible();
  await expect(page.locator("#langMr")).toBeVisible();
});

test("patient history stores allergy, diabetes and hypertension selections only", async ({ page }) => {
  await page.route("**/config.js", route => route.fulfill({ status: 200, contentType: "application/javascript", body: 'window.SUPABASE_CONFIG = { url: "", anon: "", allowSignup: false };' }));
  await page.goto("/prescription-runtime.html");
  await page.locator("#pName").fill("Clinical Record Patient");
  await page.locator("#pPhone").fill("9876543210");
  await page.locator("#pAllStatus").selectOption("known");
  await page.locator("#pAll").fill("Penicillin");
  await page.locator("#pDiabetes").selectOption("yes");
  await page.locator("#pHypertension").selectOption("no");
  const snapshot = await page.evaluate(() => JSON.parse((window as unknown as { eval: (source: string) => string }).eval("JSON.stringify(curRx().patient)")));
  expect(snapshot.allergies).toBe("Penicillin");
  expect(snapshot.diabetesStatus).toBe("yes");
  expect(snapshot.hypertensionStatus).toBe("no");
  expect(snapshot).not.toHaveProperty("bpSystolic");
  expect(snapshot).not.toHaveProperty("glucoseValue");
  await page.evaluate(() => (window as unknown as { eval: (source: string) => void }).eval("persist(curRx())"));
  await page.locator('nav button[data-t="patients"]').click();
  await expect(page.locator("#pList")).toContainText("Allergy: Penicillin");
  await expect(page.locator("#pList")).toContainText("Diabetes");
  await expect(page.locator("#pList")).toContainText("No known hypertension");
});


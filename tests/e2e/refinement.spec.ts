import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { parseCsv, serializeCsv } from "../../src/features/equipment/utils/csv";
import { dueTime } from "../../src/features/equipment/utils/dates";

// Regression tests for the defects fixed in the refinement pass. Synthetic data only.
type Win = Window & Record<string, never>;

async function openDesk(page: Page, saved?: string) {
  await page.route("**/config.js", (route) => route.fulfill({ contentType: "application/javascript", body: "window.SUPABASE_CONFIG = { url: '', anon: '' };" }));
  await page.addInitScript((raw) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("dentrx.v1", raw ?? JSON.stringify({
      settings: { reg: "TEST-1", phone: "9000000000" },
      patients: [{ uid: "p1", name: "Test Patient", phone: "9000000001", age: "30", gender: "Female", allergies: "penicillin" }],
      rx: [],
    }));
  }, saved ?? null);
  await page.goto("/prescription-runtime.html");
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("dentrx.v1")!));

test("a recorded allergy is restored, not erased, when a patient is typed by hand", async ({ page }) => {
  await openDesk(page);
  await page.locator("#pName").fill("Test Patient");
  await page.locator("#pPhone").fill("9000000001");
  await page.locator("#pPhone").blur();
  await expect(page.locator("#pAll")).toHaveValue("penicillin");
});

test("an allergy conflict must be confirmed before saving or printing, and cancelling stores nothing", async ({ page }) => {
  await openDesk(page);
  await page.locator("#pName").fill("Other Person");
  await page.locator("#pAll").fill("allergic to amoxicillin");
  await page.locator("#addMed").click();
  await page.locator('#meds [data-k="n"]').fill("Amoxicillin 500 mg");
  const prompts: string[] = [];
  page.on("dialog", (dialog) => { prompts.push(dialog.message()); void dialog.dismiss(); });
  await page.locator("#saveOnly").click();
  await page.locator("#print").click();
  await expect.poll(() => prompts.length).toBe(2);
  expect(prompts[0]).toContain("Allergy warning");
  expect((await stored(page)).rx).toHaveLength(0);
});

test("removing two medicines in quick succession removes the two that were clicked", async ({ page }) => {
  await openDesk(page);
  for (const name of ["Alpha", "Bravo", "Charlie"]) {
    await page.locator("#addMed").click();
    await page.locator('#meds [data-k="n"]').last().fill(name);
  }
  await page.evaluate(() => {
    const buttons = document.querySelectorAll<HTMLButtonElement>("#meds [data-del]");
    buttons[0].click(); buttons[1].click();   // Alpha, then Bravo before the first removal finishes
  });
  await expect(page.locator('#meds [data-k="n"]')).toHaveCount(1);
  await expect(page.locator('#meds [data-k="n"]')).toHaveValue("Charlie");
});

test("unreadable saved data is kept aside instead of being overwritten", async ({ page }) => {
  await openDesk(page, "{not json");
  const copies = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("dentrx.v1.corrupt-")).map((k) => localStorage.getItem(k)));
  expect(copies).toEqual(["{not json"]);
});

test("cloud sync keeps attendance settings and satisfies the patient foreign key", async ({ page }) => {
  await openDesk(page);
  const calls = await page.evaluate(async () => {
    const log: { table: string; rows: unknown; options?: unknown }[] = [];
    const app = window as unknown as Win;
    (app as unknown as { __log: typeof log }).__log = log;
    // top-level script bindings are reachable through eval only
    return (0, eval)(`(async () => {
      const log = window.__log;
      CLOUD.sb = { from: table => ({
        upsert: async (rows, options) => { log.push({ table, rows, options }); return { error: null } },
        update: () => ({ in: async () => ({ error: null }) }),
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { settings: { attendance: { start_time: '09:00' } } }, error: null }) }) })
      }) };
      CLOUD.clinic = 'c1';
      db = { settings: { ...DEFAULTS, attendance: { start_time: '10:30' }, _dirty: 1 }, patients: [],
        rx: [{ uid: 'r1', id: Date.now(), patientUid: 'gone', patient: { name: 'Deleted' }, meds: [{ n: 'x' }], _dirty: 1 }],
        _del: [{ t: 'patients', id: 'gone' }] };
      await syncNow();
      return log;
    })()`) as Promise<typeof log>;
  });
  expect(calls[0]).toMatchObject({ table: "patients", rows: [{ id: "gone", name: "Deleted" }], options: { ignoreDuplicates: true } });
  expect(calls[1].table).toBe("prescriptions");
  expect((calls[2].rows as { settings: { attendance: unknown } }).settings.attendance).toEqual({ start_time: "09:00" });
});

test("equipment CSV neutralises formulas, round-trips them and keeps numbers numeric", () => {
  const csv = serializeCsv([{ asset_code: "A-1", name: "=HYPERLINK(1)", purchase_cost: -5 }]);
  expect(csv).toContain(`"'=HYPERLINK(1)"`);
  expect(csv).toContain(`"-5"`);
  expect(parseCsv(csv)[0].name).toBe("=HYPERLINK(1)");
});

test("a date-only expiry lasts to the end of that day", () => {
  expect(dueTime("2027-01-01")).toBeGreaterThan(new Date("2027-01-01T23:00:00").getTime());
});

test("public homepage text meets contrast requirements once motion has settled", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForTimeout(1500);
  const results = await new AxeBuilder({ page }).withRules(["color-contrast"]).exclude(".approach-card-index").analyze();
  expect(results.violations.flatMap((v) => v.nodes.map((n) => n.target.join(" ")))).toEqual([]);
});

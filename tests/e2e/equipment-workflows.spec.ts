import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const clinicId = "b8a2c7d0-2d1c-4ea0-bf5a-a93a8e12f010";

async function installMockClinicBackend(page: Page) {
  await page.route("**/equipment.html**", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/ integrity="sha384-[^"]+"/, "");
    await route.fulfill({ response, body });
  });
  const mockScript = `
    (() => {
      const clinicId = "${clinicId}";
      const currentUser = "owner-test-user";
      const tables = {
        clinic_members: [
          { clinic_id: clinicId, user_id: currentUser, role: "owner" },
          { clinic_id: clinicId, user_id: "technician-test-user", role: "technician" },
          { clinic_id: clinicId, user_id: "staff-test-user", role: "staff" }
        ],
        equipment_assets: [],
        equipment_categories: [{ id: "category-1", clinic_id: clinicId, name: "Sterilization" }],
        equipment_locations: [{ id: "location-1", clinic_id: clinicId, name: "Surgery Room 1" }],
        equipment_maintenance_plans: [],
        equipment_work_orders: [],
        equipment_breakdown_incidents: [],
        equipment_calibration_records: [],
        equipment_warranties: [],
        equipment_expenses: [],
        equipment_service_providers: [],
        equipment_work_order_checklist_items: [],
        equipment_notifications: [],
        equipment_warranty_claims: [],
        equipment_service_contracts: [],
        equipment_activity_log: [],
        equipment_documents: [],
        equipment_usage_readings: [],
        equipment_maintenance_checklist_templates: [],
        equipment_maintenance_checklist_template_items: [],
        equipment_status_history: [],
        equipment_return_to_service_approvals: []
      };
      let session = null;
      let authListener = null;
      const makeId = () => crypto.randomUUID();
      class Query {
        constructor(table) {
          this.table = table;
          this.filters = [];
          this.operation = "select";
          this.values = null;
          this.sort = null;
          this.maxRows = 1000;
          this.returnRows = false;
        }
        select() { this.returnRows = true; return this; }
        eq(key, value) { this.filters.push((row) => row[key] === value); return this; }
        is(key, value) { this.filters.push((row) => row[key] === value); return this; }
        order(key, options = {}) { this.sort = { key, ascending: options.ascending !== false }; return this; }
        limit(count) { this.maxRows = count; return this; }
        insert(values) { this.operation = "insert"; this.values = values; return this; }
        update(values) { this.operation = "update"; this.values = values; return this; }
        single() { return this.execute(true); }
        then(resolve, reject) { return this.execute(false).then(resolve, reject); }
        async execute(single) {
          const rows = tables[this.table] || (tables[this.table] = []);
          let result = [];
          if (this.operation === "insert") {
            const values = Array.isArray(this.values) ? this.values : [this.values];
            result = values.map((value) => ({
              id: makeId(), created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
              deleted_at: null, ...value
            }));
            rows.push(...result);
          } else if (this.operation === "update") {
            result = rows.filter((row) => this.filters.every((filter) => filter(row)));
            result.forEach((row) => Object.assign(row, this.values, { updated_at: new Date().toISOString() }));
          } else {
            result = rows.filter((row) => this.filters.every((filter) => filter(row)));
          }
          if (this.sort) {
            const { key, ascending } = this.sort;
            result = result.slice().sort((a, b) => String(a[key] ?? "").localeCompare(String(b[key] ?? "")) * (ascending ? 1 : -1));
          }
          result = result.slice(0, this.maxRows);
          return { data: single ? (result[0] ?? null) : result, error: null };
        }
      }
      const client = {
        auth: {
          getSession: async () => ({ data: { session }, error: null }),
          onAuthStateChange: (callback) => {
            authListener = callback;
            return { data: { subscription: { unsubscribe: () => { authListener = null; } } } };
          },
          signInWithPassword: async ({ email }) => {
            session = { user: { id: currentUser, email } };
            authListener?.("SIGNED_IN", session);
            return { error: null };
          },
          signOut: async () => {
            session = null;
            authListener?.("SIGNED_OUT", null);
            return { error: null };
          }
        },
        from: (table) => new Query(table),
        rpc: async (name, args = {}) => {
          if (name === "report_equipment_breakdown") {
            const asset = tables.equipment_assets.find((row) => row.id === args.p_equipment_id);
            if (args.p_usability === "OUT_OF_SERVICE" && asset) asset.status = "OUT_OF_SERVICE";
            const incident = {
              id: makeId(), clinic_id: clinicId, equipment_id: args.p_equipment_id,
              ticket_code: "BD-TEST-001", category: args.p_category, description: args.p_description,
              severity: args.p_severity, usability: args.p_usability, status: "REPORTED",
              reported_by: currentUser, discovered_at: new Date().toISOString()
            };
            tables.equipment_breakdown_incidents.push(incident);
            return { data: incident.id, error: null };
          }
          if (name === "approve_equipment_return_to_service") {
            const asset = tables.equipment_assets.find((row) => row.id === args.p_equipment_id);
            if (asset) asset.status = "ACTIVE";
            return { data: null, error: null };
          }
          if (name === "generate_equipment_due_work_orders" || name === "record_equipment_usage_reading" || name === "refresh_equipment_notifications") {
            return { data: 0, error: null };
          }
          return { data: null, error: { message: "Unexpected RPC: " + name } };
        },
        storage: {
          from: () => ({
            upload: async (path) => ({ data: { path }, error: null }),
            createSignedUrl: async (path) => ({ data: { signedUrl: "https://storage.test/" + encodeURIComponent(path) }, error: null }),
            remove: async () => ({ data: [], error: null })
          })
        }
      };
      window.supabase = { createClient: () => client };
      window.__equipmentTestTables = tables;
    })();
  `;
  await page.route("**/config.js", (route) => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: "window.SUPABASE_CONFIG = { url: 'https://clinic.test.supabase.co', anon: 'test-publishable-key', allowSignup: false };"
  }));
  await page.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js", (route) => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: mockScript
  }));
}

async function signInAsOwner(page: Page) {
  await page.goto("/equipment.html");
  await page.getByLabel("Email address").fill("owner@silveroak.test");
  await page.getByLabel("Password").fill("test-only-password");
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page.getByRole("heading", { name: "Equipment & assets" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Equipment command center" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Equipment workspace" })).toBeVisible();
  await expect(page.locator(".equipment-ops-kpis > *")).toHaveCount(4);
  await expect(page.locator(".equipment-ops-kpis")).toContainText("Needs attention");
  await expect(page.locator(".equipment-ops-kpis")).toContainText("Upcoming maintenance");
  await expect(page.locator(".equipment-ops-kpis")).toContainText("Open breakdowns");
  await expect(page.locator(".equipment-ops-kpis")).toContainText("In service");
  await expect(page.locator(".equipment-ops-grid .equipment-availability")).toHaveCount(0);
  const visualFeature = page.locator(".equipment-visual-feature");
  await expect(visualFeature).toBeVisible();
  await expect(visualFeature).toContainText("CLINICAL EQUIPMENT");
  await expect(visualFeature.locator(".equipment-visual-shortcut svg")).toHaveCount(4);
  await expect(visualFeature.getByRole("button", { name: "Dental chairs" })).toBeVisible();
  await expect(visualFeature.getByRole("button", { name: "Imaging" })).toBeVisible();
  await expect(visualFeature.getByRole("button", { name: "Air systems" })).toBeVisible();
  await expect(visualFeature.getByRole("button", { name: "Maintenance" })).toBeVisible();
  await expect(page.locator(".equipment-photo-feature, .equipment-photo-feature img")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Photo by Werapinthorn Jaijan on Unsplash/ })).toHaveCount(0);
  const iconSprite = await page.request.get("/icons.svg");
  for (const icon of ["armchair", "scan", "wind", "wrench", "calendar-check"]) {
    expect(await iconSprite.text()).toContain(`id="${icon}"`);
  }
  await expect(page.locator(".equipment-ops-nav svg")).toHaveCount(5);
  const motionDuration = await page.locator(".equipment-ops-card").first().evaluate((element) => getComputedStyle(element).transitionDuration);
  expect(motionDuration).toContain("0.18s");
}

test("equipment owner dashboard passes WCAG 2.2 AA axe checks", async ({ page }) => {
  await installMockClinicBackend(page);
  await signInAsOwner(page);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  console.warn("equipment owner dashboard axe violations: " + JSON.stringify(results.violations));
  expect(results.violations, "Equipment owner dashboard must have no WCAG 2.2 AA axe violations").toEqual([]);
});

test("equipment maintenance, breakdown, assurance and reports sections pass WCAG 2.2 AA", async ({ page }) => {
  await installMockClinicBackend(page);
  await signInAsOwner(page);
  const navigation = page.getByRole("navigation", { name: "Equipment operations sections" });
  for (const section of ["Maintenance", "Breakdowns", "Warranty & calibration", "Costs & reports"]) {
    await navigation.getByRole("button", { name: section, exact: true }).click();
    await expect(page.locator(".equipment-ops-section")).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    console.warn("equipment " + section + " axe violations: " + JSON.stringify(results.violations));
    expect(results.violations, "Equipment " + section + " must have no WCAG 2.2 AA axe violations").toEqual([]);
  }
});

test("clinic owner can register an asset, assign a work order, complete its checklist and report a breakdown", async ({ page }) => {
  test.setTimeout(60_000);
  await installMockClinicBackend(page);
  await signInAsOwner(page);
  await expect(page.locator(".equipment-operations-skeleton")).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: "test-results/equipment-overview-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/equipment-overview-mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });

  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const layout = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));
    expect(Math.max(layout.document, layout.body), "equipment overview overflow: " + JSON.stringify(layout))
      .toBeLessThanOrEqual(layout.viewport);
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.getByRole("button", { name: /Register equipment/ }).first().click();
  await page.getByLabel("Asset ID *").fill("SO-AUT-001");
  await page.getByLabel("Equipment name *").fill("Class B Autoclave");
  await page.getByLabel("Asset category").selectOption("category-1");
  await page.getByLabel("Asset location").selectOption("location-1");
  await page.getByLabel("Manufacturer").fill("Dental Systems");
  await page.getByLabel("Model").fill("DS-100");
  const assetDrawer = page.locator(".equipment-form-drawer");
  const drawerMetrics = await assetDrawer.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    overflowY: getComputedStyle(element).overflowY,
  }));
  expect(drawerMetrics.clientHeight).toBeGreaterThan(0);
  expect(drawerMetrics.scrollHeight).toBeGreaterThan(drawerMetrics.clientHeight);
  expect(["auto", "scroll"]).toContain(drawerMetrics.overflowY);
  const registerButton = page.getByRole("button", { name: "Register equipment" }).last();
  await registerButton.scrollIntoViewIfNeeded();
  await registerButton.click();
  await expect(page.getByRole("heading", { name: "Class B Autoclave", level: 2 })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Equipment 360 sections" })).toBeVisible();
  await expect(page.getByRole("img", { name: "QR code for Class B Autoclave" })).toBeVisible();
  await page.evaluate(() => {
    document.getAnimations()
      .filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
      .forEach((animation) => animation.finish());
  });
  const profileAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  console.warn("equipment 360 axe violations: " + JSON.stringify(profileAxe.violations));
  expect(profileAxe.violations, "Equipment 360 must have no WCAG 2.2 AA axe violations").toEqual([]);
  await page.getByRole("button", { name: "Close equipment details" }).click();

  await page.getByRole("navigation", { name: "Equipment workspace" }).getByRole("button", { name: "Overview", exact: true }).click();
  await page.locator(".equipment-visual-feature").getByRole("button", { name: "Maintenance", exact: true }).click();
  const workOrderForm = page.locator("form.equipment-ops-form").filter({
    has: page.getByRole("heading", { name: "Create one-time work order" }),
  });
  await workOrderForm.locator("select").first().selectOption({ label: "SO-AUT-001 · Class B Autoclave" });
  await workOrderForm.getByLabel("Work description").fill("Quarterly preventive service");
  await workOrderForm.getByLabel("Scheduled at").fill("2026-12-31T10:00");
  await workOrderForm.getByLabel("Assign technician / staff").selectOption("technician-test-user");
  await workOrderForm.getByLabel("Required checklist items").fill("Verify safety cut-off\nInspect door seal");
  await page.getByRole("button", { name: "Create work order" }).click();
  await expect(
    page.locator(".equipment-work-row").filter({ hasText: "Quarterly preventive service" }).getByText("Quarterly preventive service"),
  ).toBeVisible();

  await page.getByRole("button", { name: "Checklist" }).click();
  await page.getByLabel("Checklist result: Verify safety cut-off").selectOption("PASS");
  await page.getByLabel("Checklist result: Inspect door seal").selectOption("PASS");
  await page.getByRole("button", { name: "Start work" }).click();
  await page.getByRole("button", { name: "Complete work" }).click();
  await expect(page.getByText("COMPLETED")).toBeVisible();

  await page.getByRole("button", { name: "Breakdowns", exact: true }).click();
  const breakdownForm = page.locator("form.equipment-ops-form").filter({
    has: page.getByRole("heading", { name: "Report a breakdown" }),
  });
  await breakdownForm.locator("select").first().selectOption({ label: "SO-AUT-001 · Class B Autoclave" });
  await breakdownForm.getByLabel("What happened? *").fill("Cycle failed and the chamber did not reach the configured operating pressure.");
  await breakdownForm.getByLabel("Usability").selectOption("OUT_OF_SERVICE");
  await breakdownForm.getByRole("button", { name: "Submit breakdown report" }).click();
  await expect(page.getByText("BD-TEST-001")).toBeVisible();
  await expect(page.getByText("Breakdown report submitted. The equipment status was updated when reported out of service.")).toBeVisible();
  await page.getByRole("button", { name: "Equipment registry", exact: false }).click();
  await expect(page.getByRole("row", { name: /SO-AUT-001/ }).getByText("Out of service", { exact: true })).toBeVisible();
  const registryAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  console.warn("equipment registry axe violations: " + JSON.stringify(registryAxe.violations));
  expect(registryAxe.violations, "Equipment registry must have no WCAG 2.2 AA axe violations").toEqual([]);
  await page.screenshot({ path: "test-results/equipment-registry-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/equipment-registry-mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });

  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 820 });
    const layout = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
      rowDisplay: getComputedStyle(document.querySelector(".equipment-table tbody tr")!).display,
    }));
    expect(Math.max(layout.document, layout.body), "equipment registry overflow: " + JSON.stringify(layout))
      .toBeLessThanOrEqual(layout.viewport);
    if (width <= 760) expect(layout.rowDisplay).toBe("grid");
  }
});

test("long equipment registration drawer remains scrollable on narrow and desktop viewports", async ({ page }) => {
  await installMockClinicBackend(page);
  await signInAsOwner(page);
  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 820 });
    await page.getByRole("button", { name: /Register equipment/ }).first().click();
    const drawer = page.locator(".equipment-form-drawer");
    const metrics = await drawer.evaluate((element) => ({
      clientHeight: element.clientHeight,
      scrollHeight: element.scrollHeight,
      overflowY: getComputedStyle(element).overflowY,
    }));
    expect(metrics.clientHeight).toBeGreaterThan(0);
    expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);
    expect(["auto", "scroll"]).toContain(metrics.overflowY);
    const submit = drawer.getByRole("button", { name: "Register equipment" });
    await submit.scrollIntoViewIfNeeded();
    const bounds = await submit.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.y).toBeGreaterThanOrEqual(0);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(820);
    await page.getByRole("button", { name: "Close equipment form" }).click();
  }
});

test("equipment profile opens from a QR asset link only after clinic authentication", async ({ page }) => {
  await installMockClinicBackend(page);
  await signInAsOwner(page);

  await page.evaluate((testClinicId) => {
    const tables = (window as unknown as Window & { __equipmentTestTables: Record<string, Record<string, unknown>[]> }).__equipmentTestTables;
    tables.equipment_assets.push({
      id: "2b532d03-7ef5-4ae3-8d3e-0b4fd8ac3f70", clinic_id: testClinicId,
      asset_code: "SO-CHAIR-001", name: "Dental Chair", category_id: null, location_id: null,
      manufacturer: "Clinic Equipment Co.", model: "C-1", serial_number: "", deleted_at: null,
      purchase_date: null, purchase_cost: null, commissioned_on: null, status: "ACTIVE",
      notes: "", created_at: new Date().toISOString(), updated_at: new Date().toISOString()
    });
    window.history.pushState({}, "", "/equipment.html?asset=2b532d03-7ef5-4ae3-8d3e-0b4fd8ac3f70");
  }, clinicId);
  await page.getByRole("button", { name: "Equipment registry", exact: false }).click();
  await page.locator(".equipment-panel-heading button").click();
  await expect(page.getByRole("heading", { name: "Dental Chair", level: 2 })).toBeVisible();
});

 


test("equipment search normalizes terms, understands dental synonyms and tolerates one-character typos", async ({ page }) => {
  await installMockClinicBackend(page);
  await signInAsOwner(page);

  await page.evaluate((testClinicId) => {
    const tables = (window as unknown as Window & { __equipmentTestTables: Record<string, Record<string, unknown>[]> }).__equipmentTestTables;
    tables.equipment_categories.push(
      { id: "category-search-chair", clinic_id: testClinicId, name: "Dental Chairs" },
      { id: "category-search-imaging", clinic_id: testClinicId, name: "Digital X-ray & Imaging" },
      { id: "category-search-air", clinic_id: testClinicId, name: "Air Compressor Systems" },
      { id: "category-search-sterilization", clinic_id: testClinicId, name: "Sterilization & Autoclaves" }
    );
    const now = new Date().toISOString();
    tables.equipment_assets.push(
      { id: "asset-search-chair", clinic_id: testClinicId, asset_code: "SO-CHAIR-001", name: "Treatment Unit 1", category_id: "category-search-chair", location_id: "location-1", manufacturer: "Clinic Equipment Co.", model: "C-1", serial_number: "CHAIR-001", condition: "GOOD", status: "ACTIVE", notes: "", deleted_at: null, created_at: now, updated_at: now },
      { id: "asset-search-imaging", clinic_id: testClinicId, asset_code: "SO-XRAY-001", name: "Panoramic Scanner", category_id: "category-search-imaging", location_id: "location-1", manufacturer: "Imaging Co.", model: "P-1", serial_number: "XRAY-001", condition: "GOOD", status: "ACTIVE", notes: "", deleted_at: null, created_at: now, updated_at: now },
      { id: "asset-search-air", clinic_id: testClinicId, asset_code: "SO-AIR-001", name: "Central Utility Unit", category_id: "category-search-air", location_id: "location-1", manufacturer: "Air Systems Co.", model: "A-1", serial_number: "AIR-001", condition: "GOOD", status: "ACTIVE", notes: "", deleted_at: null, created_at: now, updated_at: now },
      { id: "asset-search-autoclave", clinic_id: testClinicId, asset_code: "SO-AUTO-001", name: "Class B Steam Sterilizer", category_id: "category-search-sterilization", location_id: "location-1", manufacturer: "Sterile Co.", model: "S-1", serial_number: "AUTO-001", condition: "GOOD", status: "ACTIVE", notes: "", deleted_at: null, created_at: now, updated_at: now }
    );
  }, clinicId);

  await page.getByRole("navigation", { name: "Equipment workspace" }).getByRole("button", { name: "Equipment registry", exact: false }).click();
  await page.locator(".equipment-panel-heading button").locator("svg").click();
  await expect(page.getByRole("row", { name: /SO-CHAIR-001/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /SO-XRAY-001/ })).toBeVisible();
  await expect(page.getByText(/Understands terms like xray/)).toBeVisible();

  const search = page.getByRole("searchbox", { name: "Search equipment" });
  const expectOnlyAsset = async (term: string, assetCode: string, excludedCodes: string[]) => {
    await search.fill(term);
    await expect(page.getByRole("row", { name: new RegExp(assetCode) })).toBeVisible();
    for (const excludedCode of excludedCodes) {
      await expect(page.getByRole("row", { name: new RegExp(excludedCode) })).toHaveCount(0);
    }
  };

  const otherCodes = ["SO-CHAIR-001", "SO-XRAY-001", "SO-AIR-001", "SO-AUTO-001"];
  await expectOnlyAsset("xray", "SO-XRAY-001", otherCodes.filter((code) => code !== "SO-XRAY-001"));
  await expectOnlyAsset("X-Ray", "SO-XRAY-001", otherCodes.filter((code) => code !== "SO-XRAY-001"));
  await expectOnlyAsset("radiography", "SO-XRAY-001", otherCodes.filter((code) => code !== "SO-XRAY-001"));
  await expectOnlyAsset("OPG", "SO-XRAY-001", otherCodes.filter((code) => code !== "SO-XRAY-001"));
  await expectOnlyAsset("radiogaphy", "SO-XRAY-001", otherCodes.filter((code) => code !== "SO-XRAY-001"));
  await expectOnlyAsset("xray radiography", "SO-XRAY-001", otherCodes.filter((code) => code !== "SO-XRAY-001"));
  await expectOnlyAsset("chiar", "SO-CHAIR-001", otherCodes.filter((code) => code !== "SO-CHAIR-001"));
  await expectOnlyAsset("chair dental unit", "SO-CHAIR-001", otherCodes.filter((code) => code !== "SO-CHAIR-001"));
  await expectOnlyAsset("dental unit", "SO-CHAIR-001", otherCodes.filter((code) => code !== "SO-CHAIR-001"));
  await expectOnlyAsset("compressor", "SO-AIR-001", otherCodes.filter((code) => code !== "SO-AIR-001"));
  await expectOnlyAsset("compressr", "SO-AIR-001", otherCodes.filter((code) => code !== "SO-AIR-001"));
  await expectOnlyAsset("autoclave", "SO-AUTO-001", otherCodes.filter((code) => code !== "SO-AUTO-001"));
  await search.fill("chain");
  await expect(page.getByRole("heading", { name: "No matching equipment" })).toBeVisible();
  await expectOnlyAsset("xray panoramic", "SO-XRAY-001", otherCodes.filter((code) => code !== "SO-XRAY-001"));

  await search.fill("xray chair");
  await expect(page.getByRole("heading", { name: "No matching equipment" })).toBeVisible();
  await expect(page.getByRole("row", { name: /SO-CHAIR-001|SO-XRAY-001|SO-AIR-001|SO-AUTO-001/ })).toHaveCount(0);

  await page.getByRole("button", { name: "Clear equipment search" }).click();
  await expect(search).toHaveValue("");
  await expect(page.getByRole("row", { name: /SO-CHAIR-001/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /SO-XRAY-001/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /SO-AIR-001/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /SO-AUTO-001/ })).toBeVisible();
});

test("overview equipment shortcuts open their matching registry results and maintenance", async ({ page }) => {
  await installMockClinicBackend(page);
  await signInAsOwner(page);

  await page.evaluate((testClinicId) => {
    const tables = (window as unknown as Window & { __equipmentTestTables: Record<string, Record<string, unknown>[]> }).__equipmentTestTables;
    tables.equipment_categories.push(
      { id: "category-chair", clinic_id: testClinicId, name: "Dental Chairs" },
      { id: "category-imaging", clinic_id: testClinicId, name: "Digital X-ray & Imaging" },
      { id: "category-air", clinic_id: testClinicId, name: "Air Compressor Systems" }
    );
    const now = new Date().toISOString();
    tables.equipment_assets.push(
      { id: "asset-chair", clinic_id: testClinicId, asset_code: "SO-CHAIR-001", name: "Treatment Unit 1", category_id: "category-chair", location_id: "location-1", manufacturer: "Clinic Equipment Co.", model: "C-1", serial_number: "CHAIR-001", condition: "GOOD", status: "ACTIVE", notes: "", deleted_at: null, created_at: now, updated_at: now },
      { id: "asset-imaging", clinic_id: testClinicId, asset_code: "SO-XRAY-001", name: "Panoramic Imaging Unit", category_id: "category-imaging", location_id: "location-1", manufacturer: "Imaging Co.", model: "X-1", serial_number: "XRAY-001", condition: "GOOD", status: "ACTIVE", notes: "", deleted_at: null, created_at: now, updated_at: now },
      { id: "asset-air", clinic_id: testClinicId, asset_code: "SO-AIR-001", name: "Central Utility Unit", category_id: "category-air", location_id: "location-1", manufacturer: "Air Systems Co.", model: "A-1", serial_number: "AIR-001", condition: "GOOD", status: "ACTIVE", notes: "", deleted_at: null, created_at: now, updated_at: now }
    );
  }, clinicId);

  await page.getByRole("navigation", { name: "Equipment workspace" }).getByRole("button", { name: "Equipment registry", exact: false }).click();
  await page.locator(".equipment-panel-heading button").locator("svg").click();
  await expect(page.getByRole("row", { name: /SO-CHAIR-001/ })).toBeVisible();
  await page.getByRole("navigation", { name: "Equipment workspace" }).getByRole("button", { name: "Overview", exact: true }).click();

  await page.locator(".equipment-visual-shortcut").filter({ has: page.locator('use[href$="#armchair"]') }).locator("svg").click();
  await expect(page.getByLabel("Search equipment")).toHaveValue("chair");
  await expect(page.getByRole("row", { name: /SO-CHAIR-001/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /SO-XRAY-001/ })).toHaveCount(0);

  await page.getByRole("navigation", { name: "Equipment workspace" }).getByRole("button", { name: "Overview", exact: true }).click();
  await page.locator(".equipment-visual-shortcut").filter({ has: page.locator('use[href$="#scan"]') }).locator("svg").click();
  await expect(page.getByLabel("Search equipment")).toHaveValue("x-ray");
  await expect(page.getByRole("row", { name: /SO-XRAY-001/ })).toBeVisible();

  await page.getByRole("navigation", { name: "Equipment workspace" }).getByRole("button", { name: "Overview", exact: true }).click();
  await page.locator(".equipment-visual-shortcut").filter({ has: page.locator('use[href$="#wind"]') }).locator("svg").click();
  await expect(page.getByLabel("Search equipment")).toHaveValue("compressor");
  await expect(page.getByRole("row", { name: /SO-AIR-001/ })).toBeVisible();

  await page.getByRole("navigation", { name: "Equipment workspace" }).getByRole("button", { name: "Overview", exact: true }).click();
  await page.locator(".equipment-visual-shortcut").filter({ has: page.locator('use[href$="#wrench"]') }).locator("svg").click();
  const maintenanceTab = page.locator(".equipment-ops-nav button").filter({ hasText: "Maintenance" });
  await expect(maintenanceTab).toHaveAttribute("aria-current", "page");
});

test("equipment icon controls execute their parent actions across workspace, operations and asset profile", async ({ page }) => {
  await installMockClinicBackend(page);
  await signInAsOwner(page);

  await page.locator(".equipment-heading-actions button").filter({ has: page.locator('use[href$="#scan"]') }).locator("svg").click();
  await expect(page.getByRole("dialog", { name: "Scan equipment QR" })).toBeVisible();
  await page.getByRole("button", { name: "Close QR scanner" }).click();

  await page.locator(".equipment-main-nav button").filter({ has: page.locator('use[href$="#package"]') }).locator("svg").click();
  await expect(page.getByRole("heading", { name: "All equipment" })).toBeVisible();
  await page.locator(".equipment-add svg").click();
  await expect(page.getByRole("dialog", { name: "Register equipment" })).toBeVisible();
  await page.getByRole("button", { name: "Close equipment form" }).click();

  await page.evaluate((testClinicId) => {
    const tables = (window as unknown as Window & { __equipmentTestTables: Record<string, Record<string, unknown>[]> }).__equipmentTestTables;
    tables.equipment_assets.push({
      id: "2b532d03-7ef5-4ae3-8d3e-0b4fd8ac3f70", clinic_id: testClinicId,
      asset_code: "SO-CHAIR-001", name: "Dental Chair", category_id: "category-1", location_id: "location-1",
      manufacturer: "Clinic Equipment Co.", model: "C-1", serial_number: "", deleted_at: null,
      purchase_date: null, purchase_cost: null, commissioned_on: null, status: "ACTIVE",
      notes: "", created_at: new Date().toISOString(), updated_at: new Date().toISOString()
    });
  }, clinicId);
  await page.locator(".equipment-panel-heading button").locator("svg").click();
  await page.locator(".equipment-panel-heading button").locator("svg").click();
  await page.getByLabel("Search equipment").fill("not-present");
  await expect(page.getByRole("heading", { name: "No matching equipment" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();

  const assetButton = page.getByRole("button", { name: /Dental Chair/ });
  await expect(assetButton).toBeVisible();
  await assetButton.locator("svg").click();
  await expect(page.getByRole("dialog", { name: /Dental Chair/ })).toBeVisible();

  const profileTabs = page.locator(".equipment-profile-tabs button");
  await expect(profileTabs).toHaveCount(7);
  for (let index = 0; index < 7; index += 1) {
    const tab = profileTabs.nth(index);
    await tab.locator("svg").click();
    await expect(tab).toHaveAttribute("aria-current", "page");
  }
  await page.getByRole("button", { name: "Close equipment details" }).click();

  await page.locator(".equipment-main-nav button").filter({ has: page.locator('use[href$="#chart-column"]') }).locator("svg").click();
  const operationTabs = page.locator(".equipment-ops-nav button");
  await expect(operationTabs).toHaveCount(5);
  for (let index = 0; index < 5; index += 1) {
    const tab = operationTabs.nth(index);
    await tab.locator("svg").click();
    await expect(tab).toHaveAttribute("aria-current", "page");
  }
});

test("CSV import accepts valid calendar dates", async ({ page }) => {
  await installMockClinicBackend(page);
  await signInAsOwner(page);
  await page.getByRole("navigation", { name: "Equipment workspace" }).getByRole("button", { name: "Equipment registry", exact: false }).click();
  await page.locator('input[type="file"][accept*="csv"]').setInputFiles({
    name: "assets.csv", mimeType: "text/csv",
    buffer: Buffer.from("asset_code,name,purchase_date\nSO-CSV-1,Curing light,2026-03-15\n"),
  });
  await expect(page.getByText("1 equipment record(s) imported.", { exact: false })).toBeVisible();
});

test("asset drawer takes focus, keeps it, closes on Escape and returns it", async ({ page }) => {
  await installMockClinicBackend(page);
  await signInAsOwner(page);
  await page.getByRole("navigation", { name: "Equipment workspace" }).getByRole("button", { name: "Equipment registry", exact: false }).click();
  const opener = page.getByRole("button", { name: "Register equipment" }).first();
  await opener.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 40; i += 1) await page.keyboard.press("Tab");
  expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  page.once("dialog", (confirmation) => void confirmation.dismiss());
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  page.once("dialog", (confirmation) => void confirmation.accept());
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});

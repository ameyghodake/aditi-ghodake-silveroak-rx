import { expect, test } from "@playwright/test";
const widths=[320,360,375,390,430,620,680,768,900,1024,1280,1440,1920];
test("care journey explains the four visit stages in a clear sequence",async({page})=>{await page.goto("/#your-visit");const section=page.locator("#your-visit");await expect(section.getByRole("heading",{name:/Know what to expect/i})).toBeVisible();await expect(section.locator("ol>li")).toHaveCount(4);for(const heading of ["Tell us what matters","Understand your oral health","Review your options","Know what happens next"])await expect(section.getByRole("heading",{name:heading})).toBeVisible();await expect(section.getByRole("link",{name:/Prepare for your visit/i})).toHaveAttribute("href","#patient-guide");await expect(section.getByText(/Decisions about care should be made with your dental professional/i)).toBeVisible()});
test("patient guide presents all preparation reminders and a working clinic contact",async({page})=>{await page.goto("/#patient-guide");const section=page.locator("#patient-guide");await expect(section.getByRole("heading",{name:/A little preparation/i})).toBeVisible();await expect(section.locator(".patient-guide-list>li")).toHaveCount(4);await expect(section.locator(".patient-guide-list")).toBeVisible();for(const phrase of [/current medicines and known allergies/i,/symptoms, when they started/i,/previous dental records or reports/i,/treatment options, expected costs, and aftercare/i])await expect(section.getByText(phrase)).toBeVisible();await expect(section.getByRole("link",{name:/Call the clinic/i})).toHaveAttribute("href","tel:+917798363387");await expect(section.getByText(/urgent or rapidly worsening symptoms/i)).toBeVisible()});
test("care journey and patient guide remain responsive without horizontal overflow",async({page})=>{for(const width of widths){await page.setViewportSize({width,height:900});await page.goto("/",{waitUntil:"domcontentloaded"});for(const id of ["your-visit","patient-guide"])await expect(page.locator("#"+id)).toBeAttached();const dimensions=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,content:document.documentElement.scrollWidth}));expect(dimensions.content,"horizontal overflow at "+width+"px").toBeLessThanOrEqual(dimensions.viewport)}});
test("care journey and patient guide respect reduced-motion preferences",async({page})=>{await page.emulateMedia({reducedMotion:"reduce"});await page.goto("/");for(const selector of [".journey-guide-link",".patient-guide-panel-foot a"])await expect.poll(()=>page.locator(selector).evaluate(el=>getComputedStyle(el).transitionProperty)).toBe("none")});

test("both sections use a centered, full-width content frame on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/", { waitUntil: "networkidle" });
  for (const selector of [".journey-shell", ".patient-guide-shell"]) {
    const box = await page.locator(selector).boundingBox();
    expect(box).not.toBeNull();
    expect(Math.abs((box!.x + box!.width / 2) - 720), selector + " should be centered").toBeLessThanOrEqual(2);
    expect(box!.width).toBeGreaterThan(1100);
  }
  for (const selector of [".journey-intro h2", ".patient-guide-heading h2"]) {
    const box = await page.locator(selector).boundingBox();
    expect(box).not.toBeNull();
    expect(Math.abs((box!.x + box!.width / 2) - 720), selector + " should be centered").toBeLessThanOrEqual(3);
  }
  await expect(page.locator(".journey-list > li")).toHaveCount(4);
  await expect(page.locator(".patient-guide-list > li")).toHaveCount(4);
});

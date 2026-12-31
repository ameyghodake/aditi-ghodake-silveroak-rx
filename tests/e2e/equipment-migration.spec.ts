import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(resolve(process.cwd(), "db/migrations/004_equipment_operations.sql"), "utf8");

test("equipment operations migration has balanced PostgreSQL dollar-quoted blocks", () => {
  const delimiters = migration.match(/\$\$/g) ?? [];
  expect(delimiters.length % 2).toBe(0);
  expect(migration).not.toMatch(/(?:\bdo|\bas)\s+\$(?:\s|\n)/i);
});

test("equipment migration requires owner/admin for maintenance generation and safe return to service", () => {
  expect(migration).toContain("generate_equipment_due_work_orders");
  expect(migration).toContain("role in ('owner','admin')");
  expect(migration).toContain("Resolve or close all breakdown incidents before approval");
  expect(migration).toContain("Return to service requires an owner approval with documented verification");
});

test("equipment migration keeps uploaded files private and scopes paths to clinic membership", () => {
  expect(migration).toContain("values ('equipment-private','equipment-private',false,10485760");
  expect(migration).toContain("bucket_id='equipment-private'");
  expect(migration).toContain("(storage.foldername(name))[1]");
  expect(migration).toContain("revoke all on function public.report_equipment_breakdown");
});

test("work-order checklist updates stay attached to an order assigned to the current user or clinic admin", () => {
  const start = migration.indexOf("create policy equipment_checklist_update");
  const end = migration.indexOf("drop policy if exists equipment_status_history_select", start);
  expect(start).toBeGreaterThanOrEqual(0);
  const policy = migration.slice(start, end);
  expect(policy).toContain("using (exists (");
  expect(policy).toContain("with check (exists (");
  expect(policy).toContain("w.assigned_to=auth.uid()");
  expect(policy).toContain("m.role in ('owner','admin')");
});

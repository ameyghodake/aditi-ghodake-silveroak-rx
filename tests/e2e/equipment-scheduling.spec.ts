import { expect, test } from "@playwright/test";
import { addRecurrence, getWorkOrderStatus, isDueSoon } from "../../src/features/equipment/utils/scheduling";

test("monthly recurrence clamps month-end dates instead of overflowing", () => {
  const next = addRecurrence(new Date("2026-01-31T09:30:00+05:30"), {
    unit: "MONTH", interval: 1, timeZone: "Asia/Kolkata",
  });
  expect(next.toISOString()).toBe("2026-02-28T04:00:00.000Z");
});

test("recurrence preserves clinic-local wall time", () => {
  const next = addRecurrence(new Date("2026-04-10T04:00:00.000Z"), {
    unit: "WEEK", interval: 2, timeZone: "Asia/Kolkata",
  });
  expect(next.toISOString()).toBe("2026-04-24T04:00:00.000Z");
});

test("due windows and work order statuses are deterministic", () => {
  const now = new Date("2026-06-01T00:00:00.000Z");
  expect(isDueSoon("2026-06-08T00:00:00.000Z", now, 7)).toBe(true);
  expect(getWorkOrderStatus("2026-05-31T00:00:00.000Z", "SCHEDULED", now)).toBe("OVERDUE");
  expect(getWorkOrderStatus("2026-06-03T00:00:00.000Z", "SCHEDULED", now)).toBe("DUE_SOON");
  expect(getWorkOrderStatus("2026-05-01T00:00:00.000Z", "COMPLETED", now)).toBe("COMPLETED");
});

test("yearly recurrence clamps leap day to the last valid day", () => {
  const next = addRecurrence(new Date("2024-02-29T09:30:00+05:30"), {
    unit: "YEAR", interval: 1, timeZone: "Asia/Kolkata",
  });
  expect(next.toISOString()).toBe("2025-02-28T04:00:00.000Z");
});

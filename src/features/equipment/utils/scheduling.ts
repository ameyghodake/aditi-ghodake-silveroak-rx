export type RecurrenceUnit = "DAY" | "WEEK" | "MONTH" | "YEAR";

export interface RecurrenceRule {
  unit: RecurrenceUnit;
  interval: number;
  timeZone: string;
}

function assertValidDate(date: Date): void {
  if (Number.isNaN(date.getTime())) throw new RangeError("A valid date is required.");
}

function partsInTimeZone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

/** Adds calendar intervals in the configured timezone, preserving local wall-clock time across DST. */
export function addRecurrence(date: Date, rule: RecurrenceRule): Date {
  assertValidDate(date);
  if (!Number.isInteger(rule.interval) || rule.interval < 1 || rule.interval > 3650) {
    throw new RangeError("Recurrence interval must be an integer between 1 and 3650.");
  }
  const p = partsInTimeZone(date, rule.timeZone);
  const year = Number(p.year);
  const month = Number(p.month) - 1;
  const day = Number(p.day);
  const hour = Number(p.hour);
  const minute = Number(p.minute);
  const second = Number(p.second);

  const calendar = new Date(Date.UTC(year, month, day, hour, minute, second));
  if (rule.unit === "DAY") calendar.setUTCDate(calendar.getUTCDate() + rule.interval);
  if (rule.unit === "WEEK") calendar.setUTCDate(calendar.getUTCDate() + 7 * rule.interval);
  if (rule.unit === "MONTH") {
    const targetDay = calendar.getUTCDate();
    calendar.setUTCDate(1);
    calendar.setUTCMonth(calendar.getUTCMonth() + rule.interval);
    const lastDay = new Date(Date.UTC(calendar.getUTCFullYear(), calendar.getUTCMonth() + 1, 0)).getUTCDate();
    calendar.setUTCDate(Math.min(targetDay, lastDay));
  }
  if (rule.unit === "YEAR") {
    const targetMonth = calendar.getUTCMonth();
    const targetDay = calendar.getUTCDate();
    calendar.setUTCDate(1);
    calendar.setUTCFullYear(calendar.getUTCFullYear() + rule.interval);
    calendar.setUTCMonth(targetMonth);
    const lastDay = new Date(Date.UTC(calendar.getUTCFullYear(), targetMonth + 1, 0)).getUTCDate();
    calendar.setUTCDate(Math.min(targetDay, lastDay));
  }

  // Resolve the target local wall time to UTC without relying on the host machine timezone.
  const desired = Date.UTC(calendar.getUTCFullYear(), calendar.getUTCMonth(), calendar.getUTCDate(),
    calendar.getUTCHours(), calendar.getUTCMinutes(), calendar.getUTCSeconds());
  let candidate = desired;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const actual = partsInTimeZone(new Date(candidate), rule.timeZone);
    const represented = Date.UTC(Number(actual.year), Number(actual.month) - 1, Number(actual.day),
      Number(actual.hour), Number(actual.minute), Number(actual.second));
    const delta = desired - represented;
    if (delta === 0) break;
    candidate += delta;
  }
  return new Date(candidate);
}

export function isDueSoon(dueAt: string, now = new Date(), days = 30): boolean {
  const due = new Date(dueAt);
  assertValidDate(due);
  if (!Number.isFinite(days) || days < 0) throw new RangeError("Days must be zero or greater.");
  const delta = due.getTime() - now.getTime();
  return delta >= 0 && delta <= days * 86_400_000;
}

export function getWorkOrderStatus(scheduledAt: string, currentStatus: string, now = new Date()): string {
  if (["COMPLETED", "CANCELLED", "IN_PROGRESS"].includes(currentStatus)) return currentStatus;
  const due = new Date(scheduledAt);
  assertValidDate(due);
  if (due.getTime() < now.getTime()) return "OVERDUE";
  return isDueSoon(scheduledAt, now, 7) ? "DUE_SOON" : "SCHEDULED";
}

/** Calendar date on this device (toISOString would give the previous day before 05:30 in India). */
export function localDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
}

/** A date-only deadline (warranty or contract end) lasts until the end of that day. */
export function dueTime(value: string): number {
  return new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + "T23:59:59.999" : value).getTime();
}

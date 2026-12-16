/** Formats a Date as YYYY-MM-DD in the device's local timezone. */
export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Today's date in the device's local timezone, as YYYY-MM-DD. */
export function todayIsoDate(): string {
  return toIsoDate(new Date());
}

/** Local calendar date (YYYY-MM-DD) of a timestamptz ISO string. */
export function isoDateOfTimestamp(timestamp: string): string {
  return toIsoDate(new Date(timestamp));
}

/** Whole days between two YYYY-MM-DD dates, never negative. */
export function daysBetween(fromIso: string, toIso: string): number {
  const [fromYear, fromMonth, fromDay] = fromIso.split("-").map(Number);
  const [toYear, toMonth, toDay] = toIso.split("-").map(Number);
  const from = Date.UTC(fromYear, fromMonth - 1, fromDay);
  const to = Date.UTC(toYear, toMonth - 1, toDay);
  return Math.max(0, Math.round((to - from) / 86_400_000));
}

/** Adds `days` (may be negative) to a YYYY-MM-DD date, in calendar days. */
export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return toIsoDate(new Date(year, month - 1, day + days));
}

/** Current local time as HH:MM (24 h). */
export function currentTimeHhmm(now: Date = new Date()): string {
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

/** Server timestamps → the device's ISO format, so `updatedAt` values compare as strings. */
export function toIsoTimestamp(value: string): string {
  return new Date(value).toISOString();
}

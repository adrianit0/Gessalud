import { isoDateOfTimestamp, todayIsoDate } from "@/lib/dates";

export interface WeekActivity {
  /** Monday of the week (YYYY-MM-DD). */
  weekStart: string;
  sessions: number;
  minutes: number;
}

/** Shifts a YYYY-MM-DD date by whole days using UTC math (DST-safe). */
function shiftIsoDate(iso: string, deltaDays: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day) + deltaDays * 86_400_000);
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${shifted.getUTCFullYear()}-${m}-${d}`;
}

/** Monday (YYYY-MM-DD) of the week containing the given date. */
function mondayOf(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 0 = Sunday
  const offset = (dayOfWeek + 6) % 7; // Monday = 0
  return shiftIsoDate(iso, -offset);
}

/**
 * Sessions and minutes per calendar week (Monday-start) for the last `weeks`
 * weeks, oldest first (criterio M3, HU-031). Logs outside the window are
 * ignored; weeks with no activity appear with zeros.
 */
export function weeklyActivity(
  logs: { performedAt: string; durationMinutes: number }[],
  weeks: number,
  today: string = todayIsoDate(),
): WeekActivity[] {
  const currentMonday = mondayOf(today);
  const buckets = new Map<string, WeekActivity>();
  const order: string[] = [];

  for (let i = weeks - 1; i >= 0; i--) {
    const weekStart = shiftIsoDate(currentMonday, -7 * i);
    buckets.set(weekStart, { weekStart, sessions: 0, minutes: 0 });
    order.push(weekStart);
  }

  for (const log of logs) {
    const weekStart = mondayOf(isoDateOfTimestamp(log.performedAt));
    const bucket = buckets.get(weekStart);
    if (bucket) {
      bucket.sessions += 1;
      bucket.minutes += log.durationMinutes;
    }
  }

  return order.map((weekStart) => buckets.get(weekStart) as WeekActivity);
}

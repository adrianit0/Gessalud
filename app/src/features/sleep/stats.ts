import type { SleepLog } from "@/features/sleep/api";
import { estimatedSleepMinutes } from "@/features/sleep/duration";
import { todayIsoDate } from "@/lib/dates";

/** Shifts a YYYY-MM-DD date by whole days using UTC math (DST-safe). */
function shiftIsoDate(iso: string, deltaDays: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day) + deltaDays * 86_400_000);
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${shifted.getUTCFullYear()}-${m}-${d}`;
}

/** Sleep logs whose night falls within the last `days` days (today included). */
export function sleepLogsInLastDays(
  logs: SleepLog[],
  days: number,
  today = todayIsoDate(),
): SleepLog[] {
  const fromIso = shiftIsoDate(today, -(days - 1));
  return logs.filter((log) => log.sleepDate >= fromIso && log.sleepDate <= today);
}

/** Mean estimated sleep duration (minutes) of the given logs, rounded; null if none usable. */
export function averageSleepMinutes(logs: SleepLog[]): number | null {
  const durations = logs
    .map((log) => estimatedSleepMinutes(log.bedtime, log.wakeTime))
    .filter((value): value is number => value !== null);
  if (durations.length === 0) {
    return null;
  }
  const total = durations.reduce((sum, value) => sum + value, 0);
  return Math.round(total / durations.length);
}

/** Mean sleep quality (1–5) of the given logs, rounded to one decimal; null if none. */
export function averageQuality(logs: SleepLog[]): number | null {
  const values = logs.map((log) => log.quality).filter((value): value is number => value !== null);
  if (values.length === 0) {
    return null;
  }
  const total = values.reduce((sum, value) => sum + value, 0);
  return Math.round((total / values.length) * 10) / 10;
}

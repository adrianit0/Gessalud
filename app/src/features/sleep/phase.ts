import { todayIsoDate } from "@/lib/dates";

export type SleepPhase = "bedtime" | "wake";

export const DEFAULT_WAKE_TIME = "08:00";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Current local time as "HH:MM" (default bedtime when registering a night). */
export function currentTime(now: Date = new Date()): string {
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

/**
 * Time-of-day phase (owner's flow, It-4):
 * - 18:00–05:59 → "bedtime": about to sleep; register the night now and
 *   complete it on waking.
 * - 06:00–17:59 → "wake": about to wake; answer about the previous night.
 */
export function sleepPhase(now: Date = new Date()): SleepPhase {
  const hour = now.getHours();
  return hour >= 18 || hour < 6 ? "bedtime" : "wake";
}

/** Shifts a YYYY-MM-DD date by whole days using UTC math (DST-safe). */
function shiftIsoDate(iso: string, deltaDays: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day) + deltaDays * 86_400_000);
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
}

/**
 * Default night for a new entry: today when going to bed, yesterday when
 * waking up (the night you just slept).
 */
export function defaultSleepDate(phase: SleepPhase, today: string = todayIsoDate()): string {
  return phase === "wake" ? shiftIsoDate(today, -1) : today;
}

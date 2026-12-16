import type { ActivityLog, ActivityType } from "@/features/activity/api";
import { isoDateOfTimestamp } from "@/lib/dates";

/**
 * kcal for `minutes` of an activity type, proportional to its default session
 * (e.g. 60 min = 500 kcal → 45 min = 375 kcal). Null when the type has no
 * default duration and kcal (global types).
 */
export function caloriesForDuration(
  type: Pick<ActivityType, "durationMinutes" | "calories">,
  minutes: number,
): number | null {
  if (!type.durationMinutes || type.calories === null || !(minutes > 0)) {
    return null;
  }
  return Math.round((type.calories * minutes) / type.durationMinutes);
}

/** Activity logs of one day (YYYY-MM-DD, local). */
export function logsOfDay(logs: ActivityLog[], isoDate: string): ActivityLog[] {
  return logs.filter((log) => isoDateOfTimestamp(log.performedAt) === isoDate);
}

/**
 * kcal burned in a day: the sum of its logs' kcal. How each activity ended
 * and its quality do not change it (feedback only).
 */
export function burnedCalories(logs: ActivityLog[]): number {
  return logs.reduce((total, log) => total + (log.calories ?? 0), 0);
}

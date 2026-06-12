import { daysBetween, isoDateOfTimestamp, todayIsoDate } from "@/lib/dates";

interface StreakHabit {
  /** Plain date (YYYY-MM-DD). */
  startedAt: string;
  resetOnRelapse: boolean;
}

interface StreakEvent {
  eventType: string;
  /** timestamptz ISO string. */
  occurredAt: string;
}

/**
 * Accumulated days of a habit: days since `startedAt`, or since the most
 * recent relapse when the habit resets on relapse (model §Cálculos derivados).
 * Relapses before the start date are ignored; never negative.
 */
export function habitDays(
  habit: StreakHabit,
  events: StreakEvent[],
  today = todayIsoDate(),
): number {
  let base = habit.startedAt;

  if (habit.resetOnRelapse) {
    for (const event of events) {
      if (event.eventType !== "relapse") {
        continue;
      }
      const relapseDate = isoDateOfTimestamp(event.occurredAt);
      if (relapseDate > base) {
        base = relapseDate;
      }
    }
  }

  return daysBetween(base, today);
}

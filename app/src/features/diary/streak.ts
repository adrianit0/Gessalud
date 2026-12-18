import { startOfWeek } from "@/features/diary/week";
import { addDays } from "@/lib/dates";

/** Streak lengths (days) celebrated as milestones, in order. */
export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 180, 365] as const;

/** Weeks shown in the streak calendar (Monday → Sunday rows). */
export const STREAK_CALENDAR_WEEKS = 4;

export interface StreakDay {
  date: string;
  logged: boolean;
  /** After today: drawn empty, it cannot be logged yet for the streak. */
  isFuture: boolean;
}

/**
 * Food diary streak (It-17): a day counts when it has at least one live entry.
 * Computed on the device from the local database, so it needs no server call
 * and works offline (ADR-007). Days after today never count.
 */
export interface DiaryStreak {
  /**
   * Consecutive logged days ending today; if today has nothing yet, ending
   * yesterday (the streak is still alive until today ends).
   */
  current: number;
  /** Longest run of consecutive logged days up to today. */
  best: number;
  loggedToday: boolean;
  /** There is a streak, but today has nothing yet: it is lost at midnight. */
  atRisk: boolean;
  /**
   * Yesterday has nothing but the day before was logged: completing yesterday
   * joins that run back. Length of the run ending the day before yesterday,
   * or 0. Only yesterday can be recovered.
   */
  recoverable: number;
  /** Logged days up to today, in total. */
  totalDays: number;
  /** Next milestone above the current streak; null past the last one. */
  nextMilestone: number | null;
  /** Last 4 weeks, Monday → Sunday, ending with the week of today. */
  calendar: StreakDay[];
}

/** Length of the run of logged days that ends on `end` (0 if `end` is not logged). */
function runEndingAt(dates: ReadonlySet<string>, end: string): number {
  let length = 0;
  let day = end;
  while (dates.has(day)) {
    length += 1;
    day = addDays(day, -1);
  }
  return length;
}

/** Longest run of consecutive dates (YYYY-MM-DD). */
function longestRun(sortedDates: string[]): number {
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const date of sortedDates) {
    run = previous !== null && addDays(previous, 1) === date ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }
  return best;
}

/** Streak of the food diary from the dates that have at least one live entry. */
export function diaryStreak(loggedDates: Iterable<string>, today: string): DiaryStreak {
  const dates = new Set<string>();
  for (const date of loggedDates) {
    if (date <= today) {
      dates.add(date);
    }
  }

  const yesterday = addDays(today, -1);
  const loggedToday = dates.has(today);
  const current = runEndingAt(dates, loggedToday ? today : yesterday);
  const best = longestRun([...dates].sort());
  const recoverable = dates.has(yesterday) ? 0 : runEndingAt(dates, addDays(today, -2));

  const firstDay = addDays(startOfWeek(today), -7 * (STREAK_CALENDAR_WEEKS - 1));
  const calendar = Array.from({ length: STREAK_CALENDAR_WEEKS * 7 }, (_, index) => {
    const date = addDays(firstDay, index);
    return { date, logged: dates.has(date), isFuture: date > today };
  });

  return {
    current,
    best,
    loggedToday,
    atRisk: current > 0 && !loggedToday,
    recoverable,
    totalDays: dates.size,
    nextMilestone: STREAK_MILESTONES.find((milestone) => milestone > current) ?? null,
    calendar,
  };
}

/** "1 día" / "5 días". */
export function daysLabel(count: number): string {
  return `${count} ${count === 1 ? "día" : "días"}`;
}

/**
 * Motivating line of the streak card: what to do today to keep (or recover)
 * the streak, or how far the next milestone is. Never guilt: always an action.
 */
export function streakMessage(streak: DiaryStreak): string {
  if (streak.totalDays === 0) {
    return "Registra hoy lo que comas y empieza tu racha.";
  }
  if (streak.recoverable > 0) {
    return `Ayer quedó sin registrar. Complétalo y recuperas tu racha de ${daysLabel(streak.recoverable)}.`;
  }
  if (streak.atRisk) {
    return `Registra algo hoy para no perder tu racha de ${daysLabel(streak.current)}.`;
  }
  if (streak.current === 0) {
    return `Registra algo hoy y empieza otra racha. Tu récord: ${daysLabel(streak.best)}.`;
  }
  if (streak.current === streak.best && streak.current >= 3) {
    return streak.nextMilestone === null
      ? "¡Tu mejor racha! Más de un año sin saltarte el diario."
      : `¡Tu mejor racha! Siguiente hito: ${daysLabel(streak.nextMilestone)}.`;
  }
  if (streak.nextMilestone === null) {
    return "Más de un año seguido. ¡Sigue así!";
  }
  const left = streak.nextMilestone - streak.current;
  return `Te ${left === 1 ? "falta" : "faltan"} ${daysLabel(left)} para el hito de ${daysLabel(streak.nextMilestone)}.`;
}

/**
 * Message shown when today's first entry extends the streak; a milestone gets
 * its own line.
 */
export function celebrationMessage(current: number): string {
  if (current <= 1) {
    return "¡Día 1 de tu racha! Vuelve mañana para sumar otro.";
  }
  if ((STREAK_MILESTONES as readonly number[]).includes(current)) {
    return `¡Hito conseguido: ${daysLabel(current)} seguidos registrando tu diario!`;
  }
  return `¡Racha de ${daysLabel(current)}! Sigue así.`;
}

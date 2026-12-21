import type { DoneSet, GymWorkout, PlannedSets } from "@/features/gym/api";
import { formatNumber } from "@/features/gym/active-workout";

/**
 * Exercise history and progression (It-19, HU-106), computed on the device
 * from the finished workouts: no backend, works offline. Only sets marked as
 * done are stored, so only those count.
 */

export interface HistoryEntry {
  workoutId: string;
  performedOn: string;
  routineName: string;
  dayName: string;
  sets: DoneSet[];
  best: DoneSet;
  /** It was done replacing another exercise of the routine. */
  replaced: boolean;
}

/** Newest first: by day, then by creation. */
export function compareWorkoutsDesc(a: GymWorkout, b: GymWorkout): number {
  if (a.performedOn !== b.performedOn) {
    return b.performedOn.localeCompare(a.performedOn);
  }
  return b.createdAt.localeCompare(a.createdAt);
}

/** Heaviest set; with the same weight, the one with more repetitions. */
export function bestSet(sets: DoneSet[]): DoneSet | null {
  return sets.reduce<DoneSet | null>(
    (best, set) =>
      !best ||
      set.weightKg > best.weightKg ||
      (set.weightKg === best.weightKg && set.reps > best.reps)
        ? set
        : best,
    null,
  );
}

/** Every finished workout with the exercise (also as a replacement), newest first. */
export function exerciseHistory(workouts: GymWorkout[], exerciseId: string): HistoryEntry[] {
  const entries: HistoryEntry[] = [];
  for (const workout of [...workouts].sort(compareWorkoutsDesc)) {
    if (workout.deletedAt) {
      continue;
    }
    const matches = workout.exercises.filter((exercise) => exercise.exerciseId === exerciseId);
    const sets = matches.flatMap((exercise) => exercise.sets);
    const best = bestSet(sets);
    if (!best) {
      continue;
    }
    entries.push({
      workoutId: workout.id,
      performedOn: workout.performedOn,
      routineName: workout.routineName,
      dayName: workout.dayName,
      sets,
      best,
      replaced: matches.some((exercise) => exercise.replacedExerciseId !== null),
    });
  }
  return entries;
}

/** "Última vez": the newest finished workout with the exercise (the draft is never in it). */
export function lastTime(workouts: GymWorkout[], exerciseId: string): HistoryEntry | null {
  return exerciseHistory(workouts, exerciseId)[0] ?? null;
}

/** Weight of the best set of the last time (for a replacement, HU-105). */
export function lastWeight(workouts: GymWorkout[], exerciseId: string): number | null {
  return lastTime(workouts, exerciseId)?.best.weightKg ?? null;
}

export function formatWeight(weightKg: number): string {
  return weightKg === 0 ? "PC" : formatNumber(weightKg);
}

/** "40×10"; bodyweight "PC×10". */
export function formatSet(set: DoneSet): string {
  return `${formatWeight(set.weightKg)}×${set.reps}`;
}

/** "12 dic" */
export function formatShortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day)
    .toLocaleDateString("es-ES", { day: "numeric", month: "short" })
    .replace(".", "");
}

/** "12 dic · 40×10 · 40×9 · 40×8" */
export function formatLastTime(entry: HistoryEntry): string {
  return [formatShortDate(entry.performedOn), ...entry.sets.map(formatSet)].join(" · ");
}

/** "3 × 10 · 40 kg", "3 × 10 · peso corporal" or "3 × 10". */
export function plannedText(planned: PlannedSets): string {
  const base = `${planned.sets} × ${planned.reps}`;
  if (planned.weightKg === null) {
    return base;
  }
  return planned.weightKg === 0
    ? `${base} · peso corporal`
    : `${base} · ${formatNumber(planned.weightKg)} kg`;
}

import type { ActivityLog, ActivityType } from "@/features/activity/api";
import { caloriesForDuration } from "@/features/activity/calories";
import { normalizeSearch } from "@/features/foods/nutrition";
import type { GymExercise, GymRoutine, GymWorkout } from "@/features/gym/api";
import type { Equipment, MuscleGroup } from "@/features/gym/catalog";
import { compareWorkoutsDesc } from "@/features/gym/history";

/**
 * Suggestions that make the usual case one tap (It-19): routine and day to
 * start, the activity type to log the session in Deporte, and the exercise
 * picker filters.
 */

/** Routine of the newest workout if it still exists; otherwise the first one. */
export function suggestRoutineId(routines: GymRoutine[], workouts: GymWorkout[]): string | null {
  const live = routines.filter((routine) => routine.deletedAt === null);
  const latest = workouts
    .filter((workout) => !workout.deletedAt)
    .sort(compareWorkoutsDesc)
    .find((workout) => live.some((routine) => routine.id === workout.routineId));
  return latest?.routineId ?? live[0]?.id ?? null;
}

/** The day after the last one done of that routine (circular); else the first. */
export function suggestDayId(routine: GymRoutine, workouts: GymWorkout[]): string | null {
  if (routine.days.length === 0) {
    return null;
  }
  const latest = workouts
    .filter((workout) => !workout.deletedAt && workout.routineId === routine.id)
    .sort(compareWorkoutsDesc)
    .find((workout) => routine.days.some((day) => day.id === workout.dayId));
  if (!latest) {
    return routine.days[0].id;
  }
  const index = routine.days.findIndex((day) => day.id === latest.dayId);
  return routine.days[(index + 1) % routine.days.length].id;
}

/** The workout has a live activity log in Deporte (a deleted one = not registered). */
export function isRegistered(
  workout: Pick<GymWorkout, "activityLogId">,
  logsById: ReadonlyMap<string, ActivityLog>,
): boolean {
  const log = workout.activityLogId ? logsById.get(workout.activityLogId) : undefined;
  return Boolean(log && log.deletedAt === null);
}

const gymWords = ["gimnasio", "gym"];

/**
 * DG-5: the activity type to log a workout with. The one of the last workout
 * logged in Deporte (if still live); else an own type named like the gym;
 * else the global «Gimnasio».
 */
export function suggestActivityType(
  types: ActivityType[],
  logs: ActivityLog[],
  workouts: GymWorkout[],
): ActivityType | undefined {
  const live = types.filter((type) => type.deletedAt === null);
  const logsById = new Map(logs.map((log) => [log.id, log]));
  for (const workout of [...workouts].sort(compareWorkoutsDesc)) {
    if (workout.deletedAt || !isRegistered(workout, logsById)) {
      continue;
    }
    const typeId = logsById.get(workout.activityLogId ?? "")?.activityTypeId;
    const type = live.find((candidate) => candidate.id === typeId);
    if (type) {
      return type;
    }
  }
  const isGym = (type: ActivityType) =>
    gymWords.some((word) => normalizeSearch(type.name).includes(word));
  return (
    live.find((type) => type.userId !== null && isGym(type)) ??
    live.find((type) => type.userId === null && normalizeSearch(type.name) === "gimnasio") ??
    live.find(isGym)
  );
}

/** kcal for the minutes from the type's default session; null if it has none (global). */
export function workoutCalories(type: ActivityType | undefined, minutes: number): number | null {
  return type ? caloriesForDuration(type, minutes) : null;
}

export interface ExerciseFilter {
  query: string;
  /** Any of these as a primary muscle (empty = all). */
  muscles: MuscleGroup[];
  equipment: Equipment | null;
}

/** Live exercises matching the filters, by name. */
export function filterExercises(exercises: GymExercise[], filter: ExerciseFilter): GymExercise[] {
  const query = normalizeSearch(filter.query);
  return exercises
    .filter(
      (exercise) =>
        exercise.deletedAt === null &&
        (query === "" || normalizeSearch(exercise.name).includes(query)) &&
        (filter.muscles.length === 0 ||
          exercise.primaryMuscles.some((muscle) => filter.muscles.includes(muscle))) &&
        (filter.equipment === null || exercise.equipment === filter.equipment),
    )
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

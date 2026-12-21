import { pullSince, pushItems } from "@/lib/data-gateway";
import { toIsoTimestamp } from "@/lib/dates";
import {
  isEquipment,
  isMuscleGroup,
  type Equipment,
  type MuscleGroup,
} from "@/features/gym/catalog";

/**
 * Gym module records (It-19, ADR-010), offline-first (ADR-007): stored on the
 * device (Dexie) and synced with `gessalud-gym-exercises`, `gessalud-gym-routines`
 * and `gessalud-gym-workouts`. The workout in progress is not here: it lives
 * only on the device (`active-workout.ts`).
 */

export interface GymExercise {
  id: string;
  /** null = global (seed, read-only), otherwise the owner of a custom exercise. */
  userId: string | null;
  name: string;
  primaryMuscles: MuscleGroup[];
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  syncedAt: string | null;
}

/** One exercise of a routine day: the plan (target sets × reps and weight). */
export interface RoutineExercise {
  id: string;
  exerciseId: string;
  sets: number;
  reps: number;
  /** kg; 0 = bodyweight; null = not set. */
  weightKg: number | null;
}

export interface RoutineDay {
  id: string;
  name: string;
  exercises: RoutineExercise[];
}

/** A routine with its days, synced as one record (`days` jsonb). */
export interface GymRoutine {
  id: string;
  name: string;
  position: number;
  days: RoutineDay[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  syncedAt: string | null;
}

export interface PlannedSets {
  sets: number;
  reps: number;
  weightKg: number | null;
}

/** A set marked as done. */
export interface DoneSet {
  weightKg: number;
  reps: number;
}

export interface WorkoutExercise {
  exerciseId: string;
  /** Copy of the name at the time (the history never changes). */
  exerciseName: string;
  /** The exercise of the routine it replaced in that session, if any. */
  replacedExerciseId: string | null;
  planned: PlannedSets;
  sets: DoneSet[];
}

/** A finished workout: day and confirmed duration, never times (DG-3). */
export interface GymWorkout {
  id: string;
  routineId: string | null;
  dayId: string | null;
  routineName: string;
  dayName: string;
  /** YYYY-MM-DD. */
  performedOn: string;
  durationMinutes: number;
  exercises: WorkoutExercise[];
  /** Activity log created on finishing (Deporte), if any. */
  activityLogId: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  syncedAt: string | null;
}

interface GymExerciseRow {
  id: string;
  user_id: string | null;
  name: string;
  primary_muscles: string[] | null;
  secondary_muscles: string[] | null;
  equipment: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  synced_at: string;
}

interface GymRoutineRow {
  id: string;
  name: string;
  position: number | null;
  days: unknown;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  synced_at: string;
}

interface GymWorkoutRow {
  id: string;
  routine_id: string | null;
  day_id: string | null;
  routine_name: string;
  day_name: string;
  performed_on: string;
  duration_minutes: number | string;
  exercises: unknown;
  activity_log_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  synced_at: string;
}

function optionalTimestamp(value: string | null): string | null {
  return value ? toIsoTimestamp(value) : null;
}

function numberOr<T>(value: unknown, fallback: T): number | T {
  const parsed = typeof value === "string" ? Number(value) : value;
  return typeof parsed === "number" && Number.isFinite(parsed) ? parsed : fallback;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asObject(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function toGymExercise(row: GymExerciseRow): GymExercise {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    primaryMuscles: (row.primary_muscles ?? []).filter(isMuscleGroup),
    secondaryMuscles: (row.secondary_muscles ?? []).filter(isMuscleGroup),
    equipment: isEquipment(row.equipment) ? row.equipment : null,
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
    deletedAt: optionalTimestamp(row.deleted_at),
    syncedAt: row.synced_at,
  };
}

/** Reads the `days` jsonb defensively (it is only checked as an array in SQL). */
export function toRoutineDays(value: unknown): RoutineDay[] {
  return asArray(value).map((rawDay) => {
    const day = asObject(rawDay);
    return {
      id: String(day.id ?? ""),
      name: String(day.name ?? ""),
      exercises: asArray(day.exercises).map((rawExercise) => {
        const exercise = asObject(rawExercise);
        return {
          id: String(exercise.id ?? ""),
          exerciseId: String(exercise.exerciseId ?? ""),
          sets: numberOr(exercise.sets, 1),
          reps: numberOr(exercise.reps, 1),
          weightKg: numberOr(exercise.weightKg, null),
        };
      }),
    };
  });
}

/** Reads the `exercises` jsonb of a workout defensively. */
export function toWorkoutExercises(value: unknown): WorkoutExercise[] {
  return asArray(value).map((rawExercise) => {
    const exercise = asObject(rawExercise);
    const planned = asObject(exercise.planned);
    return {
      exerciseId: String(exercise.exerciseId ?? ""),
      exerciseName: String(exercise.exerciseName ?? ""),
      replacedExerciseId:
        typeof exercise.replacedExerciseId === "string" ? exercise.replacedExerciseId : null,
      planned: {
        sets: numberOr(planned.sets, 0),
        reps: numberOr(planned.reps, 0),
        weightKg: numberOr(planned.weightKg, null),
      },
      sets: asArray(exercise.sets).map((rawSet) => {
        const set = asObject(rawSet);
        return { weightKg: numberOr(set.weightKg, 0), reps: numberOr(set.reps, 0) };
      }),
    };
  });
}

function toGymRoutine(row: GymRoutineRow): GymRoutine {
  return {
    id: row.id,
    name: row.name,
    position: row.position ?? 0,
    days: toRoutineDays(row.days),
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
    deletedAt: optionalTimestamp(row.deleted_at),
    syncedAt: row.synced_at,
  };
}

function toGymWorkout(row: GymWorkoutRow): GymWorkout {
  return {
    id: row.id,
    routineId: row.routine_id,
    dayId: row.day_id,
    routineName: row.routine_name,
    dayName: row.day_name,
    performedOn: row.performed_on.slice(0, 10),
    durationMinutes: numberOr(row.duration_minutes, 1),
    exercises: toWorkoutExercises(row.exercises),
    activityLogId: row.activity_log_id,
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
    deletedAt: optionalTimestamp(row.deleted_at),
    syncedAt: row.synced_at,
  };
}

function withoutSyncedAt<T extends { syncedAt: string | null }>(record: T): Omit<T, "syncedAt"> {
  const item: Partial<T> = { ...record };
  delete item.syncedAt;
  return item as Omit<T, "syncedAt">;
}

/** Sync download: global and own exercises changed after the cursor. */
export async function pullGymExercises(
  since: string | null,
  limit: number,
): Promise<GymExercise[]> {
  return (await pullSince<GymExerciseRow>("gessalud-gym-exercises", since, limit)).map(
    toGymExercise,
  );
}

/** Sync upload: own exercises only (global ones never change on the device). */
export async function pushGymExercises(exercises: GymExercise[]): Promise<void> {
  const own = exercises.filter((exercise) => exercise.userId !== null);
  if (own.length === 0) {
    return; // the server refuses empty batches
  }
  await pushItems(
    "gessalud-gym-exercises",
    own.map((exercise) => {
      const item: Partial<GymExercise> = withoutSyncedAt(exercise);
      delete item.userId;
      return item;
    }),
  );
}

export async function pullGymRoutines(since: string | null, limit: number): Promise<GymRoutine[]> {
  return (await pullSince<GymRoutineRow>("gessalud-gym-routines", since, limit)).map(toGymRoutine);
}

export async function pushGymRoutines(routines: GymRoutine[]): Promise<void> {
  await pushItems("gessalud-gym-routines", routines.map(withoutSyncedAt));
}

export async function pullGymWorkouts(since: string | null, limit: number): Promise<GymWorkout[]> {
  return (await pullSince<GymWorkoutRow>("gessalud-gym-workouts", since, limit)).map(toGymWorkout);
}

export async function pushGymWorkouts(workouts: GymWorkout[]): Promise<void> {
  await pushItems("gessalud-gym-workouts", workouts.map(withoutSyncedAt));
}

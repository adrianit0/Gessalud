import { writeRecord, writeRecords, type LocalDb } from "@/features/diary/local-db";
import { newId, nextTimestamp } from "@/features/diary/repository";
import { normalizeSearch } from "@/features/foods/nutrition";
import {
  ACTIVE_WORKOUT_ID,
  finishedExercises,
  type ActiveWorkout,
} from "@/features/gym/active-workout";
import type {
  GymExercise,
  GymRoutine,
  GymWorkout,
  RoutineDay,
  RoutineExercise,
  WorkoutExercise,
} from "@/features/gym/api";
import type { ExerciseInput, PlannedInput } from "@/features/gym/schemas";

/**
 * Gym writes, local-first (It-19, ADR-007/ADR-010): everything goes to Dexie
 * and the sync queue; the caller requests a sync afterwards. Exercises,
 * routines and workouts are soft-deleted. Global exercises are read-only.
 */

// ---------------------------------------------------------------- Exercises

export class DuplicateExerciseError extends Error {
  constructor(name: string) {
    super(`Ya existe un ejercicio llamado «${name}».`);
    this.name = "DuplicateExerciseError";
  }
}

async function assertUniqueExerciseName(db: LocalDb, name: string, exceptId?: string) {
  const wanted = normalizeSearch(name);
  const clash = await db.gymExercises
    .filter(
      (exercise) =>
        exercise.deletedAt === null &&
        exercise.id !== exceptId &&
        normalizeSearch(exercise.name) === wanted,
    )
    .first();
  if (clash) {
    throw new DuplicateExerciseError(name.trim());
  }
}

export async function createGymExercise(
  db: LocalDb,
  userId: string,
  input: ExerciseInput,
): Promise<GymExercise> {
  await assertUniqueExerciseName(db, input.name);
  const now = nextTimestamp();
  const exercise: GymExercise = {
    id: newId(),
    userId,
    name: input.name.trim(),
    primaryMuscles: input.primaryMuscles,
    secondaryMuscles: input.secondaryMuscles.filter(
      (muscle) => !input.primaryMuscles.includes(muscle),
    ),
    equipment: input.equipment,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncedAt: null,
  };
  await writeRecord(db, "gymExercises", exercise.id, exercise);
  return exercise;
}

async function changeExercise(db: LocalDb, id: string, patch: Partial<GymExercise>) {
  const current = await db.gymExercises.get(id);
  if (!current || current.userId === null) {
    throw new Error("Solo se pueden modificar tus ejercicios propios");
  }
  const exercise: GymExercise = { ...current, ...patch, id, updatedAt: nextTimestamp() };
  await writeRecord(db, "gymExercises", id, exercise);
  return exercise;
}

export async function updateGymExercise(
  db: LocalDb,
  id: string,
  input: ExerciseInput,
): Promise<GymExercise> {
  await assertUniqueExerciseName(db, input.name, id);
  return changeExercise(db, id, {
    name: input.name.trim(),
    primaryMuscles: input.primaryMuscles,
    secondaryMuscles: input.secondaryMuscles.filter(
      (muscle) => !input.primaryMuscles.includes(muscle),
    ),
    equipment: input.equipment,
  });
}

/** Soft delete: routines and past workouts keep showing its name. */
export function deleteGymExercise(db: LocalDb, id: string): Promise<GymExercise> {
  return changeExercise(db, id, { deletedAt: nextTimestamp() });
}

// ---------------------------------------------------------------- Routines

/** Live routines in their order. */
export function sortRoutines(routines: GymRoutine[]): GymRoutine[] {
  return routines
    .filter((routine) => routine.deletedAt === null)
    .sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt));
}

export function newDay(name: string): RoutineDay {
  return { id: newId(), name: name.trim(), exercises: [] };
}

/** New routine, last in the list, with an empty «Día 1» ready to fill (HU-100). */
export async function createRoutine(db: LocalDb, name: string): Promise<GymRoutine> {
  const live = sortRoutines(await db.gymRoutines.toArray());
  const now = nextTimestamp();
  const routine: GymRoutine = {
    id: newId(),
    name: name.trim(),
    position: live.length === 0 ? 0 : Math.max(...live.map((item) => item.position)) + 1,
    days: [newDay("Día 1")],
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncedAt: null,
  };
  await writeRecord(db, "gymRoutines", routine.id, routine);
  return routine;
}

async function changeRoutine(
  db: LocalDb,
  id: string,
  change: (routine: GymRoutine) => Partial<GymRoutine>,
): Promise<GymRoutine> {
  const current = await db.gymRoutines.get(id);
  if (!current) {
    throw new Error("La rutina ya no existe");
  }
  const routine: GymRoutine = { ...current, ...change(current), id, updatedAt: nextTimestamp() };
  await writeRecord(db, "gymRoutines", id, routine);
  return routine;
}

export function renameRoutine(db: LocalDb, id: string, name: string): Promise<GymRoutine> {
  return changeRoutine(db, id, () => ({ name: name.trim() }));
}

/** Soft delete (undo with `restoreRoutine`); past workouts keep their copies. */
export function deleteRoutine(db: LocalDb, id: string): Promise<GymRoutine> {
  return changeRoutine(db, id, () => ({ deletedAt: nextTimestamp() }));
}

export function restoreRoutine(db: LocalDb, id: string): Promise<GymRoutine> {
  return changeRoutine(db, id, () => ({ deletedAt: null }));
}

/** Changes the days of a routine (every day/exercise edit goes through here). */
export function changeRoutineDays(
  db: LocalDb,
  id: string,
  change: (days: RoutineDay[]) => RoutineDay[],
): Promise<GymRoutine> {
  return changeRoutine(db, id, (routine) => ({ days: change(routine.days) }));
}

/** ↑ ↓: swaps a routine with its neighbour; positions are renumbered 0..n-1. */
export async function moveRoutine(db: LocalDb, id: string, direction: -1 | 1): Promise<void> {
  const live = sortRoutines(await db.gymRoutines.toArray());
  const index = live.findIndex((routine) => routine.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= live.length) {
    return;
  }
  const ordered = moveItem(live, index, direction);
  const changed = ordered
    .map((routine, position) => ({ routine, position }))
    .filter(({ routine, position }) => routine.position !== position)
    .map(({ routine, position }) => ({ ...routine, position, updatedAt: nextTimestamp() }));
  await writeRecords(db, "gymRoutines", changed, (routine) => routine.id);
}

/** Moves an item one place up (-1) or down (+1); out of range = no change. */
export function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return items;
  }
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function mapDay(
  days: RoutineDay[],
  dayId: string,
  change: (day: RoutineDay) => RoutineDay,
): RoutineDay[] {
  return days.map((day) => (day.id === dayId ? change(day) : day));
}

/** Exercise added to a day with a default plan of 3 × 10 and no weight. */
export function newRoutineExercise(exerciseId: string): RoutineExercise {
  return { id: newId(), exerciseId, sets: 3, reps: 10, weightKg: null };
}

export function setPlanned(
  days: RoutineDay[],
  dayId: string,
  itemId: string,
  planned: PlannedInput,
): RoutineDay[] {
  return mapDay(days, dayId, (day) => ({
    ...day,
    exercises: day.exercises.map((item) => (item.id === itemId ? { ...item, ...planned } : item)),
  }));
}

/** «Cambiar también en la rutina» (HU-105): the routine exercise points to the new one. */
export function replaceInRoutine(
  days: RoutineDay[],
  itemId: string,
  exerciseId: string,
  weightKg: number | null,
): RoutineDay[] {
  return days.map((day) => ({
    ...day,
    exercises: day.exercises.map((item) =>
      item.id === itemId ? { ...item, exerciseId, weightKg } : item,
    ),
  }));
}

/** «Actualizar la rutina con los pesos de hoy» (DG-6). */
export function applyWeights(
  days: RoutineDay[],
  weights: ReadonlyMap<string, number>,
): RoutineDay[] {
  return days.map((day) => ({
    ...day,
    exercises: day.exercises.map((item) =>
      weights.has(item.id) ? { ...item, weightKg: weights.get(item.id) ?? item.weightKg } : item,
    ),
  }));
}

// ---------------------------------------------------------------- Workouts

export interface FinishDetails {
  performedOn: string;
  durationMinutes: number;
}

/**
 * «Finalizar» (HU-107): the draft becomes a finished workout with the confirmed
 * day and duration (no times) and is removed, in one transaction.
 */
export async function saveFinishedWorkout(
  db: LocalDb,
  draft: ActiveWorkout,
  details: FinishDetails,
): Promise<GymWorkout> {
  const now = nextTimestamp();
  const workout: GymWorkout = {
    id: draft.workoutId,
    routineId: draft.routineId,
    dayId: draft.dayId,
    routineName: draft.routineName,
    dayName: draft.dayName,
    performedOn: details.performedOn,
    durationMinutes: details.durationMinutes,
    exercises: finishedExercises(draft),
    activityLogId: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncedAt: null,
  };
  await db.transaction("rw", db.gymWorkouts, db.syncQueue, db.activeWorkout, async () => {
    await writeRecord(db, "gymWorkouts", workout.id, workout);
    await db.activeWorkout.delete(ACTIVE_WORKOUT_ID);
  });
  return workout;
}

async function changeWorkout(db: LocalDb, id: string, patch: Partial<GymWorkout>) {
  const current = await db.gymWorkouts.get(id);
  if (!current) {
    throw new Error("El entrenamiento ya no existe");
  }
  const workout: GymWorkout = { ...current, ...patch, id, updatedAt: nextTimestamp() };
  await writeRecord(db, "gymWorkouts", id, workout);
  return workout;
}

/** Links the activity log created in Deporte (HU-108). */
export function linkActivityLog(db: LocalDb, id: string, activityLogId: string) {
  return changeWorkout(db, id, { activityLogId });
}

export interface WorkoutChanges extends FinishDetails {
  exercises: WorkoutExercise[];
}

/** Edit of a finished workout: sets, day and duration (HU-109). */
export function updateWorkout(db: LocalDb, id: string, changes: WorkoutChanges) {
  return changeWorkout(db, id, changes);
}

export function deleteWorkout(db: LocalDb, id: string) {
  return changeWorkout(db, id, { deletedAt: nextTimestamp() });
}

export function restoreWorkout(db: LocalDb, id: string) {
  return changeWorkout(db, id, { deletedAt: null });
}

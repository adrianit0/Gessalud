import type { Completion } from "@/features/activity/schemas";
import type { LocalDb } from "@/features/diary/local-db";
import type {
  DoneSet,
  GymExercise,
  GymRoutine,
  PlannedSets,
  RoutineDay,
  WorkoutExercise,
} from "@/features/gym/api";

/**
 * Workout in progress (It-19, DG-2): a draft that lives only on the device
 * (Dexie `activeWorkout`, one record) and is saved on every change, so closing
 * the app or running out of battery loses nothing. It makes no request at all.
 * The start time and the time of each set marked as done exist only here (for
 * the timer and the proposed duration) and are dropped on finishing (DG-3).
 */

export const ACTIVE_WORKOUT_ID = "current";

/** Values as typed (decimal comma allowed), so nothing typed is ever lost. */
export interface DraftSet {
  weight: string;
  reps: string;
  /** ISO time it was marked as done; null = not done. */
  doneAt: string | null;
}

export interface DraftExercise {
  /** Unique within the session. */
  key: string;
  /** Exercise of the routine day it comes from (to update the routine). */
  routineExerciseId: string | null;
  exerciseId: string;
  exerciseName: string;
  /** The routine's exercise it replaces in this session, if any. */
  replacedExerciseId: string | null;
  planned: PlannedSets;
  sets: DraftSet[];
}

export interface ActiveWorkout {
  id: typeof ACTIVE_WORKOUT_ID;
  /** Id the finished workout will get. */
  workoutId: string;
  routineId: string | null;
  dayId: string | null;
  routineName: string;
  dayName: string;
  /** ISO start time (draft only). */
  startedAt: string;
  currentIndex: number;
  exercises: DraftExercise[];
}

export const WEIGHT_STEP_KG = 2.5;
export const MAX_WEIGHT_KG = 500;
export const MAX_REPS = 100;
export const MAX_SETS = 20;
/** More than this without marking a set = the workout was left open (DG-7). */
export const FORGOTTEN_AFTER_MS = 3 * 60 * 60 * 1000;

/** "42,5" / "42.5" → 42.5; "" → null; anything else → NaN. */
export function parseDecimal(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "") {
    return null;
  }
  return /^\d+([.,]\d+)?$/.test(trimmed) ? Number(trimmed.replace(",", ".")) : Number.NaN;
}

/** Valid weight: empty (bodyweight) or 0–500 kg. */
export function isValidWeight(text: string): boolean {
  const value = parseDecimal(text);
  return value === null || (value >= 0 && value <= MAX_WEIGHT_KG);
}

/** Valid repetitions of a done set: whole number 1–100. */
export function isValidReps(text: string): boolean {
  const value = parseDecimal(text);
  return value !== null && Number.isInteger(value) && value >= 1 && value <= MAX_REPS;
}

/** A set can be marked as done when its values are valid. */
export function canMarkDone(set: DraftSet): boolean {
  return isValidWeight(set.weight) && isValidReps(set.reps);
}

/** 42.5 → "42,5" (Spanish decimal comma). */
export function formatNumber(value: number): string {
  return String(Math.round(value * 100) / 100).replace(".", ",");
}

export function weightText(weightKg: number | null): string {
  return weightKg === null ? "" : formatNumber(weightKg);
}

/** − / + of 2,5 kg, never below 0 nor above 500 (empty counts as 0). */
export function stepWeight(text: string, steps: number): string {
  const current = parseDecimal(text);
  const base = current === null || Number.isNaN(current) ? 0 : current;
  const next = Math.min(MAX_WEIGHT_KG, Math.max(0, base + steps * WEIGHT_STEP_KG));
  return formatNumber(next);
}

/** − / + of 1 repetition, within 1–100. */
export function stepReps(text: string, steps: number): string {
  const current = parseDecimal(text);
  const base = current === null || Number.isNaN(current) ? 0 : Math.round(current);
  return String(Math.min(MAX_REPS, Math.max(1, base + steps)));
}

function plannedSets(planned: PlannedSets, weightKg: number | null): DraftSet[] {
  return Array.from({ length: planned.sets }, () => ({
    weight: weightText(weightKg),
    reps: String(planned.reps),
    doneAt: null,
  }));
}

/** Copies the plan of a routine day into a new draft (initial values: the routine's, DG-6). */
export function startWorkout(
  routine: GymRoutine,
  day: RoutineDay,
  exercisesById: ReadonlyMap<string, GymExercise>,
  workoutId: string,
  now: Date,
): ActiveWorkout {
  return {
    id: ACTIVE_WORKOUT_ID,
    workoutId,
    routineId: routine.id,
    dayId: day.id,
    routineName: routine.name,
    dayName: day.name,
    startedAt: now.toISOString(),
    currentIndex: 0,
    exercises: day.exercises.map((item) => {
      const planned = { sets: item.sets, reps: item.reps, weightKg: item.weightKg };
      return {
        key: item.id,
        routineExerciseId: item.id,
        exerciseId: item.exerciseId,
        exerciseName: exercisesById.get(item.exerciseId)?.name ?? "Ejercicio",
        replacedExerciseId: null,
        planned,
        sets: plannedSets(planned, item.weightKg),
      };
    }),
  };
}

function changeExercise(
  workout: ActiveWorkout,
  index: number,
  change: (exercise: DraftExercise) => DraftExercise,
): ActiveWorkout {
  return {
    ...workout,
    exercises: workout.exercises.map((exercise, current) =>
      current === index ? change(exercise) : exercise,
    ),
  };
}

export function updateSet(
  workout: ActiveWorkout,
  exerciseIndex: number,
  setIndex: number,
  patch: Partial<Pick<DraftSet, "weight" | "reps">>,
): ActiveWorkout {
  return changeExercise(workout, exerciseIndex, (exercise) => ({
    ...exercise,
    sets: exercise.sets.map((set, current) => {
      if (current !== setIndex) {
        return set;
      }
      const next = { ...set, ...patch };
      // A done set that becomes invalid is unmarked (it would not count anyway).
      return next.doneAt && !canMarkDone(next) ? { ...next, doneAt: null } : next;
    }),
  }));
}

/** ✓: marks the set (noting the time, draft only) or unmarks it. */
export function toggleSetDone(
  workout: ActiveWorkout,
  exerciseIndex: number,
  setIndex: number,
  now: Date,
): ActiveWorkout {
  return changeExercise(workout, exerciseIndex, (exercise) => ({
    ...exercise,
    sets: exercise.sets.map((set, current) => {
      if (current !== setIndex) {
        return set;
      }
      if (set.doneAt) {
        return { ...set, doneAt: null };
      }
      return canMarkDone(set) ? { ...set, doneAt: now.toISOString() } : set;
    }),
  }));
}

/** "Añadir serie": a copy of the last one (not done), up to 20. */
export function addSet(workout: ActiveWorkout, exerciseIndex: number): ActiveWorkout {
  return changeExercise(workout, exerciseIndex, (exercise) => {
    if (exercise.sets.length >= MAX_SETS) {
      return exercise;
    }
    const last = exercise.sets[exercise.sets.length - 1];
    const set: DraftSet = last
      ? { weight: last.weight, reps: last.reps, doneAt: null }
      : {
          weight: weightText(exercise.planned.weightKg),
          reps: String(exercise.planned.reps),
          doneAt: null,
        };
    return { ...exercise, sets: [...exercise.sets, set] };
  });
}

/** "Quitar la última": always keeps one set. */
export function removeLastSet(workout: ActiveWorkout, exerciseIndex: number): ActiveWorkout {
  return changeExercise(workout, exerciseIndex, (exercise) =>
    exercise.sets.length <= 1 ? exercise : { ...exercise, sets: exercise.sets.slice(0, -1) },
  );
}

export function goToExercise(workout: ActiveWorkout, index: number): ActiveWorkout {
  const last = Math.max(0, workout.exercises.length - 1);
  return { ...workout, currentIndex: Math.min(last, Math.max(0, index)) };
}

/**
 * "Hacer un ejercicio diferente" (HU-105): same position, same planned sets and
 * reps, the new exercise's last weight (or empty). Sets already done of the
 * previous one are dropped (the page asks first).
 */
export function replaceExercise(
  workout: ActiveWorkout,
  exerciseIndex: number,
  replacement: Pick<GymExercise, "id" | "name">,
  lastWeightKg: number | null,
): ActiveWorkout {
  return changeExercise(workout, exerciseIndex, (exercise) => {
    const original = exercise.replacedExerciseId ?? exercise.exerciseId;
    const planned = { ...exercise.planned, weightKg: lastWeightKg };
    return {
      ...exercise,
      exerciseId: replacement.id,
      exerciseName: replacement.name,
      replacedExerciseId: replacement.id === original ? null : original,
      planned,
      sets: plannedSets(planned, lastWeightKg),
    };
  });
}

export function doneSets(exercise: Pick<DraftExercise, "sets">): DraftSet[] {
  return exercise.sets.filter((set) => set.doneAt !== null && canMarkDone(set));
}

export type ExerciseStatus = "pending" | "incomplete" | "complete";

export const exerciseStatusLabels: Record<ExerciseStatus, string> = {
  pending: "Pendiente",
  incomplete: "Incompleto",
  complete: "Completo",
};

/** Done sets against planned: none → pending; fewer → incomplete; else complete. */
export function exerciseStatus(done: number, planned: number): ExerciseStatus {
  if (done === 0) {
    return "pending";
  }
  return done < planned ? "incomplete" : "complete";
}

export function draftExerciseStatus(exercise: DraftExercise): ExerciseStatus {
  return exerciseStatus(doneSets(exercise).length, exercise.planned.sets);
}

/** How it ended, suggested from all sets done against all planned. */
export function suggestedCompletion(exercises: { planned: number; done: number }[]): Completion {
  const planned = exercises.reduce((total, exercise) => total + exercise.planned, 0);
  const done = exercises.reduce((total, exercise) => total + exercise.done, 0);
  if (done === planned) {
    return "complete";
  }
  return done < planned ? "partial" : "exceeded";
}

export function draftCompletion(workout: ActiveWorkout): Completion {
  return suggestedCompletion(
    workout.exercises.map((exercise) => ({
      planned: exercise.planned.sets,
      done: doneSets(exercise).length,
    })),
  );
}

export interface ProposedDuration {
  minutes: number;
  /** More than 3 h since the last set: proposed up to that set (DG-7). */
  forgotten: boolean;
}

function clampMinutes(ms: number): number {
  return Math.min(1440, Math.max(1, Math.round(ms / 60_000)));
}

/** Now − start; or last set − start when it was left open for over 3 h (DG-7). */
export function proposedDuration(workout: ActiveWorkout, now: Date): ProposedDuration {
  const start = new Date(workout.startedAt).getTime();
  const lastDone = workout.exercises
    .flatMap((exercise) => exercise.sets)
    .map((set) => (set.doneAt ? new Date(set.doneAt).getTime() : null))
    .filter((time): time is number => time !== null)
    .reduce<number | null>(
      (latest, time) => (latest === null || time > latest ? time : latest),
      null,
    );
  if (lastDone !== null && now.getTime() - lastDone > FORGOTTEN_AFTER_MS) {
    return { minutes: clampMinutes(lastDone - start), forgotten: true };
  }
  return { minutes: clampMinutes(now.getTime() - start), forgotten: false };
}

function toDoneSet(set: DraftSet): DoneSet {
  return { weightKg: parseDecimal(set.weight) ?? 0, reps: parseDecimal(set.reps) ?? 0 };
}

/** The exercises as stored in the finished workout: only the sets marked as done. */
export function finishedExercises(workout: ActiveWorkout): WorkoutExercise[] {
  return workout.exercises.map((exercise) => ({
    exerciseId: exercise.exerciseId,
    exerciseName: exercise.exerciseName,
    replacedExerciseId: exercise.replacedExerciseId,
    planned: exercise.planned,
    sets: doneSets(exercise).map(toDoneSet),
  }));
}

/** Sets of a finished workout as editable values (HU-109). */
export function editableSets(sets: DoneSet[]): DraftSet[] {
  return sets.map((set) => ({
    weight: weightText(set.weightKg),
    reps: String(set.reps),
    doneAt: null,
  }));
}

/** Edited sets back to done sets; null when any value is not valid. */
export function parseEditedSets(sets: DraftSet[]): DoneSet[] | null {
  return sets.every(canMarkDone) ? sets.map(toDoneSet) : null;
}

export interface WorkoutSummary {
  exercises: number;
  doneSets: number;
  plannedSets: number;
}

export function workoutSummary(workout: ActiveWorkout): WorkoutSummary {
  return {
    exercises: workout.exercises.filter((exercise) => doneSets(exercise).length > 0).length,
    doneSets: workout.exercises.reduce((total, exercise) => total + doneSets(exercise).length, 0),
    plannedSets: workout.exercises.reduce((total, exercise) => total + exercise.planned.sets, 0),
  };
}

/**
 * DG-6: heaviest weight done per routine exercise when it beats the routine's
 * (only exercises still in the routine and not replaced). Empty = nothing to offer.
 */
export function routineWeightUpdates(
  workout: ActiveWorkout,
  routine: GymRoutine | undefined,
): Map<string, number> {
  const updates = new Map<string, number>();
  const day = routine?.days.find((candidate) => candidate.id === workout.dayId);
  if (!day) {
    return updates;
  }
  for (const exercise of workout.exercises) {
    const item = day.exercises.find((candidate) => candidate.id === exercise.routineExerciseId);
    if (!item || item.exerciseId !== exercise.exerciseId) {
      continue;
    }
    const heaviest = Math.max(...doneSets(exercise).map((set) => toDoneSet(set).weightKg), 0);
    if (heaviest > (item.weightKg ?? 0)) {
      updates.set(item.id, heaviest);
    }
  }
  return updates;
}

/** "25:13" or "1:05:09". */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

/** "lunes 18:05" (start of a workout left open). */
export function formatStart(startedAt: string): string {
  const date = new Date(startedAt);
  const weekday = date.toLocaleDateString("es-ES", { weekday: "long" });
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${weekday} ${hours}:${minutes}`;
}

export async function loadActiveWorkout(db: LocalDb): Promise<ActiveWorkout | null> {
  return (await db.activeWorkout.get(ACTIVE_WORKOUT_ID)) ?? null;
}

/** Saved on every change (device only: no sync queue, no request). */
export async function saveActiveWorkout(db: LocalDb, workout: ActiveWorkout): Promise<void> {
  await db.activeWorkout.put(workout);
}

export async function discardActiveWorkout(db: LocalDb): Promise<void> {
  await db.activeWorkout.delete(ACTIVE_WORKOUT_ID);
}

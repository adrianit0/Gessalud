// @vitest-environment node
import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocalDb } from "@/features/diary/local-db";
import { SYNC_ORDER } from "@/features/diary/sync";
import {
  loadActiveWorkout,
  saveActiveWorkout,
  startWorkout,
  toggleSetDone,
} from "@/features/gym/active-workout";
import type { GymExercise } from "@/features/gym/api";
import {
  applyWeights,
  changeRoutineDays,
  createGymExercise,
  createRoutine,
  deleteRoutine,
  deleteWorkout,
  DuplicateExerciseError,
  linkActivityLog,
  mapDay,
  moveItem,
  moveRoutine,
  newRoutineExercise,
  replaceInRoutine,
  restoreRoutine,
  restoreWorkout,
  saveFinishedWorkout,
  setPlanned,
  sortRoutines,
  updateGymExercise,
  updateWorkout,
} from "@/features/gym/repository";
import { exerciseSchema, finishSchema, plannedSchema } from "@/features/gym/schemas";

// Only the local database is exercised here; no Supabase client needed.
vi.mock("@/lib/supabase", () => ({ supabase: {} }));

const dbs: LocalDb[] = [];
function freshDb(): LocalDb {
  const db = new LocalDb(`test-${Math.random().toString(36).slice(2)}`);
  dbs.push(db);
  return db;
}

afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()));
});

const globalBench: GymExercise = {
  id: "bench",
  userId: null,
  name: "Press de banca con barra",
  primaryMuscles: ["chest"],
  secondaryMuscles: ["triceps"],
  equipment: "barbell",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  deletedAt: null,
  syncedAt: "2026-12-01T00:00:00.000Z",
};

async function queued(db: LocalDb, table: string): Promise<string[]> {
  return (await db.syncQueue.where("table").equals(table).toArray()).map((marker) => marker.key);
}

describe("sync order (ADR-010)", () => {
  it("syncs the gym after the activity logs and before saved meals", () => {
    const index = (table: (typeof SYNC_ORDER)[number]) => SYNC_ORDER.indexOf(table);
    expect(index("gymExercises")).toBeGreaterThan(index("activityLogs"));
    expect(index("gymRoutines")).toBeGreaterThan(index("gymExercises"));
    expect(index("gymWorkouts")).toBeGreaterThan(index("gymRoutines"));
    expect(index("savedMeals")).toBeGreaterThan(index("gymWorkouts"));
    expect(SYNC_ORDER).toHaveLength(12);
  });
});

describe("own exercises", () => {
  it("creates them locally and pending; refuses a repeated name (also a global one)", async () => {
    const db = freshDb();
    await db.gymExercises.put(globalBench);
    const input = exerciseSchema.parse({
      name: "  Remo Pendlay ",
      primaryMuscles: ["back"],
      secondaryMuscles: ["back", "biceps"],
      equipment: "barbell",
    });
    const own = await createGymExercise(db, "user-1", input);
    expect(own).toMatchObject({
      userId: "user-1",
      name: "Remo Pendlay",
      secondaryMuscles: ["biceps"],
      deletedAt: null,
    });
    expect(await queued(db, "gymExercises")).toEqual([own.id]);
    await expect(
      createGymExercise(db, "user-1", { ...input, name: "remo pendlay" }),
    ).rejects.toBeInstanceOf(DuplicateExerciseError);
    await expect(
      createGymExercise(db, "user-1", { ...input, name: "PRESS DE BANCA CON BARRA" }),
    ).rejects.toBeInstanceOf(DuplicateExerciseError);
    await expect(updateGymExercise(db, "bench", { ...input, name: "Otro nombre" })).rejects.toThrow(
      "propios",
    );
  });

  it("validates muscles and equipment", () => {
    expect(
      exerciseSchema.safeParse({
        name: "X",
        primaryMuscles: [],
        secondaryMuscles: [],
        equipment: "",
      }).success,
    ).toBe(false);
    expect(
      exerciseSchema.parse({
        name: "X",
        primaryMuscles: ["abs"],
        secondaryMuscles: [],
        equipment: "",
      }).equipment,
    ).toBeNull();
  });
});

describe("routines (HU-100, HU-101)", () => {
  it("a new routine comes last with an empty «Día 1»", async () => {
    const db = freshDb();
    const first = await createRoutine(db, "Torso / pierna");
    const second = await createRoutine(db, "Full body");
    expect(first.days).toEqual([{ id: expect.any(String), name: "Día 1", exercises: [] }]);
    expect(second.position).toBe(first.position + 1);
    expect(await queued(db, "gymRoutines")).toHaveLength(2);
  });

  it("reorders, edits days and exercises, deletes and restores", async () => {
    const db = freshDb();
    const a = await createRoutine(db, "A");
    const b = await createRoutine(db, "B");
    await moveRoutine(db, b.id, -1);
    expect(sortRoutines(await db.gymRoutines.toArray()).map((item) => item.name)).toEqual([
      "B",
      "A",
    ]);

    const dayId = a.days[0].id;
    const item = newRoutineExercise("bench");
    await changeRoutineDays(db, a.id, (days) =>
      mapDay(days, dayId, (day) => ({ ...day, exercises: [...day.exercises, item] })),
    );
    const planned = plannedSchema.parse({ sets: "4", reps: "8", weightKg: "42,5" });
    const edited = await changeRoutineDays(db, a.id, (days) =>
      setPlanned(days, dayId, item.id, planned),
    );
    expect(edited.days[0].exercises[0]).toMatchObject({
      exerciseId: "bench",
      sets: 4,
      reps: 8,
      weightKg: 42.5,
    });

    await deleteRoutine(db, a.id);
    expect(sortRoutines(await db.gymRoutines.toArray()).map((item) => item.name)).toEqual(["B"]);
    await restoreRoutine(db, a.id);
    expect(sortRoutines(await db.gymRoutines.toArray())).toHaveLength(2);
  });

  it("moves items, replaces an exercise and applies today's weights", () => {
    expect(moveItem([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
    const days = [
      {
        id: "d1",
        name: "Día A",
        exercises: [{ id: "i1", exerciseId: "bench", sets: 3, reps: 10, weightKg: 40 }],
      },
    ];
    expect(replaceInRoutine(days, "i1", "db-bench", 18)[0].exercises[0]).toMatchObject({
      exerciseId: "db-bench",
      sets: 3,
      weightKg: 18,
    });
    expect(applyWeights(days, new Map([["i1", 45]]))[0].exercises[0].weightKg).toBe(45);
  });

  it("validates the plan: sets 1–20, reps 1–100, weight 0–500 or empty", () => {
    expect(plannedSchema.safeParse({ sets: "21", reps: "10", weightKg: "" }).success).toBe(false);
    expect(plannedSchema.safeParse({ sets: "3", reps: "0", weightKg: "" }).success).toBe(false);
    expect(plannedSchema.safeParse({ sets: "3", reps: "10", weightKg: "501" }).success).toBe(false);
    expect(plannedSchema.parse({ sets: "3", reps: "10", weightKg: "" }).weightKg).toBeNull();
  });
});

describe("workouts (DG-2, DG-3, HU-107..HU-109)", () => {
  async function draftIn(db: LocalDb) {
    const routine = await createRoutine(db, "Torso");
    const withExercise = await changeRoutineDays(db, routine.id, (days) =>
      mapDay(days, days[0].id, (day) => ({
        ...day,
        exercises: [{ id: "i1", exerciseId: "bench", sets: 2, reps: 10, weightKg: 40 }],
      })),
    );
    await db.syncQueue.clear();
    const start = new Date("2026-12-21T18:00:00");
    const draft = toggleSetDone(
      startWorkout(
        withExercise,
        withExercise.days[0],
        new Map([["bench", globalBench]]),
        "w1",
        start,
      ),
      0,
      0,
      new Date("2026-12-21T18:05:00"),
    );
    return draft;
  }

  it("the draft lives only on the device: never in the sync queue", async () => {
    const db = freshDb();
    const draft = await draftIn(db);
    await saveActiveWorkout(db, draft);
    expect(await loadActiveWorkout(db)).toMatchObject({ workoutId: "w1" });
    expect(await db.syncQueue.count()).toBe(0);

    // "Close and reopen the app": a new handle on the same local database.
    const reopened = new LocalDb(db.name);
    expect((await loadActiveWorkout(reopened))?.exercises[0].sets[0].doneAt).not.toBeNull();
    reopened.close();
  });

  it("finishing stores day + duration (no times), only done sets, and removes the draft", async () => {
    const db = freshDb();
    const draft = await draftIn(db);
    await saveActiveWorkout(db, draft);
    const details = finishSchema.parse({ performedOn: "2026-12-21", durationMinutes: "55" });
    const workout = await saveFinishedWorkout(db, draft, details);
    expect(workout).toMatchObject({
      id: "w1",
      routineName: "Torso",
      dayName: "Día 1",
      performedOn: "2026-12-21",
      durationMinutes: 55,
      activityLogId: null,
      exercises: [
        {
          exerciseId: "bench",
          exerciseName: "Press de banca con barra",
          planned: { sets: 2, reps: 10, weightKg: 40 },
          sets: [{ weightKg: 40, reps: 10 }],
        },
      ],
    });
    expect(Object.keys(workout)).not.toContain("startedAt");
    expect(await loadActiveWorkout(db)).toBeNull();
    expect(await queued(db, "gymWorkouts")).toEqual(["w1"]);
  });

  it("links the activity log, edits, deletes and restores", async () => {
    const db = freshDb();
    const workout = await saveFinishedWorkout(db, await draftIn(db), {
      performedOn: "2026-12-21",
      durationMinutes: 55,
    });
    expect((await linkActivityLog(db, workout.id, "log-1")).activityLogId).toBe("log-1");
    const edited = await updateWorkout(db, workout.id, {
      performedOn: "2026-12-20",
      durationMinutes: 50,
      exercises: [{ ...workout.exercises[0], sets: [{ weightKg: 42.5, reps: 9 }] }],
    });
    expect(edited).toMatchObject({ performedOn: "2026-12-20", durationMinutes: 50 });
    expect(edited.updatedAt > workout.updatedAt).toBe(true);
    expect((await deleteWorkout(db, workout.id)).deletedAt).not.toBeNull();
    expect((await restoreWorkout(db, workout.id)).deletedAt).toBeNull();
  });

  it("refuses a future day and durations out of 1–1440", () => {
    expect(
      finishSchema.safeParse({ performedOn: "2999-01-01", durationMinutes: "60" }).success,
    ).toBe(false);
    expect(
      finishSchema.safeParse({ performedOn: "2026-12-01", durationMinutes: "0" }).success,
    ).toBe(false);
    expect(
      finishSchema.safeParse({ performedOn: "2026-12-01", durationMinutes: "1441" }).success,
    ).toBe(false);
  });
});

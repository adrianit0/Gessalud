import { describe, expect, it } from "vitest";
import type { ActivityLog, ActivityType } from "@/features/activity/api";
import type { GymExercise, GymRoutine, GymWorkout, WorkoutExercise } from "@/features/gym/api";
import {
  bestSet,
  exerciseHistory,
  formatLastTime,
  lastTime,
  lastWeight,
  plannedText,
} from "@/features/gym/history";
import {
  filterExercises,
  isRegistered,
  suggestActivityType,
  suggestDayId,
  suggestRoutineId,
  workoutCalories,
} from "@/features/gym/selection";

function done(exerciseId: string, sets: [number, number][], replaced: string | null = null) {
  return {
    exerciseId,
    exerciseName: exerciseId,
    replacedExerciseId: replaced,
    planned: { sets: 3, reps: 10, weightKg: 40 },
    sets: sets.map(([weightKg, reps]) => ({ weightKg, reps })),
  } satisfies WorkoutExercise;
}

function workout(overrides: Partial<GymWorkout> & Pick<GymWorkout, "id">): GymWorkout {
  return {
    routineId: "r1",
    dayId: "d1",
    routineName: "Torso",
    dayName: "Día A",
    performedOn: "2026-12-10",
    durationMinutes: 60,
    exercises: [],
    activityLogId: null,
    createdAt: "2026-12-10T19:00:00.000Z",
    updatedAt: "2026-12-10T19:00:00.000Z",
    deletedAt: null,
    syncedAt: null,
    ...overrides,
  };
}

describe("exercise history (HU-106)", () => {
  const workouts = [
    workout({ id: "a", performedOn: "2026-12-05", exercises: [done("bench", [[37.5, 10]])] }),
    workout({
      id: "b",
      performedOn: "2026-12-12",
      exercises: [
        done("bench", [
          [40, 10],
          [40, 9],
          [40, 8],
        ]),
      ],
    }),
    // Entered by replacement.
    workout({
      id: "c",
      performedOn: "2026-12-08",
      exercises: [done("bench", [[35, 12]], "db-bench")],
    }),
    // Deleted or without sets: never counted.
    workout({
      id: "d",
      performedOn: "2026-12-14",
      exercises: [done("bench", [[60, 5]])],
      deletedAt: "2026-12-15T00:00:00.000Z",
    }),
    workout({ id: "e", performedOn: "2026-12-13", exercises: [done("bench", [])] }),
  ];

  it("lists every live workout with sets, newest first, replacements included", () => {
    const entries = exerciseHistory(workouts, "bench");
    expect(entries.map((entry) => entry.workoutId)).toEqual(["b", "c", "a"]);
    expect(entries[1]).toMatchObject({ replaced: true, best: { weightKg: 35, reps: 12 } });
  });

  it("orders workouts of the same day by creation", () => {
    const sameDay = [
      workout({
        id: "x",
        createdAt: "2026-12-10T09:00:00.000Z",
        exercises: [done("row", [[50, 8]])],
      }),
      workout({
        id: "y",
        createdAt: "2026-12-10T20:00:00.000Z",
        exercises: [done("row", [[55, 8]])],
      }),
    ];
    expect(lastTime(sameDay, "row")?.workoutId).toBe("y");
  });

  it("gives the last time and its weight", () => {
    const last = lastTime(workouts, "bench");
    expect(last?.workoutId).toBe("b");
    expect(formatLastTime(last!)).toBe("12 dic · 40×10 · 40×9 · 40×8");
    expect(lastWeight(workouts, "bench")).toBe(40);
    expect(lastTime(workouts, "squat")).toBeNull();
    expect(lastWeight(workouts, "squat")).toBeNull();
  });

  it("best set: heaviest, then more repetitions", () => {
    expect(
      bestSet([
        { weightKg: 40, reps: 8 },
        { weightKg: 42.5, reps: 5 },
        { weightKg: 42.5, reps: 6 },
      ]),
    ).toEqual({ weightKg: 42.5, reps: 6 });
    expect(bestSet([])).toBeNull();
  });

  it("formats the plan and bodyweight", () => {
    expect(plannedText({ sets: 3, reps: 10, weightKg: 42.5 })).toBe("3 × 10 · 42,5 kg");
    expect(plannedText({ sets: 3, reps: 12, weightKg: 0 })).toBe("3 × 12 · peso corporal");
    expect(plannedText({ sets: 4, reps: 8, weightKg: null })).toBe("4 × 8");
    expect(
      formatLastTime({ ...lastTime(workouts, "bench")!, sets: [{ weightKg: 0, reps: 15 }] }),
    ).toBe("12 dic · PC×15");
  });
});

function routine(id: string, dayIds: string[], position = 0): GymRoutine {
  return {
    id,
    name: id,
    position,
    days: dayIds.map((dayId) => ({ id: dayId, name: dayId, exercises: [] })),
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    deletedAt: null,
    syncedAt: null,
  };
}

describe("suggestions to start (HU-102)", () => {
  const routines = [routine("r1", ["d1", "d2", "d3"]), routine("r2", ["e1"], 1)];

  it("preselects the routine of the last workout, or the first one", () => {
    expect(suggestRoutineId(routines, [])).toBe("r1");
    expect(suggestRoutineId(routines, [workout({ id: "w", routineId: "r2", dayId: "e1" })])).toBe(
      "r2",
    );
    // A deleted routine is skipped.
    expect(suggestRoutineId(routines, [workout({ id: "w", routineId: "gone", dayId: "x" })])).toBe(
      "r1",
    );
  });

  it("suggests the day after the last one done, circularly", () => {
    expect(suggestDayId(routines[0], [])).toBe("d1");
    expect(suggestDayId(routines[0], [workout({ id: "w", dayId: "d1" })])).toBe("d2");
    expect(
      suggestDayId(routines[0], [
        workout({ id: "w1", dayId: "d2", performedOn: "2026-12-10" }),
        workout({ id: "w2", dayId: "d3", performedOn: "2026-12-12" }),
      ]),
    ).toBe("d1");
    expect(suggestDayId(routines[0], [workout({ id: "w", dayId: "removed" })])).toBe("d1");
    expect(suggestDayId(routine("empty", []), [])).toBeNull();
  });
});

function type(overrides: Partial<ActivityType> & Pick<ActivityType, "id" | "name">): ActivityType {
  return {
    userId: null,
    durationMinutes: null,
    calories: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    deletedAt: null,
    syncedAt: null,
    ...overrides,
  };
}

function log(id: string, activityTypeId: string, deletedAt: string | null = null): ActivityLog {
  return {
    id,
    activityTypeId,
    performedAt: "2026-12-10T11:00:00.000Z",
    completion: "complete",
    quality: null,
    note: null,
    durationMinutes: 60,
    calories: 300,
    createdAt: "2026-12-10T19:00:00.000Z",
    updatedAt: "2026-12-10T19:00:00.000Z",
    deletedAt,
    syncedAt: null,
  };
}

describe("activity type and kcal to log in Deporte (DG-4, DG-5)", () => {
  const globalGym = type({ id: "g", name: "Gimnasio" });
  const ownGym = type({
    id: "own",
    name: "Gym fuerza",
    userId: "u1",
    durationMinutes: 60,
    calories: 400,
  });
  const other = type({
    id: "pad",
    name: "Pádel",
    userId: "u1",
    durationMinutes: 90,
    calories: 600,
  });

  it("uses the global «Gimnasio» without own gym types", () => {
    expect(suggestActivityType([globalGym, other], [], [])?.id).toBe("g");
  });

  it("prefers an own gym type and scales its kcal to the minutes", () => {
    const chosen = suggestActivityType([globalGym, ownGym, other], [], []);
    expect(chosen?.id).toBe("own");
    expect(workoutCalories(chosen, 45)).toBe(300);
    expect(workoutCalories(globalGym, 45)).toBeNull();
  });

  it("preselects the type used for the last workout logged", () => {
    const logs = [log("l1", "pad")];
    const workouts = [workout({ id: "w", activityLogId: "l1" })];
    expect(suggestActivityType([globalGym, ownGym, other], logs, workouts)?.id).toBe("pad");
  });

  it("a deleted activity log means not registered", () => {
    const logs = new Map([
      ["l1", log("l1", "g")],
      ["l2", log("l2", "g", "2026-12-11T00:00:00.000Z")],
    ]);
    expect(isRegistered({ activityLogId: "l1" }, logs)).toBe(true);
    expect(isRegistered({ activityLogId: "l2" }, logs)).toBe(false);
    expect(isRegistered({ activityLogId: "missing" }, logs)).toBe(false);
    expect(isRegistered({ activityLogId: null }, logs)).toBe(false);
  });
});

describe("exercise filter", () => {
  function exercise(overrides: Partial<GymExercise> & Pick<GymExercise, "id" | "name">) {
    return {
      userId: null,
      primaryMuscles: ["chest"],
      secondaryMuscles: [],
      equipment: "barbell",
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
      deletedAt: null,
      syncedAt: null,
      ...overrides,
    } satisfies GymExercise;
  }
  const exercises: GymExercise[] = [
    exercise({ id: "1", name: "Press de banca con barra" }),
    exercise({ id: "2", name: "Aperturas con mancuernas", equipment: "dumbbell" }),
    exercise({
      id: "3",
      name: "Fondos en paralelas",
      primaryMuscles: ["chest", "triceps"],
      equipment: "bodyweight",
    }),
    exercise({ id: "4", name: "Curl con barra", primaryMuscles: ["biceps"] }),
    exercise({ id: "5", name: "Press viejo", deletedAt: "2026-12-02T00:00:00.000Z" }),
  ];

  it("filters by primary muscle, equipment and name (accents ignored), live only", () => {
    const ids = (filter: Parameters<typeof filterExercises>[1]) =>
      filterExercises(exercises, filter).map((item) => item.id);
    expect(ids({ query: "", muscles: ["chest"], equipment: null })).toEqual(["2", "3", "1"]);
    expect(ids({ query: "", muscles: ["triceps"], equipment: null })).toEqual(["3"]);
    expect(ids({ query: "", muscles: ["chest"], equipment: "dumbbell" })).toEqual(["2"]);
    expect(ids({ query: "PRÉSS", muscles: [], equipment: null })).toEqual(["1"]);
    expect(ids({ query: "", muscles: [], equipment: null })).toHaveLength(4);
  });
});

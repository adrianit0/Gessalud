import { describe, expect, it } from "vitest";
import {
  addSet,
  canMarkDone,
  draftCompletion,
  draftExerciseStatus,
  editableSets,
  finishedExercises,
  formatElapsed,
  goToExercise,
  parseDecimal,
  parseEditedSets,
  proposedDuration,
  removeLastSet,
  replaceExercise,
  routineWeightUpdates,
  startWorkout,
  stepReps,
  stepWeight,
  suggestedCompletion,
  toggleSetDone,
  updateSet,
  workoutSummary,
  type ActiveWorkout,
} from "@/features/gym/active-workout";
import type { GymExercise, GymRoutine } from "@/features/gym/api";

function exercise(id: string, name: string): GymExercise {
  return {
    id,
    userId: null,
    name,
    primaryMuscles: ["chest"],
    secondaryMuscles: [],
    equipment: "barbell",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    deletedAt: null,
    syncedAt: null,
  };
}

const catalog = new Map([
  ["bench", exercise("bench", "Press de banca con barra")],
  ["fly", exercise("fly", "Aperturas con mancuernas")],
]);

const routine: GymRoutine = {
  id: "r1",
  name: "Torso",
  position: 0,
  days: [
    {
      id: "d1",
      name: "Día A",
      exercises: [
        { id: "i1", exerciseId: "bench", sets: 3, reps: 10, weightKg: 40 },
        { id: "i2", exerciseId: "fly", sets: 2, reps: 12, weightKg: null },
      ],
    },
  ],
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  deletedAt: null,
  syncedAt: null,
};

const start = new Date("2026-12-21T18:00:00");

function started(): ActiveWorkout {
  return startWorkout(routine, routine.days[0], catalog, "w1", start);
}

function at(minutes: number): Date {
  return new Date(start.getTime() + minutes * 60_000);
}

/** Marks every set of an exercise as done at the given minute. */
function doAll(workout: ActiveWorkout, index: number, minute: number): ActiveWorkout {
  return workout.exercises[index].sets.reduce(
    (current, _set, setIndex) => toggleSetDone(current, index, setIndex, at(minute)),
    workout,
  );
}

describe("values typed in the gym", () => {
  it("accepts decimal comma or point, empty as null and rejects the rest", () => {
    expect(parseDecimal("42,5")).toBe(42.5);
    expect(parseDecimal("42.5")).toBe(42.5);
    expect(parseDecimal(" ")).toBeNull();
    expect(parseDecimal("4x")).toBeNaN();
  });

  it("steps the weight by 2,5 kg within 0–500 and the reps by 1 within 1–100", () => {
    expect(stepWeight("40", 1)).toBe("42,5");
    expect(stepWeight("", 1)).toBe("2,5");
    expect(stepWeight("1", -1)).toBe("0");
    expect(stepWeight("499", 1)).toBe("500");
    expect(stepReps("10", -1)).toBe("9");
    expect(stepReps("1", -1)).toBe("1");
    expect(stepReps("100", 1)).toBe("100");
  });

  it("only lets a set be marked with valid values (empty weight = bodyweight)", () => {
    expect(canMarkDone({ weight: "", reps: "10", doneAt: null })).toBe(true);
    expect(canMarkDone({ weight: "40", reps: "", doneAt: null })).toBe(false);
    expect(canMarkDone({ weight: "600", reps: "10", doneAt: null })).toBe(false);
    expect(canMarkDone({ weight: "40", reps: "8,5", doneAt: null })).toBe(false);
  });
});

describe("starting a workout", () => {
  it("copies the day's plan with the routine's values (DG-6) and opens the first exercise", () => {
    const workout = started();
    expect(workout).toMatchObject({
      id: "current",
      workoutId: "w1",
      routineName: "Torso",
      dayName: "Día A",
      startedAt: start.toISOString(),
      currentIndex: 0,
    });
    expect(workout.exercises[0]).toMatchObject({
      exerciseName: "Press de banca con barra",
      routineExerciseId: "i1",
      planned: { sets: 3, reps: 10, weightKg: 40 },
    });
    expect(workout.exercises[0].sets).toEqual([
      { weight: "40", reps: "10", doneAt: null },
      { weight: "40", reps: "10", doneAt: null },
      { weight: "40", reps: "10", doneAt: null },
    ]);
    expect(workout.exercises[1].sets[0]).toEqual({ weight: "", reps: "12", doneAt: null });
  });
});

describe("sets", () => {
  it("✓ notes the time; tapping again unmarks; editing a done set keeps it while valid", () => {
    let workout = toggleSetDone(started(), 0, 0, at(5));
    expect(workout.exercises[0].sets[0].doneAt).toBe(at(5).toISOString());
    workout = updateSet(workout, 0, 0, { reps: "9" });
    expect(workout.exercises[0].sets[0]).toMatchObject({ reps: "9", doneAt: at(5).toISOString() });
    workout = updateSet(workout, 0, 0, { reps: "" });
    expect(workout.exercises[0].sets[0].doneAt).toBeNull();
    workout = toggleSetDone(updateSet(workout, 0, 0, { reps: "9" }), 0, 0, at(6));
    workout = toggleSetDone(workout, 0, 0, at(7));
    expect(workout.exercises[0].sets[0].doneAt).toBeNull();
  });

  it("adds a copy of the last set and removes the last one, keeping at least one", () => {
    let workout = updateSet(started(), 0, 2, { weight: "45" });
    workout = addSet(workout, 0);
    expect(workout.exercises[0].sets).toHaveLength(4);
    expect(workout.exercises[0].sets[3]).toEqual({ weight: "45", reps: "10", doneAt: null });
    workout = [1, 2, 3, 4].reduce((current) => removeLastSet(current, 0), workout);
    expect(workout.exercises[0].sets).toHaveLength(1);
  });

  it("moves between exercises within the list", () => {
    expect(goToExercise(started(), 1).currentIndex).toBe(1);
    expect(goToExercise(started(), 5).currentIndex).toBe(1);
    expect(goToExercise(started(), -1).currentIndex).toBe(0);
  });
});

describe("status and how it ended", () => {
  it("pending → incomplete → complete against the planned sets", () => {
    let workout = started();
    expect(draftExerciseStatus(workout.exercises[0])).toBe("pending");
    workout = toggleSetDone(workout, 0, 0, at(3));
    expect(draftExerciseStatus(workout.exercises[0])).toBe("incomplete");
    workout = doAll(started(), 0, 10);
    expect(draftExerciseStatus(workout.exercises[0])).toBe("complete");
  });

  it("suggests Completo, Parcial or Excedido from all sets done against planned", () => {
    expect(
      suggestedCompletion([
        { planned: 3, done: 3 },
        { planned: 2, done: 2 },
      ]),
    ).toBe("complete");
    expect(
      suggestedCompletion([
        { planned: 3, done: 3 },
        { planned: 2, done: 0 },
      ]),
    ).toBe("partial");
    expect(
      suggestedCompletion([
        { planned: 3, done: 4 },
        { planned: 2, done: 2 },
      ]),
    ).toBe("exceeded");
    let workout = doAll(doAll(started(), 0, 10), 1, 20);
    expect(draftCompletion(workout)).toBe("complete");
    workout = toggleSetDone(addSet(workout, 1), 1, 2, at(25));
    expect(draftCompletion(workout)).toBe("exceeded");
  });

  it("stores only the sets marked as done", () => {
    const workout = toggleSetDone(updateSet(started(), 0, 0, { weight: "42,5" }), 0, 0, at(3));
    const exercises = finishedExercises(workout);
    expect(exercises[0]).toMatchObject({
      exerciseId: "bench",
      exerciseName: "Press de banca con barra",
      replacedExerciseId: null,
      planned: { sets: 3, reps: 10, weightKg: 40 },
      sets: [{ weightKg: 42.5, reps: 10 }],
    });
    expect(exercises[1].sets).toEqual([]);
    expect(workoutSummary(workout)).toEqual({ exercises: 1, doneSets: 1, plannedSets: 5 });
  });
});

describe("proposed duration (DG-7)", () => {
  it("is now − start, rounded to the minute", () => {
    const workout = toggleSetDone(started(), 0, 0, at(40));
    expect(proposedDuration(workout, at(62.4))).toEqual({ minutes: 62, forgotten: false });
  });

  it("is last set − start when more than 3 h passed since the last set", () => {
    const workout = toggleSetDone(toggleSetDone(started(), 0, 0, at(30)), 0, 1, at(55));
    expect(proposedDuration(workout, at(55 + 181))).toEqual({ minutes: 55, forgotten: true });
    expect(proposedDuration(workout, at(55 + 179))).toEqual({ minutes: 234, forgotten: false });
  });

  it("stays within 1–1440 minutes", () => {
    expect(proposedDuration(started(), at(0.1)).minutes).toBe(1);
    expect(proposedDuration(started(), at(3000)).minutes).toBe(1440);
  });

  it("formats the elapsed time", () => {
    expect(formatElapsed(25 * 60_000 + 13_000)).toBe("25:13");
    expect(formatElapsed(65 * 60_000 + 9_000)).toBe("1:05:09");
  });
});

describe("replacing an exercise (HU-105)", () => {
  it("keeps the position and planned sets × reps, takes the last weight and notes the original", () => {
    const replacement = exercise("db-bench", "Press de banca con mancuernas");
    const workout = replaceExercise(started(), 0, replacement, 18);
    expect(workout.exercises[0]).toMatchObject({
      key: "i1",
      routineExerciseId: "i1",
      exerciseId: "db-bench",
      exerciseName: "Press de banca con mancuernas",
      replacedExerciseId: "bench",
      planned: { sets: 3, reps: 10, weightKg: 18 },
    });
    expect(workout.exercises[0].sets).toHaveLength(3);
    expect(workout.exercises[0].sets[0]).toEqual({ weight: "18", reps: "10", doneAt: null });
    expect(workout.exercises[1].exerciseId).toBe("fly");
  });

  it("leaves the weight empty without a last time and forgets the replacement when going back", () => {
    const once = replaceExercise(started(), 0, exercise("db-bench", "Mancuernas"), null);
    expect(once.exercises[0].sets[0].weight).toBe("");
    const back = replaceExercise(once, 0, catalog.get("bench")!, 40);
    expect(back.exercises[0].replacedExerciseId).toBeNull();
  });
});

describe("updating the routine with today's weights (DG-6)", () => {
  it("offers the heaviest weight done when it beats the routine's", () => {
    let workout = updateSet(started(), 0, 1, { weight: "45" });
    workout = toggleSetDone(toggleSetDone(workout, 0, 0, at(3)), 0, 1, at(6));
    workout = toggleSetDone(updateSet(workout, 1, 0, { weight: "12" }), 1, 0, at(9));
    expect([...routineWeightUpdates(workout, routine)]).toEqual([
      ["i1", 45],
      ["i2", 12],
    ]);
  });

  it("offers nothing when not beaten, replaced or without the routine", () => {
    const done = toggleSetDone(started(), 0, 0, at(3));
    expect(routineWeightUpdates(done, routine).size).toBe(0);
    const replaced = toggleSetDone(
      replaceExercise(started(), 0, exercise("x", "Otro"), 80),
      0,
      0,
      at(3),
    );
    expect(routineWeightUpdates(replaced, routine).size).toBe(0);
    expect(routineWeightUpdates(done, undefined).size).toBe(0);
  });
});

describe("editing a finished workout (HU-109)", () => {
  it("round-trips the sets and refuses invalid values", () => {
    const sets = editableSets([
      { weightKg: 42.5, reps: 8 },
      { weightKg: 0, reps: 12 },
    ]);
    expect(sets).toEqual([
      { weight: "42,5", reps: "8", doneAt: null },
      { weight: "0", reps: "12", doneAt: null },
    ]);
    expect(parseEditedSets(sets)).toEqual([
      { weightKg: 42.5, reps: 8 },
      { weightKg: 0, reps: 12 },
    ]);
    expect(parseEditedSets([{ weight: "40", reps: "0", doneAt: null }])).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { goalFormSchema, goalFormValues } from "@/features/diary/goal-schemas";
import {
  addedExerciseKcal,
  convertTargets,
  currentTargets,
  dailyGoalsFor,
  DEFAULT_GOALS,
  DEFAULT_NUTRITION_GOALS,
  goalKcal,
  toDailyGoals,
  withPlan,
  type NutritionGoalsInput,
} from "@/features/diary/goals";
import { buildPlan, type WeightPlan } from "@/features/diary/weight-plan";

/** Fictitious plan: 90 → 80 kg in 30 weeks → 2547 kcal. */
const plan = buildPlan(
  {
    age: 30,
    sex: "male",
    heightCm: 180,
    startWeightKg: 90,
    targetWeightKg: 80,
    weeks: 30,
    activity: "moderate",
  },
  "2026-12-16",
) as WeightPlan;

const goals: NutritionGoalsInput = {
  kcal: 1800,
  macroMode: "grams",
  carbs: 200,
  fat: 60,
  protein: 120,
  exercisePercent: 50,
  plan: null,
};

describe("goals", () => {
  it("has the previous default when nothing is saved", () => {
    expect(dailyGoalsFor(null, 0)).toEqual(DEFAULT_GOALS);
    // Without saved goals every exercise kcal is added (It-9 behaviour).
    expect(addedExerciseKcal(null, 300)).toBe(300);
    expect(DEFAULT_NUTRITION_GOALS.exercisePercent).toBe(100);
  });

  it("takes the kcal only from the plan; without one, the default", () => {
    // A kcal typed by hand before It-13 is not used any more.
    expect(goalKcal(goals)).toBe(2000);
    expect(goalKcal({ ...goals, plan })).toBe(2547);
    expect(currentTargets({ ...DEFAULT_NUTRITION_GOALS, plan })).toEqual({
      kcal: 2547,
      macroMode: "percent",
      carbs: 50,
      fat: 30,
      protein: 20,
    });
  });

  it("keeps the macro shares when a plan changes the kcal", () => {
    const percent = withPlan(DEFAULT_NUTRITION_GOALS, plan);
    expect(percent).toMatchObject({ kcal: 2547, plan, carbs: 50, fat: 30, protein: 20 });
    // Grams for 2000 kcal (250 / 66,7 / 100) are scaled to 2547 kcal.
    const grams = withPlan(
      { ...DEFAULT_NUTRITION_GOALS, macroMode: "grams", carbs: 250, fat: 66.7, protein: 100 },
      plan,
    );
    expect(grams).toMatchObject({
      kcal: 2547,
      macroMode: "grams",
      carbs: 318.4,
      fat: 84.9,
      protein: 127.4,
    });
  });

  it("adds the configured share of exercise kcal, macros in proportion", () => {
    const withExercise = { ...DEFAULT_NUTRITION_GOALS, exercisePercent: 50 };
    expect(addedExerciseKcal(withExercise, 400)).toBe(200);
    expect(dailyGoalsFor(withExercise, 400)).toEqual({
      kcal: 2200,
      carbs: 275,
      fat: 73.4,
      protein: 110,
    });
    expect(addedExerciseKcal({ ...goals, exercisePercent: 0 }, 400)).toBe(0);
  });

  it("converts between grams and % keeping the goal", () => {
    const percent = convertTargets(goals, "percent");
    // 800 + 540 + 480 = 1820 kcal of macros.
    expect(percent).toEqual({
      kcal: 1800,
      macroMode: "percent",
      carbs: 44,
      fat: 29.7,
      protein: 26.4,
    });
    expect(toDailyGoals(convertTargets(DEFAULT_NUTRITION_GOALS, "grams"))).toEqual(DEFAULT_GOALS);
  });
});

describe("macros form", () => {
  it("accepts a split that adds up to 100 % and the exercise share", () => {
    const parsed = goalFormSchema(2000).safeParse(goalFormValues(DEFAULT_NUTRITION_GOALS, 80));
    expect(parsed.success && parsed.data).toEqual({
      macros: { macroMode: "percent", carbs: 50, fat: 30, protein: 20 },
      exercisePercent: 80,
    });
  });

  it("refuses percentages that do not add up to 100", () => {
    const parsed = goalFormSchema(2000).safeParse({
      macroMode: "percent",
      carbs: "50",
      fat: "30",
      protein: "30",
      exercisePercent: "100",
    });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]).toMatchObject({ path: ["macros"] });
  });

  it("accepts grams that add up to the kcal goal (± 5 %) with comma decimals", () => {
    // 200,5 × 4 + 60 × 9 + 120 × 4 = 1822 kcal.
    const parsed = goalFormSchema(1800).safeParse({
      macroMode: "grams",
      carbs: "200,5",
      fat: "60",
      protein: "120",
      exercisePercent: "100",
    });
    expect(parsed.success && parsed.data.macros).toEqual({
      macroMode: "grams",
      carbs: 200.5,
      fat: 60,
      protein: 120,
    });
  });

  it("refuses grams that set a different goal than the plan", () => {
    // 1822 kcal of macros for a 2547 kcal goal.
    const parsed = goalFormSchema(2547).safeParse({
      macroMode: "grams",
      carbs: "200,5",
      fat: "60",
      protein: "120",
      exercisePercent: "100",
    });
    expect(parsed.error?.issues.map((issue) => issue.path[0])).toEqual(["macros"]);
  });

  it("refuses invalid values", () => {
    const invalid = goalFormSchema(2000).safeParse({
      macroMode: "grams",
      carbs: "-1",
      fat: "0",
      protein: "0",
      exercisePercent: "120",
    });
    expect(invalid.error?.issues.map((issue) => issue.path[0])).toEqual([
      "carbs",
      "exercisePercent",
    ]);
  });
});

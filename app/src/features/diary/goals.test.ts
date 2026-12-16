import { describe, expect, it } from "vitest";
import { goalFormSchema, goalFormValues } from "@/features/diary/goal-schemas";
import {
  addedExerciseKcal,
  convertTargets,
  dailyGoalsFor,
  DEFAULT_GOALS,
  DEFAULT_NUTRITION_GOALS,
  isoWeekdayOf,
  targetsForDate,
  toDailyGoals,
  type NutritionGoalsInput,
} from "@/features/diary/goals";

const goals: NutritionGoalsInput = {
  kcal: 1800,
  macroMode: "grams",
  carbs: 200,
  fat: 60,
  protein: 120,
  weekdays: {
    // Saturday: more kcal, in %.
    "6": { kcal: 2400, macroMode: "percent", carbs: 50, fat: 30, protein: 20 },
  },
  exercisePercent: 50,
};

describe("goals", () => {
  it("has the previous default when nothing is saved", () => {
    expect(dailyGoalsFor(null, "2026-12-16", 0)).toEqual(DEFAULT_GOALS);
    // Without saved goals every exercise kcal is added (It-9 behaviour).
    expect(addedExerciseKcal(null, 300)).toBe(300);
    expect(DEFAULT_NUTRITION_GOALS.exercisePercent).toBe(100);
  });

  it("knows the ISO weekday of a date", () => {
    expect(isoWeekdayOf("2026-12-14")).toBe("1"); // Monday
    expect(isoWeekdayOf("2026-12-19")).toBe("6"); // Saturday
    expect(isoWeekdayOf("2026-12-20")).toBe("7"); // Sunday
  });

  it("uses the weekday's own goal and the general one on other days", () => {
    expect(targetsForDate(goals, "2026-12-19").kcal).toBe(2400);
    expect(targetsForDate(goals, "2026-12-16").kcal).toBe(1800);
    expect(dailyGoalsFor(goals, "2026-12-19", 0)).toEqual({
      kcal: 2400,
      carbs: 300,
      fat: 80,
      protein: 120,
    });
  });

  it("adds the configured share of exercise kcal, macros in proportion", () => {
    expect(addedExerciseKcal(goals, 400)).toBe(200);
    expect(dailyGoalsFor(goals, "2026-12-16", 400)).toEqual({
      kcal: 2000,
      carbs: 222.2,
      fat: 66.7,
      protein: 133.3,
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

describe("goal form", () => {
  it("accepts a split that adds up to 100 % and the exercise share", () => {
    const parsed = goalFormSchema.safeParse(goalFormValues(DEFAULT_NUTRITION_GOALS, 80));
    expect(parsed.success && parsed.data).toEqual({
      targets: { kcal: 2000, macroMode: "percent", carbs: 50, fat: 30, protein: 20 },
      exercisePercent: 80,
    });
  });

  it("refuses percentages that do not add up to 100", () => {
    const parsed = goalFormSchema.safeParse({
      kcal: "2000",
      macroMode: "percent",
      carbs: "50",
      fat: "30",
      protein: "30",
    });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]).toMatchObject({ path: ["macros"] });
  });

  it("accepts grams with comma decimals and refuses invalid values", () => {
    const parsed = goalFormSchema.safeParse({
      kcal: "1800",
      macroMode: "grams",
      carbs: "200,5",
      fat: "",
      protein: "120",
    });
    expect(parsed.success && parsed.data.targets).toEqual({
      kcal: 1800,
      macroMode: "grams",
      carbs: 200.5,
      fat: 0,
      protein: 120,
    });
    const invalid = goalFormSchema.safeParse({
      kcal: "0",
      macroMode: "grams",
      carbs: "-1",
      fat: "0",
      protein: "0",
      exercisePercent: "120",
    });
    expect(invalid.error?.issues.map((issue) => issue.path[0])).toEqual([
      "kcal",
      "carbs",
      "exercisePercent",
    ]);
  });
});

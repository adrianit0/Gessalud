import { describe, expect, it } from "vitest";
import { DEFAULT_GOALS, goalsFromPercentages } from "@/features/diary/goals";
import {
  formatGramsValue,
  formatKcalValue,
  groupByMeal,
  barSegments,
  scaleNutrients,
  sumNutrients,
  toInputValue,
} from "@/features/diary/nutrition";
import { mealValues, type DiaryEntry } from "@/features/diary/schemas";

let counter = 0;
function entry(overrides: Partial<DiaryEntry> = {}): DiaryEntry {
  counter += 1;
  return {
    id: `entry-${counter}`,
    entryDate: "2026-12-16",
    meal: "breakfast",
    foodId: null,
    recipeId: null,
    name: null,
    quantity: null,
    unit: null,
    servings: null,
    kcal: 100,
    fat: null,
    satFat: null,
    carbs: null,
    sugar: null,
    fiber: null,
    protein: null,
    salt: null,
    entryTime: null,
    note: null,
    source: "quick",
    createdAt: `2026-12-16T08:00:0${counter % 10}.000Z`,
    updatedAt: "2026-12-16T08:00:00.000Z",
    deletedAt: null,
    syncedAt: null,
    ...overrides,
  };
}

describe("sumNutrients", () => {
  it("adds every value, counting missing macros as 0 and skipping deleted entries", () => {
    const totals = sumNutrients([
      entry({ kcal: 350.4, fat: 10, carbs: 40.25, protein: 20 }),
      entry({ kcal: 120, fat: null, carbs: 30, protein: null }),
      entry({ kcal: 999, fat: 99, deletedAt: "2026-12-16T09:00:00.000Z" }),
    ]);
    expect(totals.kcal).toBeCloseTo(470.4);
    expect(totals.fat).toBe(10);
    expect(totals.carbs).toBeCloseTo(70.25);
    expect(totals.protein).toBe(20);
  });

  it("day totals equal the sum of the meal totals", () => {
    const entries = [
      entry({ meal: "breakfast", kcal: 300, fat: 5 }),
      entry({ meal: "lunch", kcal: 700, fat: 20 }),
      entry({ meal: "afternoon_snack", kcal: 150, fat: 3 }),
      entry({ meal: "dinner", kcal: 600, fat: 18 }),
      entry({ meal: "snack", kcal: 90, fat: 4 }),
    ];
    const groups = groupByMeal(entries);
    const byMeal = mealValues.map((meal) => sumNutrients(groups[meal]));
    const day = sumNutrients(entries);
    expect(byMeal.reduce((sum, totals) => sum + totals.kcal, 0)).toBe(day.kcal);
    expect(byMeal.reduce((sum, totals) => sum + totals.fat, 0)).toBe(day.fat);
    expect(day.kcal).toBe(1840);
  });
});

describe("groupByMeal", () => {
  it("returns every meal and sorts timed entries first, by time", () => {
    const late = entry({ meal: "lunch", entryTime: "14:30" });
    const untimed = entry({ meal: "lunch" });
    const early = entry({ meal: "lunch", entryTime: "13:05" });
    const groups = groupByMeal([late, untimed, early]);
    expect(Object.keys(groups)).toEqual([...mealValues]);
    expect(groups.lunch.map((item) => item.id)).toEqual([early.id, late.id, untimed.id]);
    expect(groups.dinner).toEqual([]);
  });

  it("leaves out soft-deleted entries", () => {
    const groups = groupByMeal([entry({ deletedAt: "2026-12-16T10:00:00.000Z" })]);
    expect(groups.breakfast).toEqual([]);
  });
});

describe("scaleNutrients", () => {
  it("rescales every value in proportion to the new quantity", () => {
    const base = entry({ quantity: 100, kcal: 250, fat: 10, carbs: 30, protein: 8, salt: 1.2 });
    const scaled = scaleNutrients(base, 150);
    expect(scaled.kcal).toBe(375);
    expect(scaled.fat).toBe(15);
    expect(scaled.carbs).toBe(45);
    expect(scaled.protein).toBe(12);
    expect(scaled.salt).toBe(1.8);
    expect(scaled.sugar).toBeNull();
  });

  it("keeps the values when the entry has no quantity", () => {
    const base = entry({ kcal: 250, fat: 10 });
    expect(scaleNutrients(base, 2)).toMatchObject({ kcal: 250, fat: 10 });
  });
});

describe("formatting", () => {
  it("shows kcal without decimals and grams with one decimal", () => {
    expect(formatKcalValue(1650.4)).toBe("1.650");
    expect(formatKcalValue(1650.5)).toBe("1.651");
    expect(formatKcalValue(738)).toBe("738");
    expect(formatGramsValue(49)).toBe("49,0");
    expect(formatGramsValue(12.345)).toBe("12,3");
  });

  it("turns optional numbers into editable strings with a decimal comma", () => {
    expect(toInputValue(null)).toBe("");
    expect(toInputValue(12.5)).toBe("12,5");
    expect(toInputValue(100)).toBe("100");
  });
});

describe("goals", () => {
  it("derives macro grams from the kcal goal and the split", () => {
    expect(DEFAULT_GOALS).toEqual({ kcal: 2000, carbs: 250, fat: 66.7, protein: 100 });
    expect(goalsFromPercentages(1800, { carbs: 40, fat: 30, protein: 30 })).toEqual({
      kcal: 1800,
      carbs: 180,
      fat: 60,
      protein: 135,
    });
  });

  it("splits the bar into the part up to the goal and the excess", () => {
    expect(barSegments(50, 100)).toEqual({ fill: 0.5, over: 0, excess: 0 });
    expect(barSegments(100, 100)).toEqual({ fill: 1, over: 0, excess: 0 });
    // 135 g of a 117 g goal: solid up to 117/135, striped for the 18 g excess.
    const over = barSegments(135, 117);
    expect(over.fill).toBeCloseTo(117 / 135);
    expect(over.over).toBeCloseTo(18 / 135);
    expect(over.fill + over.over).toBeCloseTo(1);
    expect(over.excess).toBe(18);
    expect(barSegments(10, 0)).toEqual({ fill: 1, over: 0, excess: 0 });
    expect(barSegments(-5, 100)).toEqual({ fill: 0, over: 0, excess: 0 });
  });
});

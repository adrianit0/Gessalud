import { describe, expect, it } from "vitest";
import type { ActivityLog } from "@/features/activity/api";
import type { NutritionGoalsInput } from "@/features/diary/goals";
import { buildReport, periodDates, periodLabel, shiftPeriod } from "@/features/diary/reports";
import type { DiaryEntry, Meal } from "@/features/diary/schemas";

let counter = 0;
function entry(
  entryDate: string,
  meal: Meal,
  kcal: number,
  extra: Partial<DiaryEntry> = {},
): DiaryEntry {
  counter += 1;
  return {
    id: `e${counter}`,
    entryDate,
    meal,
    foodId: null,
    recipeId: null,
    name: "Comida",
    quantity: null,
    unit: null,
    servings: null,
    kcal,
    fat: 10,
    satFat: null,
    carbs: 20,
    sugar: null,
    fiber: null,
    protein: 5,
    salt: null,
    entryTime: null,
    note: null,
    source: "manual",
    createdAt: `2026-12-01T00:00:${String(counter).padStart(2, "0")}.000Z`,
    updatedAt: "2026-12-01T00:00:00.000Z",
    deletedAt: null,
    syncedAt: null,
    ...extra,
  };
}

const goals: NutritionGoalsInput = {
  kcal: 2000,
  macroMode: "grams",
  carbs: 250,
  fat: 70,
  protein: 100,
  exercisePercent: 100,
  plan: null,
};

describe("periods", () => {
  it("covers Monday to Sunday and whole months", () => {
    expect(periodDates("week", "2026-12-16")).toEqual([
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
      "2026-12-20",
    ]);
    const february = periodDates("month", "2028-02-10");
    expect(february).toHaveLength(29);
    expect(february[0]).toBe("2028-02-01");
    expect(february.at(-1)).toBe("2028-02-29");
  });

  it("moves between periods and labels them", () => {
    expect(shiftPeriod("week", "2026-12-16", -1)).toBe("2026-12-09");
    expect(shiftPeriod("month", "2026-12-16", 1)).toBe("2027-01-01");
    expect(shiftPeriod("month", "2026-01-31", -1)).toBe("2025-12-01");
    expect(periodLabel("month", periodDates("month", "2026-12-16"))).toBe("Diciembre de 2026");
    expect(periodLabel("week", periodDates("week", "2026-12-16"))).toBe("14 dic – 20 dic 2026");
  });
});

describe("buildReport", () => {
  const week = periodDates("week", "2026-12-16");
  const today = "2026-12-16";

  it("averages the logged days and counts the days over the goal", () => {
    const entries = [
      entry("2026-12-14", "breakfast", 500),
      entry("2026-12-14", "dinner", 1700), // 2200 > 2000
      entry("2026-12-15", "lunch", 1800),
      entry("2026-12-16", "lunch", 1000, { deletedAt: "2026-12-16T10:00:00.000Z" }),
      entry("2026-12-18", "lunch", 3000), // future: listed, not counted
    ];
    const report = buildReport(entries, [], goals, week, today);

    expect(report.loggedDays).toBe(2);
    expect(report.average.kcal).toBe(2000);
    expect(report.average.carbs).toBe(30); // (40 + 20) / 2
    expect(report.daysOver).toBe(1);
    expect(report.days.find((day) => day.date === "2026-12-14")?.isOver).toBe(true);
    expect(report.days.find((day) => day.date === "2026-12-18")).toMatchObject({
      hasEntries: true,
      counts: false,
      isOver: false,
    });
  });

  it("leaves today out of the averages, but not out of meals and foods", () => {
    const entries = [entry("2026-12-15", "lunch", 2000), entry(today, "lunch", 3000)];
    const report = buildReport(entries, [], goals, week, today);
    expect(report.loggedDays).toBe(1);
    expect(report.average.kcal).toBe(2000);
    expect(report.daysOver).toBe(0);
    expect(report.days[2]).toMatchObject({ hasEntries: true, counts: false, isOver: false });
    expect(report.meals.find((meal) => meal.meal === "lunch")?.kcal).toBe(5000);
  });

  it("day totals equal the sum of their entries", () => {
    const entries = [
      entry("2026-12-15", "breakfast", 320.4, { fat: 9.5, carbs: 45, protein: 11 }),
      entry("2026-12-15", "lunch", 640, { fat: 20, carbs: 70.3, protein: 35 }),
      entry("2026-12-15", "snack", 120, { fat: null, carbs: 30, protein: null }),
    ];
    const day = buildReport(entries, [], goals, week, today).days[1];
    expect(day.totals).toMatchObject({ kcal: 1080.4, fat: 29.5, carbs: 145.3, protein: 46 });
  });

  it("raises the day's goal with the exercise kcal", () => {
    const log = {
      id: "a1",
      activityTypeId: "t1",
      performedAt: new Date(2026, 11, 15, 18, 0).toISOString(),
      calories: 400,
      deletedAt: null,
    } as unknown as ActivityLog;
    const entries = [entry("2026-12-15", "dinner", 2300)];
    const report = buildReport(entries, [log], goals, week, today);
    expect(report.days[1].goals.kcal).toBe(2400);
    expect(report.days[1].isOver).toBe(false);
  });

  it("shares kcal per meal", () => {
    const entries = [
      entry("2026-12-14", "breakfast", 500),
      entry("2026-12-15", "breakfast", 250),
      entry("2026-12-15", "dinner", 750),
    ];
    const meals = buildReport(entries, [], goals, week, today).meals;
    expect(meals.map((meal) => [meal.meal, meal.share])).toEqual([
      ["breakfast", 50],
      ["lunch", 0],
      ["afternoon_snack", 0],
      ["dinner", 50],
      ["snack", 0],
    ]);
  });

  it("lists the foods that bring the most kcal, without imported totals", () => {
    const entries = [
      entry("2026-12-14", "breakfast", 300, { foodId: "f-oats", name: "Avena" }),
      entry("2026-12-15", "breakfast", 300, { foodId: "f-oats", name: "Avena con leche" }),
      entry("2026-12-15", "lunch", 450, { recipeId: "r-1", name: "Lentejas" }),
      entry("2026-12-15", "snack", 100, { name: "Manzana" }),
      entry("2026-12-16", "snack", 90, { name: "manzana " }),
      entry("2026-12-16", "dinner", 1500, {
        source: "import_mfp",
        name: "Importado de MyFitnessPal",
      }),
    ];
    const report = buildReport(entries, [], goals, week, today);
    expect(report.topFoods.map(({ name, kcal, count }) => [name, kcal, count])).toEqual([
      ["Avena con leche", 600, 2],
      ["Lentejas", 450, 1],
      ["manzana", 190, 2],
    ]);
    expect(report.importedKcal).toBe(1500);
  });

  it("is empty without entries", () => {
    const report = buildReport([], [], null, week, today);
    expect(report.loggedDays).toBe(0);
    expect(report.average.kcal).toBe(0);
    expect(report.topFoods).toEqual([]);
  });
});

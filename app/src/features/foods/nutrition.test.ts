import { describe, expect, it, vi } from "vitest";
import { EMPTY_FOOD_NUTRITION, type Food } from "@/features/foods/api";
import {
  autoKcalText,
  defaultPortion,
  foodNutrientsFor,
  kcalMismatch,
  normalizeSearch,
  portionOptions,
  recipeNutrientsPerServing,
  toReference,
  toServing,
} from "@/features/foods/nutrition";

// Pure maths only; the api module is imported for its types and fixtures.
vi.mock("@/lib/supabase", () => ({ supabase: {} }));

function food(overrides: Partial<Food> = {}): Food {
  return {
    id: "oats",
    name: "Avena",
    unit: "gr",
    caloriesReference: 375,
    caloriesPending: false,
    deletedAt: null,
    ...EMPTY_FOOD_NUTRITION,
    fat: 7,
    carbs: 60,
    protein: 13,
    ...overrides,
  };
}

describe("portions", () => {
  it("offers 1 g, 100 g and the serving for weighed foods", () => {
    expect(portionOptions(food({ servingSize: 40 })).map((option) => option.label)).toEqual([
      "g",
      "100 g",
      "Ración (40 g)",
    ]);
    expect(defaultPortion(food({ servingSize: 40 })).size).toBe(40);
    expect(defaultPortion(food()).size).toBe(100);
  });

  it("offers the unit (and a serving only if it is not 1 ud)", () => {
    expect(portionOptions(food({ unit: "ud", servingSize: 1 })).map((o) => o.label)).toEqual([
      "Unidad",
    ]);
    expect(portionOptions(food({ unit: "ud", servingSize: 2 })).map((o) => o.label)).toEqual([
      "Unidad",
      "Ración (2 ud)",
    ]);
  });
});

describe("foodNutrientsFor", () => {
  it("scales the per-100 g values to the amount", () => {
    const values = foodNutrientsFor(food(), 80);
    expect(values).toMatchObject({
      kcal: 300,
      fat: 5.6,
      carbs: 48,
      protein: 10.4,
      kcalKnown: true,
    });
    expect(values.sugar).toBeNull();
  });

  it("uses per-unit values for unit foods", () => {
    const egg = food({ unit: "ud", caloriesReference: 70, protein: 6.3, fat: 5, carbs: 0.4 });
    expect(foodNutrientsFor(egg, 2)).toMatchObject({ kcal: 140, protein: 12.6 });
  });

  it("counts unknown kcal as 0 and flags it", () => {
    expect(foodNutrientsFor(food({ caloriesReference: null }), 50)).toMatchObject({
      kcal: 0,
      kcalKnown: false,
    });
  });
});

describe("per serving ↔ per reference", () => {
  it("converts values typed per serving to per 100 g and back", () => {
    expect(toReference(150, "serving", "gr", 40)).toBe(375);
    expect(toReference(150, "reference", "gr", 40)).toBe(150);
    expect(toServing(375, "gr", 40)).toBe(150);
    expect(toServing(375, "gr", null)).toBeNull();
    expect(toReference(70, "serving", "ud", 2)).toBe(35);
  });
});

describe("kcalMismatch (±15 %)", () => {
  it("accepts kcal close to 4·C + 4·P + 9·G", () => {
    // 4·60 + 4·13 + 9·7 = 355; 375 is within 15 %.
    expect(kcalMismatch(375, 7, 60, 13)).toBe(false);
  });

  it("warns when they are far apart", () => {
    expect(kcalMismatch(100, null, 60, null)).toBe(true); // 240 implied
    expect(kcalMismatch(50, 0, 0, 0)).toBe(true);
  });

  it("does not warn without macros or kcal", () => {
    expect(kcalMismatch(375, null, null, null)).toBe(false);
    expect(kcalMismatch(null, 7, 60, 13)).toBe(false);
    expect(kcalMismatch(0, 0, 0, 0)).toBe(false);
  });
});

describe("recipeNutrientsPerServing", () => {
  it("sums the ingredients and divides by the servings", () => {
    const foods = new Map<string, Food>([
      ["oats", food()],
      [
        "milk",
        food({ id: "milk", unit: "ml", caloriesReference: 46, fat: 1.6, carbs: 4.8, protein: 3.1 }),
      ],
    ]);
    const perServing = recipeNutrientsPerServing(
      {
        servings: 2,
        ingredients: [
          { foodId: "oats", quantity: 80 },
          { foodId: "milk", quantity: 500 },
        ],
      },
      foods,
    );
    // (300 + 230) / 2 kcal; protein (10.4 + 15.5) / 2.
    expect(perServing).toMatchObject({ kcal: 265, protein: 12.95, complete: true });
  });

  it("marks the total incomplete when a food is unknown or has no kcal", () => {
    const foods = new Map<string, Food>([["oats", food({ caloriesReference: null })]]);
    const perServing = recipeNutrientsPerServing(
      {
        servings: 1,
        ingredients: [
          { foodId: "oats", quantity: 50 },
          { foodId: "gone", quantity: 1 },
        ],
      },
      foods,
    );
    expect(perServing.complete).toBe(false);
  });
});

describe("autoKcalText (4/4/9)", () => {
  it("adds 4 kcal/g of carbohydrate and protein and 9 kcal/g of fat, without decimals", () => {
    expect(autoKcalText("7", "60", "13")).toBe("355");
    expect(autoKcalText("7,3", "", "")).toBe("66");
    expect(autoKcalText("", "12,5", "")).toBe("50");
  });

  it("leaves the kcal alone when no macro is valid", () => {
    expect(autoKcalText("", "", "")).toBeNull();
    expect(autoKcalText("abc", "-1", "")).toBeNull();
  });
});

describe("normalizeSearch", () => {
  it("ignores accents and case", () => {
    expect(normalizeSearch("  Plátano ")).toBe("platano");
  });
});

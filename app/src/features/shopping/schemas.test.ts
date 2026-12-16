import { describe, expect, it, vi } from "vitest";
import { EMPTY_FOOD_NUTRITION, type Food } from "@/features/foods/api";
import type { Recipe } from "@/features/recipes/api";
import type { ShoppingItem } from "@/features/shopping/api";
import { itemsFromRecipe, remainingAfterArchive, shoppingQuantitySchema } from "./schemas";

// The foods api is imported for a fixture constant; no Supabase client needed.
vi.mock("@/lib/supabase", () => ({ supabase: {} }));

function food(id: string, name: string, unit: Food["unit"]): Food {
  return {
    id,
    name,
    unit,
    caloriesReference: null,
    caloriesPending: false,
    deletedAt: null,
    ...EMPTY_FOOD_NUTRITION,
  };
}

function recipe(ingredients: Recipe["ingredients"]): Recipe {
  return {
    id: "r1",
    name: "Ensalada",
    description: null,
    servings: 2,
    prepMinutes: null,
    isDraft: false,
    createdAt: "2026-06-14T00:00:00Z",
    ingredients,
    steps: [],
    ratings: [],
    updatedAt: "2026-06-14T00:00:00Z",
    deletedAt: null,
    syncedAt: null,
  };
}

function item(id: string, isBought: boolean): ShoppingItem {
  return {
    id,
    foodId: null,
    name: id,
    quantity: 1,
    unit: "ud",
    isBought,
    archivedAt: null,
    createdAt: "2026-06-14T00:00:00Z",
  };
}

describe("shoppingQuantitySchema", () => {
  it("acepta decimales con coma", () => {
    const result = shoppingQuantitySchema.safeParse("1,5");
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toBe(1.5);
    }
  });

  it("rechaza cero y negativos", () => {
    expect(shoppingQuantitySchema.safeParse("0").success).toBe(false);
    expect(shoppingQuantitySchema.safeParse("-2").success).toBe(false);
    expect(shoppingQuantitySchema.safeParse("").success).toBe(false);
  });
});

describe("itemsFromRecipe", () => {
  it("vuelca los ingredientes con nombre y unidad del alimento", () => {
    const foodsById = new Map<string, Food>([
      ["t", food("t", "Tomate", "ud")],
      ["h", food("h", "Harina", "gr")],
    ]);
    const items = itemsFromRecipe(
      recipe([
        { id: "i1", foodId: "t", quantity: 2 },
        { id: "i2", foodId: "h", quantity: 150 },
      ]),
      foodsById,
    );
    expect(items).toEqual([
      { foodId: "t", name: "Tomate", quantity: 2, unit: "ud" },
      { foodId: "h", name: "Harina", quantity: 150, unit: "gr" },
    ]);
  });

  it("resuelve un alimento ausente con valores por defecto", () => {
    const items = itemsFromRecipe(recipe([{ id: "i1", foodId: "x", quantity: 1 }]), new Map());
    expect(items[0]).toEqual({ foodId: "x", name: "Alimento", quantity: 1, unit: "gr" });
  });
});

describe("remainingAfterArchive", () => {
  it("deja solo los no comprados", () => {
    const remaining = remainingAfterArchive([item("a", true), item("b", false), item("c", true)]);
    expect(remaining.map((row) => row.id)).toEqual(["b"]);
  });
});

import type { Unit } from "@/features/foods/schemas";

/** Meal slots (matches the gessalud_food_logs check). */
export const mealTypeValues = ["breakfast", "lunch", "dinner", "snack", "other"] as const;
export type MealType = (typeof mealTypeValues)[number];

export const mealTypeLabels: Record<MealType, string> = {
  breakfast: "Desayuno",
  lunch: "Comida",
  dinner: "Cena",
  snack: "Tentempié",
  other: "Otro",
};

/** Where the meal's calories come from. */
export const sourceValues = ["recipe", "food", "free"] as const;
export type MealSource = (typeof sourceValues)[number];

export const sourceLabels: Record<MealSource, string> = {
  recipe: "Receta",
  food: "Alimento",
  free: "Libre",
};

/** Resolved payload persisted for a meal (calories are a snapshot). */
export interface FoodLogInput {
  recipeId: string | null;
  foodId: string | null;
  eatenAt: string; // timestamptz ISO at local noon
  mealType: MealType;
  description: string | null;
  calories: number | null;
  quantity: number | null;
  unit: Unit | null;
  servings: number | null;
  note: string | null;
}

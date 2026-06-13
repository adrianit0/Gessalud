import type { Food } from "@/features/foods/api";
import type { Unit } from "@/features/foods/schemas";

/** True when the food has reference calories set. */
export function foodHasCalories(food: Pick<Food, "caloriesReference">): boolean {
  return food.caloriesReference !== null;
}

/**
 * Calories contributed by `quantity` of a food. `ud` multiplies by the count;
 * `ml`/`gr` express the reference per 100, so we scale by quantity / 100.
 * Returns null when the food has no reference calories (total unknown).
 */
export function ingredientCalories(
  unit: Unit,
  caloriesReference: number | null,
  quantity: number,
): number | null {
  if (caloriesReference === null) {
    return null;
  }
  return unit === "ud" ? caloriesReference * quantity : (caloriesReference * quantity) / 100;
}

export interface ResolvedIngredient {
  unit: Unit;
  caloriesReference: number | null;
  quantity: number;
}

/**
 * Total calories of a recipe: the sum of its ingredients. If any ingredient
 * lacks reference calories, the total is unknown (null). An empty recipe is 0.
 */
export function recipeTotalCalories(ingredients: ResolvedIngredient[]): number | null {
  let total = 0;
  for (const item of ingredients) {
    const calories = ingredientCalories(item.unit, item.caloriesReference, item.quantity);
    if (calories === null) {
      return null;
    }
    total += calories;
  }
  return total;
}

/**
 * Calories per serving: total ÷ servings (1 if servings is missing or ≤ 0).
 * Returns null when the total is unknown.
 */
export function recipeCaloriesPerServing(
  total: number | null,
  servings: number | null,
): number | null {
  if (total === null) {
    return null;
  }
  const divisor = servings && servings > 0 ? servings : 1;
  return total / divisor;
}

/** Formats kcal in Spanish locale, e.g. "240 kcal" / "75,5 kcal". */
export function formatKcal(value: number): string {
  return `${value.toLocaleString("es-ES", { maximumFractionDigits: 1 })} kcal`;
}

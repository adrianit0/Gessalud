import { ingredientCalories } from "@/features/foods/calories";
import type { Unit } from "@/features/foods/schemas";

/**
 * Calories for a meal logged from a catalog food: quantity in the food's unit
 * times its reference, rounded. Null when the food has no reference calories.
 */
export function foodMealCalories(
  unit: Unit,
  caloriesReference: number | null,
  quantity: number,
): number | null {
  const value = ingredientCalories(unit, caloriesReference, quantity);
  return value === null ? null : Math.round(value);
}

/**
 * Calories for a meal logged from a recipe: kcal per serving times the number
 * of servings eaten, rounded. Null when the per-serving value is unknown.
 */
export function recipeMealCalories(perServing: number | null, servings: number): number | null {
  if (perServing === null) {
    return null;
  }
  return Math.round(perServing * servings);
}

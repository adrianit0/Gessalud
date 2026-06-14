import { z } from "zod";
import type { Food } from "@/features/foods/api";
import { parseDecimal, type Unit } from "@/features/foods/schemas";
import type { Recipe } from "@/features/recipes/api";
import type { ShoppingItem, SendItem } from "@/features/shopping/api";

/** Quantity for a shopping item: positive decimal, comma allowed. */
export const shoppingQuantitySchema = z
  .string()
  .transform(parseDecimal)
  .refine(
    (value) => value !== null && Number.isFinite(value) && value > 0,
    "Introduce una cantidad mayor que 0",
  )
  .transform((value) => value as number);

/**
 * Maps a recipe's ingredients to shopping items to send. Name and unit come
 * from the food catalog (resolving soft-deleted foods too, by their snapshot).
 */
export function itemsFromRecipe(recipe: Recipe, foodsById: Map<string, Food>): SendItem[] {
  return recipe.ingredients.map((ingredient) => {
    const food = foodsById.get(ingredient.foodId);
    return {
      foodId: ingredient.foodId,
      name: food?.name ?? "Alimento",
      quantity: ingredient.quantity,
      unit: (food?.unit ?? "gr") as Unit,
    };
  });
}

/**
 * The items that stay in the list after "Compra completa": the ones not yet
 * bought. The bought ones are archived. Pure mirror of the server behaviour.
 */
export function remainingAfterArchive(items: ShoppingItem[]): ShoppingItem[] {
  return items.filter((item) => !item.isBought);
}

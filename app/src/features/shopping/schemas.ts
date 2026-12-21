import { z } from "zod";
import type { Food } from "@/features/foods/api";
import { formatAmount, normalizeSearch } from "@/features/foods/nutrition";
import { parseDecimal, unitLabels, type Unit } from "@/features/foods/schemas";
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

/** Optional quantity (It-20): empty means "sin cantidad" (null). */
export const optionalShoppingQuantitySchema = z
  .string()
  .transform(parseDecimal)
  .refine(
    (value) => value === null || (Number.isFinite(value) && value > 0),
    "Introduce una cantidad mayor que 0 o déjala vacía",
  );

/** Name of a product added by hand («Registro rápido» de la compra). */
export const shoppingNameSchema = z
  .string()
  .trim()
  .min(1, "Escribe qué quieres comprar")
  .max(100, "Máximo 100 caracteres");

/** "2 ud", "500 gr"… or null when the line has no quantity. */
export function formatShoppingQuantity(item: Pick<ShoppingItem, "quantity" | "unit">) {
  return item.quantity !== null && item.unit !== null
    ? `${formatAmount(item.quantity)} ${unitLabels[item.unit]}`
    : null;
}

/** Key that identifies a product: its food, or its name when it has none. */
export function productKey(item: { foodId: string | null; name: string }): string {
  return item.foodId ? `food:${item.foodId}` : `name:${normalizeSearch(item.name)}`;
}

/** Lines still to buy (not ticked as bought). */
export function pendingShoppingItems(items: ShoppingItem[]): ShoppingItem[] {
  return items.filter((item) => !item.isBought);
}

/** Keys of the products still to buy, to mark «En la lista» in the sheet. */
export function pendingProductKeys(items: ShoppingItem[]): Set<string> {
  return new Set(pendingShoppingItems(items).map(productKey));
}

/**
 * «Recientes» of the «Añadir» sheet: the latest lines (archived included), one
 * per product, newest first.
 */
export function recentShoppingProducts(rows: ShoppingItem[], limit = 30): ShoppingItem[] {
  const seen = new Set<string>();
  const result: ShoppingItem[] = [];
  for (const row of rows) {
    const key = productKey(row);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(row);
    if (result.length >= limit) {
      break;
    }
  }
  return result;
}

/** A food of «Mis alimentos» as a line to buy (no quantity unless given). */
export function itemFromFood(
  food: Pick<Food, "id" | "name">,
  quantity: number | null = null,
  unit: Unit | null = null,
): SendItem {
  return {
    foodId: food.id,
    name: food.name,
    quantity: quantity === null ? null : quantity,
    unit: quantity === null ? null : unit,
  };
}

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

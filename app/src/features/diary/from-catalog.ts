import type { Food } from "@/features/foods/api";
import { foodNutrientsFor, type Portion } from "@/features/foods/nutrition";
import type { DiaryEntry, Meal, NewEntryInput, Nutrients } from "@/features/diary/schemas";

/**
 * Builds diary entries from the catalog (It-9). The entry stores a COPY of the
 * values at log time: editing the food or recipe later never changes it.
 */

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

interface Slot {
  entryDate: string;
  meal: Meal;
  entryTime: string | null;
}

/** Display name of a food, with its brand if any. */
export function foodDisplayName(food: Pick<Food, "name" | "brand">): string {
  return food.brand ? `${food.name} (${food.brand})` : food.name;
}

function scaleNutrients(values: Nutrients, factor: number): Nutrients {
  const scale = (value: number | null) => (value === null ? null : round2(value * factor));
  return {
    kcal: round2(values.kcal * factor),
    fat: scale(values.fat),
    satFat: scale(values.satFat),
    carbs: scale(values.carbs),
    sugar: scale(values.sugar),
    fiber: scale(values.fiber),
    protein: scale(values.protein),
    salt: scale(values.salt),
  };
}

function pickNutrients(values: Nutrients): Nutrients {
  return {
    kcal: values.kcal,
    fat: values.fat,
    satFat: values.satFat,
    carbs: values.carbs,
    sugar: values.sugar,
    fiber: values.fiber,
    protein: values.protein,
    salt: values.salt,
  };
}

/** `count` portions of a food: quantity = total amount in the food's unit. */
export function buildFoodEntry(
  food: Food,
  portion: Portion,
  count: number,
  slot: Slot,
): NewEntryInput {
  const amount = round2(portion.size * count);
  return {
    ...slot,
    foodId: food.id,
    recipeId: null,
    name: foodDisplayName(food),
    quantity: amount,
    unit: food.unit,
    servings: count,
    ...pickNutrients(foodNutrientsFor(food, amount)),
    note: null,
    source: "manual",
  };
}

/** `count` servings of a recipe, from its per-serving values. */
export function buildRecipeEntry(
  recipe: { id: string; name: string },
  perServing: Nutrients,
  count: number,
  slot: Slot,
): NewEntryInput {
  return {
    ...slot,
    foodId: null,
    recipeId: recipe.id,
    name: recipe.name,
    quantity: count,
    unit: "serving",
    servings: count,
    ...scaleNutrients(perServing, count),
    note: null,
    source: "manual",
  };
}

/**
 * Logs again something already in the diary (Recientes/Frecuentes "+"): same
 * portion, recalculated with the current food or recipe when available,
 * otherwise a copy of the previous values.
 */
export function repeatEntry(
  previous: DiaryEntry,
  slot: Slot,
  current: { food?: Food; recipePerServing?: Nutrients },
): NewEntryInput {
  let values: Nutrients = pickNutrients(previous);
  if (current.food && previous.quantity !== null && previous.unit !== "serving") {
    values = pickNutrients(foodNutrientsFor(current.food, previous.quantity));
  } else if (current.recipePerServing && previous.quantity !== null) {
    values = scaleNutrients(current.recipePerServing, previous.quantity);
  }
  return {
    ...slot,
    foodId: previous.foodId,
    recipeId: previous.recipeId,
    name: current.food ? foodDisplayName(current.food) : previous.name,
    quantity: previous.quantity,
    unit: previous.unit,
    servings: previous.servings,
    ...values,
    note: null,
    source: previous.source === "import_mfp" ? "manual" : previous.source,
  };
}

/**
 * A copy of an entry for another date/meal (copy, duplicate, "Copiar
 * desde…"): same values, new identity. Imported entries become "manual" so
 * the importer's (date + meal + source) key never collides with a copy.
 */
export function copyOfEntry(entry: DiaryEntry, entryDate: string, meal: Meal): NewEntryInput {
  return {
    entryDate,
    meal,
    foodId: entry.foodId,
    recipeId: entry.recipeId,
    name: entry.name,
    quantity: entry.quantity,
    unit: entry.unit,
    servings: entry.servings,
    ...pickNutrients(entry),
    entryTime: entry.entryTime,
    note: entry.note,
    source: entry.source === "import_mfp" ? "manual" : entry.source,
  };
}

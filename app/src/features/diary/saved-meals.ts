import type { Food } from "@/features/foods/api";
import { foodNutrientsFor } from "@/features/foods/nutrition";
import { foodDisplayName } from "@/features/diary/from-catalog";
import type { LocalDb } from "@/features/diary/local-db";
import { newId, nextTimestamp } from "@/features/diary/repository";
import type {
  DiaryEntry,
  EntryUnit,
  Meal,
  NewEntryInput,
  Nutrients,
} from "@/features/diary/schemas";

/**
 * Saved meals (It-9): a named set of foods with their quantities, added to the
 * diary with one tap. Items keep a copy of their values so a quick log can be
 * saved too; when the food/recipe still exists, adding recalculates with its
 * current values. Synced as one record (items as jsonb, ADR-007).
 */

export interface SavedMealItem extends Nutrients {
  foodId: string | null;
  recipeId: string | null;
  name: string | null;
  quantity: number | null;
  unit: EntryUnit | null;
  servings: number | null;
}

export interface SavedMeal {
  id: string;
  name: string;
  items: SavedMealItem[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  syncedAt: string | null;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function itemFromEntry(entry: DiaryEntry): SavedMealItem {
  return {
    foodId: entry.foodId,
    recipeId: entry.recipeId,
    name: entry.name,
    quantity: entry.quantity,
    unit: entry.unit,
    servings: entry.servings,
    kcal: entry.kcal,
    fat: entry.fat,
    satFat: entry.satFat,
    carbs: entry.carbs,
    sugar: entry.sugar,
    fiber: entry.fiber,
    protein: entry.protein,
    salt: entry.salt,
  };
}

interface CurrentCatalog {
  foodsById: ReadonlyMap<string, Food>;
  recipePerServingById: ReadonlyMap<string, Nutrients>;
}

/** Values of an item now: recalculated from the catalog when possible. */
function currentValues(item: SavedMealItem, catalog: CurrentCatalog): Nutrients {
  const food = item.foodId ? catalog.foodsById.get(item.foodId) : undefined;
  if (food && item.quantity !== null && item.unit !== "serving") {
    const values = foodNutrientsFor(food, item.quantity);
    return { ...values };
  }
  const perServing = item.recipeId ? catalog.recipePerServingById.get(item.recipeId) : undefined;
  if (perServing && item.quantity !== null) {
    const factor = item.quantity;
    const scale = (value: number | null) => (value === null ? null : round2(value * factor));
    return {
      kcal: round2(perServing.kcal * factor),
      fat: scale(perServing.fat),
      satFat: scale(perServing.satFat),
      carbs: scale(perServing.carbs),
      sugar: scale(perServing.sugar),
      fiber: scale(perServing.fiber),
      protein: scale(perServing.protein),
      salt: scale(perServing.salt),
    };
  }
  return item;
}

/** One diary entry per item of the saved meal. */
export function entriesFromSavedMeal(
  meal: SavedMeal,
  slot: { entryDate: string; meal: Meal; entryTime: string | null },
  catalog: CurrentCatalog,
): NewEntryInput[] {
  return meal.items.map((item) => {
    const values = currentValues(item, catalog);
    const food = item.foodId ? catalog.foodsById.get(item.foodId) : undefined;
    return {
      ...slot,
      foodId: item.foodId,
      recipeId: item.recipeId,
      name: food ? foodDisplayName(food) : item.name,
      quantity: item.quantity,
      unit: item.unit,
      servings: item.servings,
      kcal: values.kcal,
      fat: values.fat,
      satFat: values.satFat,
      carbs: values.carbs,
      sugar: values.sugar,
      fiber: values.fiber,
      protein: values.protein,
      salt: values.salt,
      note: null,
      source: "manual",
    };
  });
}

async function putSavedMeal(db: LocalDb, savedMeal: SavedMeal): Promise<void> {
  await db.transaction("rw", db.savedMeals, db.syncQueue, async () => {
    await db.savedMeals.put(savedMeal);
    await db.syncQueue.put({
      table: "savedMeals",
      key: savedMeal.id,
      updatedAt: savedMeal.updatedAt,
    });
  });
}

export async function createSavedMeal(
  db: LocalDb,
  name: string,
  items: SavedMealItem[],
): Promise<SavedMeal> {
  const now = nextTimestamp();
  const savedMeal: SavedMeal = {
    id: newId(),
    name: name.trim(),
    items,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncedAt: null,
  };
  await putSavedMeal(db, savedMeal);
  return savedMeal;
}

async function changeSavedMeal(
  db: LocalDb,
  id: string,
  patch: Partial<SavedMeal>,
): Promise<SavedMeal> {
  const current = await db.savedMeals.get(id);
  if (!current) {
    throw new Error("La comida guardada ya no existe");
  }
  const savedMeal = { ...current, ...patch, id, updatedAt: nextTimestamp() };
  await putSavedMeal(db, savedMeal);
  return savedMeal;
}

export function renameSavedMeal(db: LocalDb, id: string, name: string): Promise<SavedMeal> {
  return changeSavedMeal(db, id, { name: name.trim() });
}

export function deleteSavedMeal(db: LocalDb, id: string): Promise<SavedMeal> {
  return changeSavedMeal(db, id, { deletedAt: nextTimestamp() });
}

/** Live saved meals, by name. */
export async function listSavedMeals(db: LocalDb): Promise<SavedMeal[]> {
  const all = await db.savedMeals.toArray();
  return all.filter((meal) => !meal.deletedAt).sort((a, b) => a.name.localeCompare(b.name, "es"));
}

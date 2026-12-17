import { writeRecord, type LocalDb } from "@/features/diary/local-db";
import { newId, nextTimestamp } from "@/features/diary/repository";
import type { Food, NewFoodInput } from "@/features/foods/api";
import type { FoodInput } from "@/features/foods/schemas";
import { normalizeSearch } from "@/features/foods/nutrition";

/**
 * "Mis alimentos" writes, local-first (It-10, ADR-007): they work offline and
 * are uploaded by the sync. Foods are soft-deleted: recipes and the diary keep
 * resolving them.
 */

/** A name already used by another live food of the user. */
export class DuplicateNameError extends Error {
  constructor(name: string) {
    super(`Ya tienes un alimento llamado «${name}».`);
    this.name = "DuplicateNameError";
  }
}

async function assertUniqueName(db: LocalDb, name: string, exceptId?: string): Promise<void> {
  const wanted = normalizeSearch(name);
  const clash = await db.foods
    .filter((food) => food.deletedAt === null && food.id !== exceptId)
    .filter((food) => normalizeSearch(food.name) === wanted)
    .first();
  if (clash) {
    throw new DuplicateNameError(name.trim());
  }
}

/** A barcode already used by another live food of the user (It-16). */
export class DuplicateBarcodeError extends Error {
  constructor(readonly food: Food) {
    super(`El código de barras ya es de «${food.name}».`);
    this.name = "DuplicateBarcodeError";
  }
}

/** The live food with this barcode, if any (scanning opens it instead of Open Food Facts). */
export async function findFoodByBarcode(
  db: LocalDb,
  barcode: string,
  exceptId?: string,
): Promise<Food | undefined> {
  return db.foods
    .filter((food) => food.deletedAt === null && food.id !== exceptId && food.barcode === barcode)
    .first();
}

async function assertUniqueBarcode(
  db: LocalDb,
  barcode: string | null | undefined,
  exceptId?: string,
): Promise<void> {
  if (!barcode) {
    return;
  }
  const clash = await findFoodByBarcode(db, barcode, exceptId);
  if (clash) {
    throw new DuplicateBarcodeError(clash);
  }
}

export async function createFood(db: LocalDb, input: NewFoodInput): Promise<Food> {
  await assertUniqueName(db, input.name);
  await assertUniqueBarcode(db, input.barcode);
  const now = nextTimestamp();
  const food: Food = {
    id: newId(),
    name: input.name.trim(),
    unit: input.unit,
    caloriesReference: input.caloriesReference,
    caloriesPending: input.caloriesPending,
    brand: input.brand ?? null,
    servingSize: input.servingSize ?? null,
    fat: input.fat ?? null,
    satFat: input.satFat ?? null,
    carbs: input.carbs ?? null,
    sugar: input.sugar ?? null,
    fiber: input.fiber ?? null,
    protein: input.protein ?? null,
    salt: input.salt ?? null,
    isFavorite: input.isFavorite ?? false,
    barcode: input.barcode ?? null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    syncedAt: null,
  };
  await writeRecord(db, "foods", food.id, food);
  return food;
}

async function changeFood(db: LocalDb, id: string, patch: Partial<Food>): Promise<Food> {
  const current = await db.foods.get(id);
  if (!current) {
    throw new Error("El alimento ya no existe");
  }
  const food: Food = { ...current, ...patch, id, unit: current.unit, updatedAt: nextTimestamp() };
  await writeRecord(db, "foods", id, food);
  return food;
}

/** Updates everything except the unit, which is immutable after creation. */
export async function updateFood(
  db: LocalDb,
  id: string,
  input: Omit<FoodInput, "unit">,
): Promise<Food> {
  await assertUniqueName(db, input.name, id);
  await assertUniqueBarcode(db, input.barcode, id);
  return changeFood(db, id, { ...input, name: input.name.trim() });
}

export function setFoodFavorite(db: LocalDb, id: string, isFavorite: boolean): Promise<Food> {
  return changeFood(db, id, { isFavorite });
}

/** Soft delete: disappears from "Mis alimentos" and selectors; recipes keep it. */
export function deleteFood(db: LocalDb, id: string): Promise<Food> {
  return changeFood(db, id, { deletedAt: nextTimestamp() });
}

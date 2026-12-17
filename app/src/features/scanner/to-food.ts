import type { LocalDb } from "@/features/diary/local-db";
import { buildFoodEntry } from "@/features/diary/from-catalog";
import type { Meal, NewEntryInput } from "@/features/diary/schemas";
import { EMPTY_FOOD_NUTRITION, type Food, type NewFoodInput } from "@/features/foods/api";
import type { Portion } from "@/features/foods/nutrition";
import { createFood, DuplicateBarcodeError, DuplicateNameError } from "@/features/foods/repository";
import { linkScannedProduct, type ScanRecord } from "@/features/scanner/history";
import type { ScannedProduct } from "@/features/scanner/product";

/** Max length of a food name (foodSchema). */
const NAME_MAX = 60;

/**
 * The product seen as a food, only to reuse the portion maths and the portion
 * picker (values per 100 g/ml, like "Mis alimentos"). Never stored.
 */
export function productAsFood(product: ScannedProduct): Food {
  return {
    ...EMPTY_FOOD_NUTRITION,
    id: `scan:${product.barcode}`,
    name: product.name,
    brand: product.brand,
    unit: product.unit,
    caloriesReference: product.kcal,
    caloriesPending: product.kcal === null,
    servingSize: product.servingSize,
    fat: product.fat,
    satFat: product.satFat,
    carbs: product.carbs,
    sugar: product.sugar,
    fiber: product.fiber,
    protein: product.protein,
    salt: product.salt,
    barcode: product.barcode,
    deletedAt: null,
  };
}

/**
 * Diary entry for a scanned product that is not in "Mis alimentos": a copy of
 * the values of the chosen portion, with no food behind it.
 */
export function buildScanEntry(
  product: ScannedProduct,
  portion: Portion,
  count: number,
  slot: { entryDate: string; meal: Meal; entryTime: string | null },
): NewEntryInput {
  return { ...buildFoodEntry(productAsFood(product), portion, count, slot), foodId: null };
}

/** "Mis alimentos" values of a product (per 100 g/ml), with its barcode. */
export function productToFoodInput(product: ScannedProduct, name: string): NewFoodInput {
  return {
    name,
    unit: product.unit,
    caloriesReference: product.kcal,
    caloriesPending: product.kcal === null,
    brand: product.brand?.slice(0, NAME_MAX) ?? null,
    servingSize: product.servingSize,
    fat: product.fat,
    satFat: product.satFat,
    carbs: product.carbs,
    sugar: product.sugar,
    fiber: product.fiber,
    protein: product.protein,
    salt: product.salt,
    isFavorite: false,
    barcode: product.barcode,
  };
}

/** Names to try when moving: "Nombre", "Nombre (Marca)", "Nombre (2)", "(3)"… */
export function candidateNames(product: Pick<ScannedProduct, "name" | "brand">): string[] {
  const base = product.name.trim().slice(0, NAME_MAX).trim();
  const withSuffix = (suffix: string) =>
    `${base.slice(0, NAME_MAX - suffix.length - 1).trim()} ${suffix}`;
  const names = [base];
  if (product.brand && !base.toLowerCase().includes(product.brand.toLowerCase())) {
    names.push(withSuffix(`(${product.brand})`));
  }
  for (let attempt = 2; attempt <= 20; attempt += 1) {
    names.push(withSuffix(`(${attempt})`));
  }
  return names;
}

/**
 * "Pasar a Mis alimentos" in one tap (D16-4): creates the food with the
 * product's values and barcode, picking a free name, and links the history
 * record to it (the record stays in the history). If a food already has the
 * barcode, it is linked instead of creating another.
 */
export async function moveToMyFoods(db: LocalDb, record: ScanRecord): Promise<Food> {
  for (const name of candidateNames(record)) {
    try {
      const food = await createFood(db, productToFoodInput(record, name));
      await linkScannedProduct(db, record.barcode, food.id);
      return food;
    } catch (error) {
      if (error instanceof DuplicateBarcodeError) {
        await linkScannedProduct(db, record.barcode, error.food.id);
        return error.food;
      }
      if (!(error instanceof DuplicateNameError)) {
        throw error;
      }
    }
  }
  throw new Error("No se encontró un nombre libre para el alimento.");
}

import { pullSince, pushItems } from "@/lib/data-gateway";
import { toIsoTimestamp } from "@/lib/dates";
import type { FoodInput, Unit } from "@/features/foods/schemas";

/**
 * Nutrition values of a food, per its reference: per 1 ud, or per 100 ml /
 * 100 gr (the same basis as `caloriesReference`). Null = not set.
 */
export interface FoodNutrition {
  fat: number | null;
  satFat: number | null;
  carbs: number | null;
  sugar: number | null;
  fiber: number | null;
  protein: number | null;
  salt: number | null;
}

/** Defaults for the fields added after It-5 (handy for fixtures and new foods). */
export const EMPTY_FOOD_NUTRITION: FoodNutrition & {
  brand: null;
  barcode: null;
  servingSize: null;
  isFavorite: false;
  createdAt: string;
  updatedAt: string;
  syncedAt: null;
} = {
  brand: null,
  barcode: null,
  servingSize: null,
  fat: null,
  satFat: null,
  carbs: null,
  sugar: null,
  fiber: null,
  protein: null,
  salt: null,
  isFavorite: false,
  createdAt: "1970-01-01T00:00:00.000Z",
  updatedAt: "1970-01-01T00:00:00.000Z",
  syncedAt: null,
};

/**
 * A food of the catalog, as stored on the device (Dexie) and on the server.
 * Offline-first since It-10 (ADR-007): created, edited and soft-deleted locally.
 */
export interface Food extends FoodNutrition {
  id: string;
  name: string;
  unit: Unit;
  /** kcal per unit / per 100 ml / per 100 gr, or null if not set yet. */
  caloriesReference: number | null;
  /** The "will add later" check was ticked when saving without calories. */
  caloriesPending: boolean;
  /** Soft-delete timestamp; non-null means hidden from catalog/selectors. */
  deletedAt: string | null;
  brand: string | null;
  /** Serving size in the food's unit (e.g. 30 gr), or null. */
  servingSize: number | null;
  isFavorite: boolean;
  /**
   * EAN/UPC/GTIN code (8–14 digits) of a packaged product (It-16, ADR-009).
   * Optional: foods stored on the device before It-16 do not have it.
   */
  barcode?: string | null;
  createdAt: string;
  /** Set by the device; the newest wins on conflicts. */
  updatedAt: string;
  /** Server cursor; null until the food has come back from the server. */
  syncedAt: string | null;
}

/** Network/server error of the foods resource (kept for the forms' messages). */
export class FoodApiError extends Error {
  constructor(
    message: string,
    readonly isNetworkError = false,
  ) {
    super(message);
    this.name = "FoodApiError";
  }
}

type NumericValue = number | string | null | undefined;

interface FoodRow {
  id: string;
  name: string;
  unit: Unit;
  calories_reference: NumericValue;
  calories_pending: boolean;
  deleted_at: string | null;
  brand: string | null;
  serving_size: NumericValue;
  fat: NumericValue;
  sat_fat: NumericValue;
  carbs: NumericValue;
  sugar: NumericValue;
  fiber: NumericValue;
  protein: NumericValue;
  salt: NumericValue;
  is_favorite: boolean;
  /** Missing until script-016.sql is applied. */
  barcode?: string | null;
  created_at: string;
  updated_at: string;
  synced_at: string;
}

function optionalNumber(value: NumericValue): number | null {
  return value === null || value === undefined ? null : Number(value);
}

export function toFood(row: FoodRow): Food {
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    caloriesReference: optionalNumber(row.calories_reference),
    caloriesPending: row.calories_pending,
    deletedAt: row.deleted_at ? toIsoTimestamp(row.deleted_at) : null,
    brand: row.brand ?? null,
    servingSize: optionalNumber(row.serving_size),
    fat: optionalNumber(row.fat),
    satFat: optionalNumber(row.sat_fat),
    carbs: optionalNumber(row.carbs),
    sugar: optionalNumber(row.sugar),
    fiber: optionalNumber(row.fiber),
    protein: optionalNumber(row.protein),
    salt: optionalNumber(row.salt),
    isFavorite: row.is_favorite ?? false,
    barcode: row.barcode ?? null,
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
    syncedAt: row.synced_at,
  };
}

type CoreFields = "name" | "unit" | "caloriesReference" | "caloriesPending";

/** Create payload: the core fields plus any nutrition values (quick log sends a few). */
export type NewFoodInput = Pick<FoodInput, CoreFields> & Partial<Omit<FoodInput, CoreFields>>;

/** Sync download: foods changed after the server cursor (incl. soft-deleted). */
export async function pullFoods(since: string | null, limit: number): Promise<Food[]> {
  return (await pullSince<FoodRow>("gessalud-foods", since, limit)).map(toFood);
}

/** Sync upload: current state of the given foods (the server keeps the newest). */
export async function pushFoods(foods: Food[]): Promise<void> {
  await pushItems(
    "gessalud-foods",
    foods.map((food) => {
      const item: Partial<Food> = { ...food };
      delete item.syncedAt;
      return item;
    }),
  );
}

import { DataGatewayError, invokeRest, type HttpMethod } from "@/lib/data-gateway";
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

/** Defaults for the fields added in It-8/It-9 (handy for fixtures). */
export const EMPTY_FOOD_NUTRITION: FoodNutrition & {
  brand: null;
  servingSize: null;
  isFavorite: false;
} = {
  brand: null,
  servingSize: null,
  fat: null,
  satFat: null,
  carbs: null,
  sugar: null,
  fiber: null,
  protein: null,
  salt: null,
  isFavorite: false,
};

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
}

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
  // Columns from script-009 (undefined if the function is not redeployed yet).
  brand?: string | null;
  serving_size?: NumericValue;
  fat?: NumericValue;
  sat_fat?: NumericValue;
  carbs?: NumericValue;
  sugar?: NumericValue;
  fiber?: NumericValue;
  protein?: NumericValue;
  salt?: NumericValue;
  is_favorite?: boolean;
}

function optionalNumber(value: NumericValue): number | null {
  return value === null || value === undefined ? null : Number(value);
}

function toFood(row: FoodRow): Food {
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    caloriesReference: optionalNumber(row.calories_reference),
    caloriesPending: row.calories_pending,
    deletedAt: row.deleted_at,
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
  };
}

async function call<T>(method: HttpMethod, body?: Record<string, unknown>): Promise<T> {
  try {
    return await invokeRest<T>("gessalud-foods", method, body);
  } catch (error) {
    if (error instanceof DataGatewayError) {
      throw new FoodApiError(error.message, error.isNetworkError);
    }
    throw new FoodApiError(error instanceof Error ? error.message : "Error inesperado");
  }
}

type CoreFields = "name" | "unit" | "caloriesReference" | "caloriesPending";

/** Create payload: the core fields plus any nutrition values (quick log sends a few). */
export type NewFoodInput = Pick<FoodInput, CoreFields> & Partial<Omit<FoodInput, CoreFields>>;

/**
 * Returns every food of the user, including soft-deleted ones, by name. The
 * catalog and selectors filter out the deleted ones; recipes resolve their
 * ingredient names from the full list even after a food has been deleted.
 */
export async function listFoods(): Promise<Food[]> {
  const rows = await call<FoodRow[]>("GET");
  return rows.map(toFood);
}

export async function addFood(input: NewFoodInput): Promise<Food> {
  return toFood(await call<FoodRow>("POST", { input }));
}

/** Updates everything except the unit, which is immutable after creation. */
export async function updateFood(id: string, input: Omit<FoodInput, "unit">): Promise<Food> {
  return toFood(await call<FoodRow>("PUT", { id, input }));
}

/** Marks or unmarks a food as favorite. */
export async function setFoodFavorite(id: string, isFavorite: boolean): Promise<Food> {
  return toFood(await call<FoodRow>("PATCH", { id, isFavorite }));
}

/** Soft-deletes a food: it disappears from the catalog but recipes keep it. */
export async function deleteFood(id: string): Promise<Food> {
  return toFood(await call<FoodRow>("DELETE", { id }));
}

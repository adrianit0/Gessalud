import { DataGatewayError, invokeRest, type HttpMethod } from "@/lib/data-gateway";
import type { FoodInput, Unit } from "@/features/foods/schemas";

export interface Food {
  id: string;
  name: string;
  unit: Unit;
  /** kcal per unit / per 100 ml / per 100 gr, or null if not set yet. */
  caloriesReference: number | null;
  /** The "will add later" check was ticked when saving without calories. */
  caloriesPending: boolean;
  /** Soft-delete timestamp; non-null means hidden from catalog/selectors. */
  deletedAt: string | null;
  // Nutrition fields (It-8, script-009), per the same reference as the
  // calories (1 ud or 100 ml/gr). Optional until It-9 brings their editor.
  brand?: string | null;
  servingSize?: number | null;
  fat?: number | null;
  carbs?: number | null;
  protein?: number | null;
  isFavorite?: boolean;
}

/** Optional nutrition values accepted when creating a food (It-8). */
export interface FoodNutritionInput {
  servingSize?: number | null;
  fat?: number | null;
  carbs?: number | null;
  protein?: number | null;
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

interface FoodRow {
  id: string;
  name: string;
  unit: Unit;
  calories_reference: number | string | null;
  calories_pending: boolean;
  deleted_at: string | null;
  brand?: string | null;
  serving_size?: number | string | null;
  fat?: number | string | null;
  carbs?: number | string | null;
  protein?: number | string | null;
  is_favorite?: boolean;
}

function optionalNumber(value: number | string | null | undefined): number | null {
  return value === null || value === undefined ? null : Number(value);
}

function toFood(row: FoodRow): Food {
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    caloriesReference: row.calories_reference === null ? null : Number(row.calories_reference),
    caloriesPending: row.calories_pending,
    deletedAt: row.deleted_at,
    brand: row.brand ?? null,
    servingSize: optionalNumber(row.serving_size),
    fat: optionalNumber(row.fat),
    carbs: optionalNumber(row.carbs),
    protein: optionalNumber(row.protein),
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

/**
 * Returns every food of the user, including soft-deleted ones, by name. The
 * catalog and selectors filter out the deleted ones; recipes resolve their
 * ingredient names from the full list even after a food has been deleted.
 */
export async function listFoods(): Promise<Food[]> {
  const rows = await call<FoodRow[]>("GET");
  return rows.map(toFood);
}

export async function addFood(input: FoodInput & FoodNutritionInput): Promise<Food> {
  return toFood(await call<FoodRow>("POST", { input }));
}

/** Updates only the name and calories; the unit is immutable after creation. */
export async function updateFood(
  id: string,
  input: Pick<FoodInput, "name" | "caloriesReference" | "caloriesPending">,
): Promise<Food> {
  return toFood(await call<FoodRow>("PUT", { id, input }));
}

/** Soft-deletes a food: it disappears from the catalog but recipes keep it. */
export async function deleteFood(id: string): Promise<Food> {
  return toFood(await call<FoodRow>("DELETE", { id }));
}

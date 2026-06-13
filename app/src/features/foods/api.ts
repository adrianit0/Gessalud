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
}

function toFood(row: FoodRow): Food {
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    caloriesReference: row.calories_reference === null ? null : Number(row.calories_reference),
    caloriesPending: row.calories_pending,
    deletedAt: row.deleted_at,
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

export async function addFood(input: FoodInput): Promise<Food> {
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

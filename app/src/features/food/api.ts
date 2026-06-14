import { DataGatewayError, invokeRest, type HttpMethod } from "@/lib/data-gateway";
import type { Unit } from "@/features/foods/schemas";
import type { FoodLogInput, MealType } from "@/features/food/schemas";

export interface FoodLog {
  id: string;
  recipeId: string | null;
  foodId: string | null;
  /** timestamptz ISO string (stored at local noon of the chosen day). */
  eatenAt: string;
  mealType: MealType;
  description: string | null;
  calories: number | null;
  quantity: number | null;
  unit: Unit | null;
  servings: number | null;
  note: string | null;
}

export class FoodLogApiError extends Error {
  constructor(
    message: string,
    readonly isNetworkError = false,
  ) {
    super(message);
    this.name = "FoodLogApiError";
  }
}

interface FoodLogRow {
  id: string;
  recipe_id: string | null;
  food_id: string | null;
  eaten_at: string;
  meal_type: MealType;
  description: string | null;
  calories: number | string | null;
  quantity: number | string | null;
  unit: Unit | null;
  servings: number | string | null;
  note: string | null;
}

function toNum(value: number | string | null): number | null {
  return value === null ? null : Number(value);
}

function toFoodLog(row: FoodLogRow): FoodLog {
  return {
    id: row.id,
    recipeId: row.recipe_id,
    foodId: row.food_id,
    eatenAt: row.eaten_at,
    mealType: row.meal_type,
    description: row.description,
    calories: toNum(row.calories),
    quantity: toNum(row.quantity),
    unit: row.unit,
    servings: toNum(row.servings),
    note: row.note,
  };
}

async function call<T>(method: HttpMethod, body?: Record<string, unknown>): Promise<T> {
  try {
    return await invokeRest<T>("gessalud-food-logs", method, body);
  } catch (error) {
    if (error instanceof DataGatewayError) {
      throw new FoodLogApiError(error.message, error.isNetworkError);
    }
    throw new FoodLogApiError(error instanceof Error ? error.message : "Error inesperado");
  }
}

/** The user's meals, newest first. */
export async function listFoodLogs(): Promise<FoodLog[]> {
  const rows = await call<FoodLogRow[]>("GET");
  return rows.map(toFoodLog);
}

export async function addFoodLog(input: FoodLogInput): Promise<FoodLog> {
  return toFoodLog(await call<FoodLogRow>("POST", { input }));
}

export async function updateFoodLog(id: string, input: FoodLogInput): Promise<FoodLog> {
  return toFoodLog(await call<FoodLogRow>("PUT", { id, input }));
}

export async function deleteFoodLog(id: string): Promise<void> {
  await call<null>("DELETE", { id });
}

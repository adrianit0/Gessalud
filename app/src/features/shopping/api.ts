import { DataGatewayError, invokeRest, type HttpMethod } from "@/lib/data-gateway";
import type { Unit } from "@/features/foods/schemas";

export interface ShoppingItem {
  id: string;
  foodId: string | null;
  name: string;
  quantity: number;
  unit: Unit;
  isBought: boolean;
  archivedAt: string | null;
  createdAt: string;
}

/** A line to add to the list from a recipe ingredient. */
export interface SendItem {
  foodId: string | null;
  name: string;
  quantity: number;
  unit: Unit;
}

export class ShoppingApiError extends Error {
  constructor(
    message: string,
    readonly isNetworkError = false,
  ) {
    super(message);
    this.name = "ShoppingApiError";
  }
}

interface ShoppingItemRow {
  id: string;
  food_id: string | null;
  name: string;
  quantity: number | string;
  unit: Unit;
  is_bought: boolean;
  archived_at: string | null;
  created_at: string;
}

function toShoppingItem(row: ShoppingItemRow): ShoppingItem {
  return {
    id: row.id,
    foodId: row.food_id,
    name: row.name,
    quantity: Number(row.quantity),
    unit: row.unit,
    isBought: row.is_bought,
    archivedAt: row.archived_at,
    createdAt: row.created_at,
  };
}

async function call<T>(method: HttpMethod, body?: Record<string, unknown>): Promise<T> {
  try {
    return await invokeRest<T>("gessalud-shopping", method, body);
  } catch (error) {
    if (error instanceof DataGatewayError) {
      throw new ShoppingApiError(error.message, error.isNetworkError);
    }
    throw new ShoppingApiError(error instanceof Error ? error.message : "Error inesperado");
  }
}

/** Active (non-archived) shopping items, newest first. */
export async function listShoppingItems(): Promise<ShoppingItem[]> {
  const rows = await call<ShoppingItemRow[]>("GET");
  return rows.map(toShoppingItem);
}

/** Adds a recipe's ingredients, merging same food + unit; returns the list. */
export async function sendToShopping(items: SendItem[]): Promise<ShoppingItem[]> {
  const rows = await call<ShoppingItemRow[]>("POST", { items });
  return rows.map(toShoppingItem);
}

/** Edits a line's quantity and/or its bought flag. */
export async function updateShoppingItem(
  id: string,
  patch: { quantity?: number; isBought?: boolean },
): Promise<ShoppingItem> {
  return toShoppingItem(await call<ShoppingItemRow>("PUT", { id, ...patch }));
}

/** "Compra completa": archives the bought lines; returns the remaining list. */
export async function archiveBoughtItems(): Promise<ShoppingItem[]> {
  const rows = await call<ShoppingItemRow[]>("PATCH");
  return rows.map(toShoppingItem);
}

export async function deleteShoppingItem(id: string): Promise<void> {
  await call<null>("DELETE", { id });
}

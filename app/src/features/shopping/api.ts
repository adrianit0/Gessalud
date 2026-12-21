import { DataGatewayError, invokeRest, type HttpMethod } from "@/lib/data-gateway";
import type { Unit } from "@/features/foods/schemas";

export interface ShoppingItem {
  id: string;
  foodId: string | null;
  name: string;
  /** Optional since It-20: a quick add is only a name (quantity and unit go together). */
  quantity: number | null;
  unit: Unit | null;
  isBought: boolean;
  archivedAt: string | null;
  createdAt: string;
}

/** A line to add to the list: a recipe ingredient or a product of the «Añadir» sheet. */
export interface SendItem {
  foodId: string | null;
  name: string;
  quantity: number | null;
  unit: Unit | null;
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
  quantity: number | string | null;
  unit: Unit | null;
  is_bought: boolean;
  archived_at: string | null;
  created_at: string;
}

function toShoppingItem(row: ShoppingItemRow): ShoppingItem {
  const hasQuantity = row.quantity !== null && row.unit !== null;
  return {
    id: row.id,
    foodId: row.food_id,
    name: row.name,
    quantity: hasQuantity ? Number(row.quantity) : null,
    unit: hasQuantity ? row.unit : null,
    isBought: row.is_bought,
    archivedAt: row.archived_at,
    createdAt: row.created_at,
  };
}

async function call<T>(
  method: HttpMethod,
  body?: Record<string, unknown>,
  query?: Record<string, string>,
): Promise<T> {
  try {
    return await invokeRest<T>("gessalud-shopping", method, body, query);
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

/**
 * The latest lines added (archived included), newest first: the «Recientes»
 * of the «Añadir» sheet (what is usually bought).
 */
export async function listRecentShoppingItems(): Promise<ShoppingItem[]> {
  const rows = await call<ShoppingItemRow[]>("GET", undefined, { recent: "1" });
  return rows.map(toShoppingItem);
}

/**
 * Adds lines (a recipe's ingredients or products of the «Añadir» sheet). A
 * product already pending is not duplicated: same unit sums, a line without
 * quantity takes the new one. Returns the active list.
 */
export async function sendToShopping(items: SendItem[]): Promise<ShoppingItem[]> {
  const rows = await call<ShoppingItemRow[]>("POST", { items });
  return rows.map(toShoppingItem);
}

/** Edits a line's quantity and unit (null = sin cantidad) and/or its bought flag. */
export async function updateShoppingItem(
  id: string,
  patch: { quantity?: number | null; unit?: Unit | null; isBought?: boolean },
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

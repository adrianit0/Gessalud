"use client";

import { Plus, ShoppingCart } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { BottomSheet } from "@/components/bottom-sheet";
import { EmptyState } from "@/components/empty-state";
import { useLocalData } from "@/features/diary/local-data-provider";
import { useFoods } from "@/features/diary/local-hooks";
import { clearQuickAdd, peekQuickAdd, subscribeQuickAdd } from "@/features/diary/quick-add";
import type { Food } from "@/features/foods/api";
import { createFood } from "@/features/foods/repository";
import type { FoodInput, Unit } from "@/features/foods/schemas";
import { resolveBarcode } from "@/features/scanner/lookup";
import { useRegisterPageRefresh, useResource } from "@/features/shared/data-cache";
import { shoppingItemsResource, shoppingRecentResource } from "@/features/shared/resources";
import { AddShoppingSheet } from "@/features/shopping/add-shopping-sheet";
import {
  archiveBoughtItems,
  deleteShoppingItem,
  sendToShopping,
  ShoppingApiError,
  updateShoppingItem,
  type SendItem,
  type ShoppingItem,
} from "@/features/shopping/api";
import { pendingProductKeys } from "@/features/shopping/schemas";
import { ShoppingRow } from "@/features/shopping/shopping-row";

function networkMessage(error: unknown, fallback: string): string {
  return error instanceof ShoppingApiError && error.isNetworkError
    ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
    : fallback;
}

interface AddPanelProps {
  items: ShoppingItem[];
  onListChange: (items: ShoppingItem[]) => void;
}

/**
 * Content of the «Añadir a la compra» sheet. «Recientes» is only fetched when
 * the sheet opens for the first time (ADR-005, cuota de Edge Functions).
 */
function AddPanel({ items, onListChange }: AddPanelProps) {
  const { db, requestSync } = useLocalData();
  const foods = useFoods();
  const recentRes = useResource(shoppingRecentResource);

  async function handleAdd(toAdd: SendItem[]) {
    const list = await sendToShopping(toAdd);
    onListChange(list);
    // The new lines go on top of «Recientes» (no refetch).
    if (recentRes.loaded) {
      recentRes.setData([...list, ...(recentRes.data ?? [])]);
    }
  }

  async function handleCreateFood(input: FoodInput): Promise<Food> {
    const food = await createFood(db, input);
    void requestSync();
    return food;
  }

  return (
    <AddShoppingSheet
      foods={foods}
      recent={recentRes.data}
      recentError={recentRes.error}
      pendingKeys={pendingProductKeys(items)}
      onAdd={handleAdd}
      onCreateFood={handleCreateFood}
      onResolveBarcode={(code) => resolveBarcode(db, code)}
    />
  );
}

export default function ShoppingPage() {
  const itemsRes = useResource(shoppingItemsResource);
  useRegisterPageRefresh(itemsRes.refresh);

  const items = itemsRes.data ?? [];
  const boughtCount = items.filter((item) => item.isBought).length;

  // The bottom bar "+" → «Compra» opens the sheet here (It-20).
  const [showAdd, setShowAdd] = useState(() => peekQuickAdd() === "shopping");
  const closeAdd = useCallback(() => setShowAdd(false), []);
  useEffect(() => {
    if (peekQuickAdd() === "shopping") {
      clearQuickAdd();
    }
    return subscribeQuickAdd((kind) => {
      if (kind !== "shopping") {
        return;
      }
      clearQuickAdd();
      setShowAdd(true);
    });
  }, []);

  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [archiving, setArchiving] = useState(false);

  function replace(saved: ShoppingItem) {
    itemsRes.setData((itemsRes.data ?? []).map((item) => (item.id === saved.id ? saved : item)));
  }

  async function toggleBought(item: ShoppingItem) {
    setActionError(null);
    setBusyId(item.id);
    try {
      replace(await updateShoppingItem(item.id, { isBought: !item.isBought }));
    } catch (error) {
      setActionError(networkMessage(error, "No se pudo actualizar el producto."));
    } finally {
      setBusyId(null);
    }
  }

  async function saveQuantity(item: ShoppingItem, quantity: number | null, unit: Unit | null) {
    setActionError(null);
    setBusyId(item.id);
    try {
      replace(await updateShoppingItem(item.id, { quantity, unit }));
    } catch (error) {
      setActionError(networkMessage(error, "No se pudo actualizar la cantidad."));
      throw error;
    } finally {
      setBusyId(null);
    }
  }

  async function remove(item: ShoppingItem) {
    setActionError(null);
    setBusyId(item.id);
    try {
      await deleteShoppingItem(item.id);
      itemsRes.setData((itemsRes.data ?? []).filter((row) => row.id !== item.id));
    } catch (error) {
      setActionError(networkMessage(error, "No se pudo eliminar el producto."));
    } finally {
      setBusyId(null);
    }
  }

  async function completePurchase() {
    setActionError(null);
    setArchiving(true);
    try {
      itemsRes.setData(await archiveBoughtItems());
    } catch (error) {
      setActionError(networkMessage(error, "No se pudo completar la compra."));
    } finally {
      setArchiving(false);
    }
  }

  const addSheet = showAdd ? (
    <BottomSheet title="Añadir a la compra" onClose={closeAdd}>
      <AddPanel items={items} onListChange={itemsRes.setData} />
    </BottomSheet>
  ) : null;

  if (!itemsRes.loaded && itemsRes.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando la lista…</p>
        {addSheet}
      </div>
    );
  }

  if (!itemsRes.loaded && itemsRes.error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {itemsRes.error}
        </p>
        <button
          type="button"
          onClick={() => void itemsRes.refresh()}
          className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-accent"
        >
          Reintentar
        </button>
      </div>
    );
  }

  const addButton = (
    <button
      type="button"
      onClick={() => setShowAdd(true)}
      aria-haspopup="dialog"
      className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
    >
      <Plus aria-hidden className="size-4" />
      Añadir productos
    </button>
  );

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      {actionError ? (
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {actionError}
        </p>
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="Tu lista de la compra está vacía"
          description="Añade productos de tus alimentos, escanea un código de barras o apunta solo el nombre. También puedes enviar los ingredientes de una receta con «Enviar a comprar»."
        >
          {addButton}
        </EmptyState>
      ) : (
        <>
          {addButton}
          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <ShoppingRow
                key={item.id}
                item={item}
                busy={busyId === item.id}
                onToggleBought={() => void toggleBought(item)}
                onRemove={() => void remove(item)}
                onSaveQuantity={(quantity, unit) => saveQuantity(item, quantity, unit)}
              />
            ))}
          </ul>

          <button
            type="button"
            onClick={() => void completePurchase()}
            disabled={archiving || boughtCount === 0}
            className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-accent disabled:opacity-50"
          >
            {archiving
              ? "Archivando…"
              : boughtCount === 0
                ? "Compra completa (marca lo comprado)"
                : `Compra completa (${boughtCount})`}
          </button>
        </>
      )}
      {addSheet}
    </div>
  );
}

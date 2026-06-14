"use client";

import { Check, Pencil, ShoppingCart, Trash2 } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { unitLabels } from "@/features/foods/schemas";
import { useRegisterPageRefresh, useResource } from "@/features/shared/data-cache";
import { shoppingItemsResource } from "@/features/shared/resources";
import {
  archiveBoughtItems,
  deleteShoppingItem,
  ShoppingApiError,
  updateShoppingItem,
  type ShoppingItem,
} from "@/features/shopping/api";
import { shoppingQuantitySchema } from "@/features/shopping/schemas";

function networkMessage(error: unknown, fallback: string): string {
  return error instanceof ShoppingApiError && error.isNetworkError
    ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
    : fallback;
}

export default function ShoppingPage() {
  const itemsRes = useResource(shoppingItemsResource);
  useRegisterPageRefresh(itemsRes.refresh);

  const items = itemsRes.data ?? [];
  const boughtCount = items.filter((item) => item.isBought).length;

  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  function replace(saved: ShoppingItem) {
    itemsRes.setData((itemsRes.data ?? []).map((item) => (item.id === saved.id ? saved : item)));
  }

  async function toggleBought(item: ShoppingItem) {
    setActionError(null);
    setBusyId(item.id);
    try {
      replace(await updateShoppingItem(item.id, { isBought: !item.isBought }));
    } catch (error) {
      setActionError(networkMessage(error, "No se pudo actualizar el ítem."));
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(item: ShoppingItem) {
    setEditingId(item.id);
    setEditValue(String(item.quantity));
    setEditError(null);
  }

  async function saveEdit(item: ShoppingItem) {
    const parsed = shoppingQuantitySchema.safeParse(editValue);
    if (!parsed.success) {
      setEditError(parsed.error.issues[0]?.message ?? "Cantidad no válida");
      return;
    }
    setActionError(null);
    setBusyId(item.id);
    try {
      replace(await updateShoppingItem(item.id, { quantity: parsed.data }));
      setEditingId(null);
    } catch (error) {
      setActionError(networkMessage(error, "No se pudo actualizar la cantidad."));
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
      setActionError(networkMessage(error, "No se pudo eliminar el ítem."));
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

  if (!itemsRes.loaded && itemsRes.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando la lista…</p>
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
          description="Envía los ingredientes de una receta a la compra desde la pantalla de Recetas con «Enviar a comprar»."
        />
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {items.map((item) => {
              const isEditing = editingId === item.id;
              return (
                <li
                  key={item.id}
                  className="flex items-center gap-2 rounded-xl border border-border bg-surface p-3"
                >
                  <button
                    type="button"
                    onClick={() => void toggleBought(item)}
                    disabled={busyId === item.id}
                    aria-pressed={item.isBought}
                    aria-label={
                      item.isBought ? `Desmarcar ${item.name}` : `Marcar ${item.name} comprado`
                    }
                    className={`flex size-8 shrink-0 items-center justify-center rounded-full border ${
                      item.isBought
                        ? "border-primary bg-primary text-white"
                        : "border-border text-muted"
                    } disabled:opacity-50`}
                  >
                    {item.isBought ? <Check aria-hidden className="size-4" /> : null}
                  </button>

                  <div className="flex flex-1 flex-col">
                    <span
                      className={`text-sm font-medium ${
                        item.isBought ? "text-muted line-through" : "text-foreground"
                      }`}
                    >
                      {item.name}
                    </span>
                    {isEditing ? (
                      <div className="mt-1 flex items-center gap-2">
                        <input
                          inputMode="decimal"
                          value={editValue}
                          autoFocus
                          onChange={(event) => setEditValue(event.target.value)}
                          aria-label={`Cantidad de ${item.name}`}
                          className="min-h-9 w-24 rounded-lg border border-border bg-surface-raised px-2 text-base text-foreground outline-none focus:border-accent"
                        />
                        <span className="text-xs text-muted">{unitLabels[item.unit]}</span>
                        <button
                          type="button"
                          onClick={() => void saveEdit(item)}
                          disabled={busyId === item.id}
                          className="min-h-9 rounded-lg bg-primary px-3 text-xs font-medium text-white active:bg-primary-strong disabled:opacity-50"
                        >
                          Guardar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="min-h-9 rounded-lg px-2 text-xs font-medium text-muted"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-muted">
                        {item.quantity} {unitLabels[item.unit]}
                        {item.isBought ? " · Comprado" : ""}
                      </span>
                    )}
                    {isEditing && editError ? (
                      <p className="mt-1 text-xs text-danger">{editError}</p>
                    ) : null}
                  </div>

                  {!isEditing ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        aria-label={`Editar cantidad de ${item.name}`}
                        className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-accent"
                      >
                        <Pencil aria-hidden className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void remove(item)}
                        disabled={busyId === item.id}
                        aria-label={`Eliminar ${item.name}`}
                        className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-danger disabled:opacity-50"
                      >
                        <Trash2 aria-hidden className="size-4" />
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            onClick={() => void completePurchase()}
            disabled={archiving || boughtCount === 0}
            className="min-h-11 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
          >
            {archiving
              ? "Archivando…"
              : boughtCount === 0
                ? "Compra completa (marca lo comprado)"
                : `Compra completa (${boughtCount})`}
          </button>
        </>
      )}
    </div>
  );
}

"use client";

import { Check, Pencil, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { unitLabels, unitValues, type Unit } from "@/features/foods/schemas";
import type { ShoppingItem } from "@/features/shopping/api";
import {
  formatShoppingQuantity,
  optionalShoppingQuantitySchema,
} from "@/features/shopping/schemas";

interface ShoppingRowProps {
  item: ShoppingItem;
  busy: boolean;
  onToggleBought: () => void;
  onRemove: () => void;
  /** Saves the quantity and unit (null + null = sin cantidad); throws on error. */
  onSaveQuantity: (quantity: number | null, unit: Unit | null) => Promise<void>;
}

/**
 * A line of the shopping list: bought check, name with its quantity and unit
 * (ud / ml / gr), and the pencil to edit them in place, plus delete.
 */
export function ShoppingRow({
  item,
  busy,
  onToggleBought,
  onRemove,
  onSaveQuantity,
}: ShoppingRowProps) {
  const fieldId = useId();
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState<Unit>("ud");
  const [error, setError] = useState<string | null>(null);

  const quantity = formatShoppingQuantity(item);
  const detail = [quantity, item.isBought ? "Comprado" : null].filter(Boolean).join(" · ");

  function startEdit() {
    setValue(item.quantity !== null ? String(item.quantity).replace(".", ",") : "");
    setUnit(item.unit ?? "ud");
    setError(null);
    setIsEditing(true);
  }

  async function save() {
    const parsed = optionalShoppingQuantitySchema.safeParse(value);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Cantidad no válida");
      return;
    }
    setError(null);
    try {
      await onSaveQuantity(parsed.data, parsed.data === null ? null : unit);
      setIsEditing(false);
    } catch {
      // The page shows the error; the typed value stays to retry.
    }
  }

  const errorId = `${fieldId}-error`;

  return (
    <li className="flex items-center gap-2 rounded-xl border border-border bg-surface p-3">
      <button
        type="button"
        onClick={onToggleBought}
        disabled={busy}
        aria-pressed={item.isBought}
        aria-label={item.isBought ? `Desmarcar ${item.name}` : `Marcar ${item.name} comprado`}
        className={`flex size-8 shrink-0 items-center justify-center rounded-full border ${
          item.isBought ? "border-primary bg-primary text-white" : "border-border text-muted"
        } disabled:opacity-50`}
      >
        {item.isBought ? <Check aria-hidden className="size-4" /> : null}
      </button>

      <div className="flex min-w-0 flex-1 flex-col">
        <span
          className={`text-sm font-medium break-words ${
            item.isBought ? "text-muted line-through" : "text-foreground"
          }`}
        >
          {item.name}
        </span>
        {isEditing ? (
          <form
            className="mt-1 flex flex-wrap items-center gap-2"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <input
              id={fieldId}
              inputMode="decimal"
              enterKeyHint="done"
              autoComplete="off"
              autoFocus
              value={value}
              placeholder="Sin cantidad"
              onChange={(event) => setValue(event.target.value)}
              aria-label={`Cantidad de ${item.name}`}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              className="min-h-9 w-24 rounded-lg border border-border bg-surface-raised px-2 text-base text-foreground outline-none focus:border-accent"
            />
            <select
              value={unit}
              onChange={(event) => setUnit(event.target.value as Unit)}
              aria-label={`Unidad de ${item.name}`}
              className="min-h-9 rounded-lg border border-border bg-surface-raised px-2 text-sm text-foreground outline-none focus:border-accent"
            >
              {unitValues.map((option) => (
                <option key={option} value={option}>
                  {unitLabels[option]}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={busy}
              className="min-h-9 rounded-lg bg-primary px-3 text-xs font-medium text-white active:bg-primary-strong disabled:opacity-50"
            >
              {busy ? "Guardando…" : "Guardar"}
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="min-h-9 rounded-lg px-2 text-xs font-medium text-muted"
            >
              Cancelar
            </button>
          </form>
        ) : detail ? (
          <span className="text-xs text-muted">{detail}</span>
        ) : null}
        {isEditing && error ? (
          <p id={errorId} role="alert" className="mt-1 text-xs text-danger">
            {error}
          </p>
        ) : null}
      </div>

      {!isEditing ? (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={startEdit}
            aria-label={`Editar cantidad de ${item.name}`}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-accent"
          >
            <Pencil aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            disabled={busy}
            aria-label={`Eliminar ${item.name}`}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-danger disabled:opacity-50"
          >
            <Trash2 aria-hidden className="size-4" />
          </button>
        </div>
      ) : null}
    </li>
  );
}

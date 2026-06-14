"use client";

import { ChevronDown, Plus, X } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Food } from "@/features/foods/api";
import { FoodForm } from "@/features/foods/food-form";
import type { FoodInput } from "@/features/foods/schemas";

interface FoodSelectorProps {
  /** Active foods (deleted ones are filtered out by the caller). */
  foods: Food[];
  value: string;
  /** Display name for the current value (resolves deleted foods in edit mode). */
  selectedName?: string;
  onChange: (foodId: string) => void;
  /** Creates a food and returns it; the selector then selects it. */
  onCreateFood: (input: FoodInput) => Promise<Food>;
  error?: string;
}

/** Removes diacritics and lowercases for accent-insensitive search. */
function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/**
 * Searchable food picker for recipe ingredients. The catalog can be large, so
 * it autocompletes by name instead of a long native <select>. "Nuevo alimento"
 * opens a modal (not an inline form) so growing the page form with extra fields
 * can't cause hydration mismatches mid-typing.
 */
export function FoodSelector({
  foods,
  value,
  selectedName,
  onChange,
  onCreateFood,
  error,
}: FoodSelectorProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const listId = useId();
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentName = selectedName ?? foods.find((food) => food.id === value)?.name ?? "";

  const matches = useMemo(() => {
    const q = normalize(query.trim());
    const list = q === "" ? foods : foods.filter((food) => normalize(food.name).includes(q));
    return list.slice(0, 50);
  }, [foods, query]);

  function selectFood(foodId: string) {
    onChange(foodId);
    setOpen(false);
    setQuery("");
  }

  async function handleCreate(input: FoodInput) {
    const created = await onCreateFood(input);
    onChange(created.id);
    setShowNew(false);
    setOpen(false);
    setQuery("");
  }

  // Close after the click on a list option had a chance to register.
  function scheduleClose() {
    blurTimer.current = setTimeout(() => setOpen(false), 120);
  }
  function cancelClose() {
    if (blurTimer.current) {
      clearTimeout(blurTimer.current);
      blurTimer.current = null;
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="relative">
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-label="Alimento"
          aria-invalid={Boolean(error)}
          autoComplete="off"
          placeholder="Busca un alimento…"
          value={open ? query : currentName}
          onFocus={() => {
            setOpen(true);
            setQuery("");
          }}
          onBlur={scheduleClose}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          className="min-h-11 w-full rounded-lg border border-border bg-surface-raised px-3 pr-10 text-base text-foreground outline-none focus:border-accent aria-[invalid=true]:border-danger"
        />
        {value && !open ? (
          <button
            type="button"
            aria-label="Quitar alimento"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => selectFood("")}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : (
          <ChevronDown
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted"
          />
        )}

        {open ? (
          <ul
            id={listId}
            role="listbox"
            onMouseDown={cancelClose}
            className="absolute z-10 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-border bg-surface shadow-lg"
          >
            {matches.map((food) => (
              <li key={food.id} role="option" aria-selected={food.id === value}>
                <button
                  type="button"
                  onClick={() => selectFood(food.id)}
                  className={`flex min-h-11 w-full items-center px-3 text-left text-base ${
                    food.id === value ? "text-accent" : "text-foreground"
                  } hover:bg-surface-raised`}
                >
                  {food.name}
                </button>
              </li>
            ))}
            {matches.length === 0 ? (
              <li className="px-3 py-2 text-sm text-muted">Sin resultados</li>
            ) : null}
            <li className="border-t border-border">
              <button
                type="button"
                onClick={() => {
                  setShowNew(true);
                  setOpen(false);
                }}
                className="flex min-h-11 w-full items-center gap-1 px-3 text-left text-sm font-medium text-accent"
              >
                <Plus aria-hidden className="size-4" />
                Nuevo alimento
              </button>
            </li>
          </ul>
        ) : null}
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {/* Rendered through a portal to document.body so the food form's <form>
          is not nested inside the recipe wizard's <form> (nested forms trigger
          a native submit/navigation in the WebView, tripping the leave guard
          and wiping the recipe in progress). */}
      {showNew && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Nuevo alimento"
              className="fixed inset-0 z-30 flex items-end justify-center bg-black/50 p-4 sm:items-center"
            >
              <div className="w-full max-w-md rounded-xl border border-border bg-surface p-5">
                <p className="mb-3 text-base font-semibold">Nuevo alimento</p>
                <FoodForm
                  submitLabel="Crear alimento"
                  submittingLabel="Creando…"
                  onSubmit={handleCreate}
                  onCancel={() => setShowNew(false)}
                />
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

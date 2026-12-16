"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Check, Pencil, Soup, Trash2, X } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { useLocalData } from "@/features/diary/local-data-provider";
import { formatGramsValue, formatKcalValue, sumNutrients } from "@/features/diary/nutrition";
import {
  deleteSavedMeal,
  listSavedMeals,
  renameSavedMeal,
  type SavedMeal,
} from "@/features/diary/saved-meals";
import { useRegisterPageRefresh } from "@/features/shared/data-cache";

function mealTotals(meal: SavedMeal) {
  return sumNutrients(meal.items.map((item) => ({ ...item, deletedAt: null })));
}

/**
 * "Mis comidas" (It-9): saved meals, created with "Guardar como comida" in the
 * diary. Rename or delete them here; add them from the diary's "+" sheet.
 * Local-first (ADR-007).
 */
export default function SavedMealsPage() {
  const { db, requestSync, refresh } = useLocalData();
  const meals = useLiveQuery(() => listSavedMeals(db), [db]);
  useRegisterPageRefresh(refresh);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  async function handleRename(meal: SavedMeal) {
    if (name.trim() === "") {
      return;
    }
    await renameSavedMeal(db, meal.id, name);
    setEditingId(null);
    void requestSync();
  }

  async function handleDelete(meal: SavedMeal) {
    if (!window.confirm(`¿Borrar la comida guardada "${meal.name}"? El diario no cambia.`)) {
      return;
    }
    await deleteSavedMeal(db, meal.id);
    void requestSync();
  }

  if (meals === undefined) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando comidas…</p>
      </div>
    );
  }

  if (meals.length === 0) {
    return (
      <EmptyState
        icon={Soup}
        title="Aún no tienes comidas guardadas"
        description="En el Diario, abre las opciones (···) de una comida y pulsa «Guardar como comida». Después podrás añadirla con un toque."
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-3 p-4">
      {meals.map((meal) => {
        const totals = mealTotals(meal);
        const isEditing = editingId === meal.id;
        const isExpanded = expandedId === meal.id;
        return (
          <section key={meal.id} className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center gap-2">
              {isEditing ? (
                <form
                  className="flex flex-1 items-center gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleRename(meal);
                  }}
                >
                  <label htmlFor={`rename-${meal.id}`} className="sr-only">
                    Nuevo nombre
                  </label>
                  <input
                    id={`rename-${meal.id}`}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={80}
                    className="min-h-11 flex-1 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent"
                  />
                  <button
                    type="submit"
                    aria-label="Guardar nombre"
                    className="flex size-11 items-center justify-center rounded-lg border border-border text-accent"
                  >
                    <Check aria-hidden className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    aria-label="Cancelar"
                    className="flex size-11 items-center justify-center rounded-lg border border-border text-muted"
                  >
                    <X aria-hidden className="size-4" />
                  </button>
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedId(isExpanded ? null : meal.id)}
                    className="flex min-h-11 flex-1 flex-col justify-center text-left"
                  >
                    <span className="text-base font-semibold">{meal.name}</span>
                    <span className="text-xs text-muted">
                      {meal.items.length} {meal.items.length === 1 ? "alimento" : "alimentos"} ·{" "}
                      {formatKcalValue(totals.kcal)} kcal · C {formatGramsValue(totals.carbs)} · G{" "}
                      {formatGramsValue(totals.fat)} · P {formatGramsValue(totals.protein)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(meal.id);
                      setName(meal.name);
                    }}
                    aria-label={`Renombrar ${meal.name}`}
                    className="flex size-11 items-center justify-center rounded-lg border border-border text-accent"
                  >
                    <Pencil aria-hidden className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(meal)}
                    aria-label={`Borrar ${meal.name}`}
                    className="flex size-11 items-center justify-center rounded-lg border border-border text-danger"
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </>
              )}
            </div>
            {isExpanded ? (
              <ul className="mt-3 divide-y divide-border border-t border-border">
                {meal.items.map((item, index) => (
                  <li key={index} className="flex justify-between gap-3 py-2 text-sm">
                    <span className="truncate">{item.name ?? "Registro rápido"}</span>
                    <span className="shrink-0 text-muted">{formatKcalValue(item.kcal)} kcal</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

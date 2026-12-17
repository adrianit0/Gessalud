"use client";

import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import { FormField } from "@/components/form-field";
import type { Food } from "@/features/foods/api";
import { defaultPortion, portionOptions, type Portion } from "@/features/foods/nutrition";
import { parseDecimal } from "@/features/foods/schemas";
import { buildFoodEntry, buildRecipeEntry, foodDisplayName } from "@/features/diary/from-catalog";
import { formatGramsValue, formatKcalValue } from "@/features/diary/nutrition";
import {
  mealLabels,
  mealValues,
  type Meal,
  type NewEntryInput,
  type Nutrients,
} from "@/features/diary/schemas";
import type { ScannedProduct } from "@/features/scanner/product";
import { buildScanEntry, productAsFood } from "@/features/scanner/to-food";

export type PickerTarget =
  | { kind: "food"; food: Food }
  /** A scanned product not in "Mis alimentos" (It-16): logged without a food. */
  | { kind: "scan"; product: ScannedProduct }
  | {
      kind: "recipe";
      recipe: { id: string; name: string };
      perServing: Nutrients & { complete: boolean };
    };

interface PortionPickerProps {
  target: PickerTarget;
  date: string;
  initialMeal: Meal;
  defaultTime: string;
  onAdd: (input: NewEntryInput) => Promise<void>;
}

const RECIPE_PORTION: Portion = { id: "serving", label: "Ración", size: 1 };

/**
 * Choose the portion (g, ml, unit, 100 g/ml or the defined serving; servings
 * for a recipe) and how many, with the values recalculated live before adding.
 */
export function PortionPicker({
  target,
  date,
  initialMeal,
  defaultTime,
  onAdd,
}: PortionPickerProps) {
  // A scanned product behaves like a food for the portions (values per 100 g/ml).
  const food =
    target.kind === "food"
      ? target.food
      : target.kind === "scan"
        ? productAsFood(target.product)
        : null;
  const options = food ? portionOptions(food) : [RECIPE_PORTION];
  const [portionId, setPortionId] = useState<Portion["id"]>(
    food ? defaultPortion(food).id : "serving",
  );
  const [count, setCount] = useState("1");
  const [meal, setMeal] = useState<Meal>(initialMeal);
  const [time, setTime] = useState(defaultTime);
  const [error, setError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const portion = options.find((option) => option.id === portionId) ?? options[0];
  const parsedCount = parseDecimal(count);
  const validCount =
    parsedCount !== null && Number.isFinite(parsedCount) && parsedCount > 0 && parsedCount <= 1000
      ? parsedCount
      : null;

  const slot = { entryDate: date, meal, entryTime: time || null };
  const preview: NewEntryInput | null =
    validCount === null
      ? null
      : target.kind === "food"
        ? buildFoodEntry(target.food, portion, validCount, slot)
        : target.kind === "scan"
          ? buildScanEntry(target.product, portion, validCount, slot)
          : buildRecipeEntry(target.recipe, target.perServing, validCount, slot);

  const kcalUnknown =
    target.kind === "recipe" ? !target.perServing.complete : food?.caloriesReference === null;

  async function handleAdd(event: React.FormEvent) {
    event.preventDefault();
    if (!preview) {
      setError("Introduce un número de raciones mayor que 0");
      return;
    }
    setError(null);
    setIsAdding(true);
    try {
      await onAdd(preview);
    } finally {
      setIsAdding(false);
    }
  }

  const title = food ? foodDisplayName(food) : target.kind === "recipe" ? target.recipe.name : "";

  return (
    <form onSubmit={handleAdd} noValidate className="flex flex-col gap-4">
      <h3 className="text-lg font-semibold">{title}</h3>

      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="portion-size" className="text-sm font-medium">
            Ración
          </label>
          <select
            id="portion-size"
            value={portion.id}
            onChange={(event) => setPortionId(event.target.value as Portion["id"])}
            disabled={options.length === 1}
            className="min-h-11 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent disabled:opacity-80"
          >
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <FormField
          id="portion-count"
          label="Cantidad"
          value={count}
          onChange={setCount}
          inputMode="decimal"
          error={error ?? undefined}
        />
      </div>

      <section
        aria-label="Valores de esta ración"
        aria-live="polite"
        className="flex flex-col gap-2 rounded-xl bg-surface-raised p-4"
      >
        {preview ? (
          <>
            <p>
              <span className="text-2xl font-bold">{formatKcalValue(preview.kcal)}</span>{" "}
              <span className="text-sm text-muted">kcal</span>
            </p>
            <p className="text-sm text-muted">
              <span aria-hidden className="text-carbs">
                ●
              </span>{" "}
              Carbohidratos {formatGramsValue(preview.carbs ?? 0)} g ·{" "}
              <span aria-hidden className="text-fat">
                ●
              </span>{" "}
              Grasas {formatGramsValue(preview.fat ?? 0)} g ·{" "}
              <span aria-hidden className="text-protein">
                ●
              </span>{" "}
              Proteínas {formatGramsValue(preview.protein ?? 0)} g
            </p>
          </>
        ) : (
          <p className="text-sm text-muted">Introduce una cantidad para ver los valores.</p>
        )}
        {kcalUnknown ? (
          <p className="flex gap-2 text-xs text-warning">
            <TriangleAlert aria-hidden className="size-4 shrink-0" />
            {target.kind === "food"
              ? "Este alimento aún no tiene calorías: se registrará con 0 kcal."
              : target.kind === "scan"
                ? "Open Food Facts no tiene las calorías de este producto: se registrará con 0 kcal."
                : "A algún ingrediente le faltan calorías: el total puede quedarse corto."}
          </p>
        ) : null}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="portion-meal" className="text-sm font-medium">
            Comida
          </label>
          <select
            id="portion-meal"
            value={meal}
            onChange={(event) => setMeal(event.target.value as Meal)}
            className="min-h-11 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent"
          >
            {mealValues.map((value) => (
              <option key={value} value={value}>
                {mealLabels[value]}
              </option>
            ))}
          </select>
        </div>
        <FormField id="portion-time" label="Hora" type="time" value={time} onChange={setTime} />
      </div>

      <button
        type="submit"
        disabled={isAdding}
        className="min-h-11 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-60"
      >
        {isAdding ? "Añadiendo…" : "Añadir"}
      </button>
    </form>
  );
}

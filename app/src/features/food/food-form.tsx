"use client";

import { useMemo, useState } from "react";
import { FormField } from "@/components/form-field";
import type { Food } from "@/features/foods/api";
import {
  formatKcal,
  recipeCaloriesPerServing,
  recipeTotalCalories,
} from "@/features/foods/calories";
import { FoodSelector } from "@/features/foods/food-selector";
import { parseDecimal, unitLabels, type FoodInput } from "@/features/foods/schemas";
import { foodMealCalories, recipeMealCalories } from "@/features/food/calories";
import {
  mealTypeLabels,
  mealTypeValues,
  sourceLabels,
  sourceValues,
  type FoodLogInput,
  type MealSource,
  type MealType,
} from "@/features/food/schemas";
import { FoodLogApiError } from "@/features/food/api";
import type { Recipe } from "@/features/recipes/api";
import { todayIsoDate } from "@/lib/dates";

export interface FoodFormValues {
  source: MealSource;
  eatenAt: string;
  mealType: "" | MealType;
  recipeId: string;
  servings: string;
  foodId: string;
  quantity: string;
  description: string;
  calories: string;
  note: string;
}

export function emptyFoodValues(): FoodFormValues {
  return {
    source: "recipe",
    eatenAt: todayIsoDate(),
    mealType: "",
    recipeId: "",
    servings: "1",
    foodId: "",
    quantity: "",
    description: "",
    calories: "",
    note: "",
  };
}

interface FoodFormProps {
  /** Finalized recipes only (drafts are not shown). */
  recipes: Recipe[];
  foods: Food[];
  foodsById: Map<string, Food>;
  onCreateFood: (input: FoodInput) => Promise<Food>;
  initial?: FoodFormValues;
  submitLabel: string;
  submittingLabel: string;
  onSubmit: (input: FoodLogInput) => Promise<void>;
  onCancel?: () => void;
}

/** Per-serving calories of a recipe, resolving foods (incl. deleted). */
function recipePerServing(recipe: Recipe, foodsById: Map<string, Food>): number | null {
  const resolved = recipe.ingredients.map((item) => {
    const food = foodsById.get(item.foodId);
    return {
      unit: food?.unit ?? "gr",
      caloriesReference: food?.caloriesReference ?? null,
      quantity: item.quantity,
    };
  });
  return recipeCaloriesPerServing(recipeTotalCalories(resolved), recipe.servings);
}

export function FoodForm({
  recipes,
  foods,
  foodsById,
  onCreateFood,
  initial,
  submitLabel,
  submittingLabel,
  onSubmit,
  onCancel,
}: FoodFormProps) {
  const [values, setValues] = useState<FoodFormValues>(initial ?? emptyFoodValues());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function set<K extends keyof FoodFormValues>(key: K, value: FoodFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  const selectedRecipe = recipes.find((recipe) => recipe.id === values.recipeId) ?? null;
  const selectedFood = foodsById.get(values.foodId) ?? null;

  // Live calorie preview from the current source.
  const previewCalories = useMemo<number | null>(() => {
    if (values.source === "recipe" && selectedRecipe) {
      const servings = parseDecimal(values.servings);
      if (servings === null || !Number.isFinite(servings) || servings <= 0) {
        return null;
      }
      return recipeMealCalories(recipePerServing(selectedRecipe, foodsById), servings);
    }
    if (values.source === "food" && selectedFood) {
      const quantity = parseDecimal(values.quantity);
      if (quantity === null || !Number.isFinite(quantity) || quantity <= 0) {
        return null;
      }
      return foodMealCalories(selectedFood.unit, selectedFood.caloriesReference, quantity);
    }
    if (values.source === "free") {
      const manual = parseDecimal(values.calories);
      return manual === null || !Number.isFinite(manual) ? null : manual;
    }
    return null;
  }, [values, selectedRecipe, selectedFood, foodsById]);

  function buildInput(): { input: FoodLogInput | null; errors: Record<string, string> } {
    const fieldErr: Record<string, string> = {};
    if (values.mealType === "") {
      fieldErr.mealType = "Elige el tipo de comida";
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(values.eatenAt) || values.eatenAt > todayIsoDate()) {
      fieldErr.eatenAt = "Introduce una fecha válida no futura";
    }

    let resolved: Partial<FoodLogInput> = {};
    if (values.source === "recipe") {
      const servings = parseDecimal(values.servings);
      if (values.recipeId === "" || !selectedRecipe) {
        fieldErr.recipeId = "Elige una receta";
      }
      if (servings === null || !Number.isFinite(servings) || servings <= 0) {
        fieldErr.servings = "Indica cuántas raciones (mayor que 0)";
      }
      if (selectedRecipe && servings && servings > 0) {
        resolved = {
          recipeId: selectedRecipe.id,
          description: selectedRecipe.name,
          servings,
          calories: recipeMealCalories(recipePerServing(selectedRecipe, foodsById), servings),
        };
      }
    } else if (values.source === "food") {
      const quantity = parseDecimal(values.quantity);
      if (values.foodId === "" || !selectedFood) {
        fieldErr.foodId = "Elige un alimento";
      }
      if (quantity === null || !Number.isFinite(quantity) || quantity <= 0) {
        fieldErr.quantity = "Indica la cantidad (mayor que 0)";
      }
      if (selectedFood && quantity && quantity > 0) {
        resolved = {
          foodId: selectedFood.id,
          description: selectedFood.name,
          quantity,
          unit: selectedFood.unit,
          calories: foodMealCalories(selectedFood.unit, selectedFood.caloriesReference, quantity),
        };
      }
    } else {
      const description = values.description.trim();
      if (description === "") {
        fieldErr.description = "Describe qué has comido";
      }
      const manual = parseDecimal(values.calories);
      if (
        values.calories.trim() !== "" &&
        (manual === null || !Number.isFinite(manual) || manual < 0)
      ) {
        fieldErr.calories = "Introduce unas calorías válidas (0 o más)";
      }
      if (description !== "") {
        resolved = {
          description,
          calories: values.calories.trim() === "" ? null : Math.round(manual as number),
        };
      }
    }

    if (Object.keys(fieldErr).length > 0) {
      return { input: null, errors: fieldErr };
    }

    const note = values.note.trim();
    const input: FoodLogInput = {
      recipeId: resolved.recipeId ?? null,
      foodId: resolved.foodId ?? null,
      eatenAt: new Date(`${values.eatenAt}T12:00:00`).toISOString(),
      mealType: values.mealType as MealType,
      description: resolved.description ?? null,
      calories: resolved.calories ?? null,
      quantity: resolved.quantity ?? null,
      unit: resolved.unit ?? null,
      servings: resolved.servings ?? null,
      note: note === "" ? null : note,
    };
    return { input, errors: {} };
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const { input, errors: fieldErr } = buildInput();
    if (!input) {
      setErrors(fieldErr);
      return;
    }
    setErrors({});
    setIsSubmitting(true);
    try {
      await onSubmit(input);
      if (!initial) {
        setValues(emptyFoodValues());
      }
    } catch (error) {
      setFormError(
        error instanceof FoodLogApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo guardar la comida. Inténtalo de nuevo más tarde.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {/* Source */}
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">¿Qué registras?</span>
        <div className="flex gap-2" role="radiogroup" aria-label="Origen de la comida">
          {sourceValues.map((source) => {
            const selected = values.source === source;
            return (
              <button
                key={source}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => set("source", source)}
                className={`min-h-11 flex-1 rounded-lg border px-3 text-sm font-medium ${
                  selected
                    ? "border-primary bg-primary text-white"
                    : "border-border text-muted active:bg-surface-raised"
                }`}
              >
                {sourceLabels[source]}
              </button>
            );
          })}
        </div>
      </div>

      {values.source === "recipe" ? (
        <>
          <div className="flex flex-col gap-1">
            <label htmlFor="mealRecipe" className="text-sm font-medium">
              Receta
            </label>
            <select
              id="mealRecipe"
              value={values.recipeId}
              onChange={(event) => set("recipeId", event.target.value)}
              aria-invalid={Boolean(errors.recipeId)}
              className="min-h-11 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent aria-[invalid=true]:border-danger"
            >
              <option value="">Elige una receta…</option>
              {recipes.map((recipe) => (
                <option key={recipe.id} value={recipe.id}>
                  {recipe.name}
                </option>
              ))}
            </select>
            {recipes.length === 0 ? (
              <p className="text-xs text-muted">
                No tienes recetas finalizadas. Usa «Alimento» o «Libre», o crea una receta.
              </p>
            ) : null}
            {errors.recipeId ? <p className="text-sm text-danger">{errors.recipeId}</p> : null}
          </div>
          <FormField
            id="mealServings"
            label="Raciones consumidas"
            inputMode="decimal"
            value={values.servings}
            onChange={(value) => set("servings", value)}
            error={errors.servings}
          />
        </>
      ) : null}

      {values.source === "food" ? (
        <>
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium">Alimento</span>
            <FoodSelector
              foods={foods}
              value={values.foodId}
              selectedName={selectedFood?.name}
              onChange={(foodId) => set("foodId", foodId)}
              onCreateFood={onCreateFood}
              error={errors.foodId}
            />
          </div>
          <FormField
            id="mealQuantity"
            label={`Cantidad${selectedFood ? ` (${unitLabels[selectedFood.unit]})` : ""}`}
            inputMode="decimal"
            value={values.quantity}
            onChange={(value) => set("quantity", value)}
            error={errors.quantity}
          />
        </>
      ) : null}

      {values.source === "free" ? (
        <>
          <FormField
            id="mealDescription"
            label="¿Qué has comido?"
            value={values.description}
            onChange={(value) => set("description", value)}
            error={errors.description}
          />
          <FormField
            id="mealCalories"
            label="Calorías aproximadas (opcional)"
            inputMode="numeric"
            value={values.calories}
            onChange={(value) => set("calories", value)}
            error={errors.calories}
          />
        </>
      ) : null}

      <p className="rounded-lg bg-surface-raised px-3 py-2 text-sm" aria-live="polite">
        <span className="text-muted">Calorías: </span>
        {previewCalories === null ? (
          <span className="font-semibold text-warning">desconocidas (!)</span>
        ) : (
          <span className="font-semibold text-accent">{formatKcal(previewCalories)}</span>
        )}
      </p>

      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">Tipo de comida</span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tipo de comida">
          {mealTypeValues.map((meal) => {
            const selected = values.mealType === meal;
            return (
              <button
                key={meal}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => set("mealType", meal)}
                className={`min-h-11 rounded-lg border px-3 text-sm font-medium ${
                  selected
                    ? "border-primary bg-primary text-white"
                    : "border-border text-muted active:bg-surface-raised"
                }`}
              >
                {mealTypeLabels[meal]}
              </button>
            );
          })}
        </div>
        {errors.mealType ? <p className="text-sm text-danger">{errors.mealType}</p> : null}
      </div>

      <FormField
        id="mealEatenAt"
        label="Fecha"
        type="date"
        value={values.eatenAt}
        onChange={(value) => set("eatenAt", value)}
        error={errors.eatenAt}
      />

      <div className="flex flex-col gap-1">
        <label htmlFor="mealNote" className="text-sm font-medium">
          Nota (opcional)
        </label>
        <textarea
          id="mealNote"
          value={values.note}
          onChange={(event) => set("note", event.target.value)}
          rows={2}
          className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-base text-foreground outline-none focus:border-accent"
        />
      </div>

      {formError ? (
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {formError}
        </p>
      ) : null}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="min-h-11 flex-1 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
        >
          {isSubmitting ? submittingLabel : submitLabel}
        </button>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-muted disabled:opacity-50"
          >
            Cancelar
          </button>
        ) : null}
      </div>
    </form>
  );
}

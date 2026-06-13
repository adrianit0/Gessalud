"use client";

import { ImagePlus, Trash2, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { FormField } from "@/components/form-field";
import { fieldErrors } from "@/features/auth/schemas";
import type { Food } from "@/features/foods/api";
import {
  formatKcal,
  recipeCaloriesPerServing,
  recipeTotalCalories,
} from "@/features/foods/calories";
import { FoodSelector } from "@/features/foods/food-selector";
import {
  ingredientSchema,
  parseDecimal,
  unitLabels,
  type FoodInput,
} from "@/features/foods/schemas";
import { RecipeApiError, type IngredientDraft } from "@/features/recipes/api";
import { RecipeImage } from "@/features/recipes/recipe-image";
import { recipeFinalBlocker, recipeMetaSchema } from "@/features/recipes/schemas";
import { useUnsavedGuard } from "@/features/recipes/use-unsaved-guard";

export interface IngredientRow {
  foodId: string;
  quantity: string;
}

export interface RecipeFormValues {
  name: string;
  description: string;
  servings: string;
  instructions: string;
  prepMinutes: string;
  ingredients: IngredientRow[];
}

export type ImageAction = { type: "keep" } | { type: "remove" } | { type: "replace"; file: File };

export function emptyRecipeValues(): RecipeFormValues {
  return {
    name: "",
    description: "",
    servings: "",
    instructions: "",
    prepMinutes: "",
    ingredients: [{ foodId: "", quantity: "" }],
  };
}

interface RecipeFormProps {
  /** Active foods for the ingredient selectors. */
  foods: Food[];
  /** Resolves any food (including deleted) for names and calorie preview. */
  foodsById: Map<string, Food>;
  onCreateFood: (input: FoodInput) => Promise<Food>;
  initial?: RecipeFormValues;
  existingImagePath?: string | null;
  /** Persists the recipe; `isDraft` decides draft vs final. */
  onSubmit: (
    meta: ReturnType<typeof recipeMetaSchema.parse>,
    isDraft: boolean,
    ingredients: IngredientDraft[],
    image: ImageAction,
  ) => Promise<void>;
  onCancel?: () => void;
}

export function RecipeForm({
  foods,
  foodsById,
  onCreateFood,
  initial,
  existingImagePath = null,
  onSubmit,
  onCancel,
}: RecipeFormProps) {
  const [values, setValues] = useState<RecipeFormValues>(initial ?? emptyRecipeValues());
  const [image, setImage] = useState<ImageAction>({ type: "keep" });
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [ingredientErrors, setIngredientErrors] = useState<Record<number, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<"draft" | "final" | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const baseline = useMemo(() => JSON.stringify(initial ?? emptyRecipeValues()), [initial]);
  const dirty = JSON.stringify(values) !== baseline || image.type !== "keep";

  function set<K extends keyof RecipeFormValues>(key: K, value: RecipeFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function setIngredient(index: number, patch: Partial<IngredientRow>) {
    setValues((current) => ({
      ...current,
      ingredients: current.ingredients.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    }));
  }

  function addIngredient() {
    setValues((current) => ({
      ...current,
      ingredients: [...current.ingredients, { foodId: "", quantity: "" }],
    }));
  }

  function removeIngredient(index: number) {
    setValues((current) => ({
      ...current,
      ingredients: current.ingredients.filter((_, i) => i !== index),
    }));
  }

  function pickImage(file: File | undefined) {
    if (!file) {
      return;
    }
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(URL.createObjectURL(file));
    setImage({ type: "replace", file });
  }

  function clearImage() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setImage({ type: "remove" });
  }

  // Live calorie preview from the rows that already have a food and quantity.
  const perServing = useMemo(() => {
    const resolved = values.ingredients
      .map((row) => {
        const food = foodsById.get(row.foodId);
        const quantity = parseDecimal(row.quantity);
        if (!food || quantity === null || !Number.isFinite(quantity) || quantity <= 0) {
          return null;
        }
        return {
          unit: food.unit,
          caloriesReference: food.caloriesReference,
          quantity,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
    if (resolved.length === 0) {
      return { value: null as number | null, hasRows: false };
    }
    const total = recipeTotalCalories(resolved);
    const servings = parseDecimal(values.servings);
    return { value: recipeCaloriesPerServing(total, servings), hasRows: true };
  }, [values.ingredients, values.servings, foodsById]);

  function collectIngredients(): { ingredients: IngredientDraft[]; valid: boolean } {
    const rowErrors: Record<number, string> = {};
    const ingredients: IngredientDraft[] = [];
    values.ingredients.forEach((row, index) => {
      const empty = row.foodId === "" && row.quantity.trim() === "";
      if (empty) {
        return;
      }
      const parsed = ingredientSchema.safeParse(row);
      if (!parsed.success) {
        rowErrors[index] =
          fieldErrors(parsed.error).quantity ??
          fieldErrors(parsed.error).foodId ??
          "Ingrediente no válido";
        return;
      }
      ingredients.push({ foodId: parsed.data.foodId, quantity: parsed.data.quantity });
    });
    setIngredientErrors(rowErrors);
    return { ingredients, valid: Object.keys(rowErrors).length === 0 };
  }

  async function persist(isDraft: boolean): Promise<boolean> {
    setFormError(null);
    const parsed = recipeMetaSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return false;
    }
    setErrors({});

    const { ingredients, valid } = collectIngredients();
    if (!valid) {
      return false;
    }
    if (!isDraft) {
      const blocker = recipeFinalBlocker(parsed.data, ingredients.length);
      if (blocker) {
        setFormError(blocker);
        return false;
      }
    }

    setSubmitting(isDraft ? "draft" : "final");
    try {
      await onSubmit(parsed.data, isDraft, ingredients, image);
      return true;
    } catch (error) {
      setFormError(
        error instanceof RecipeApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo guardar la receta. Inténtalo de nuevo más tarde.",
      );
      return false;
    } finally {
      setSubmitting(null);
    }
  }

  // Warn before leaving (section change / reload) with unsaved changes.
  const guard = useUnsavedGuard(dirty, () => persist(true));

  const finalBlocker = recipeFinalBlocker(
    {
      ...values,
      servings: parseDecimal(values.servings),
      description: null,
      instructions: null,
      prepMinutes: null,
      name: values.name.trim(),
    },
    values.ingredients.filter((row) => row.foodId !== "").length,
  );
  const showExistingImage = image.type === "keep" && existingImagePath;

  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={(event) => event.preventDefault()}>
      <FormField
        id="recipeName"
        label="Nombre de la receta"
        value={values.name}
        onChange={(value) => set("name", value)}
        error={errors.name}
      />

      <div className="flex flex-col gap-1">
        <label htmlFor="recipeDescription" className="text-sm font-medium">
          Descripción (opcional)
        </label>
        <textarea
          id="recipeDescription"
          value={values.description}
          onChange={(event) => set("description", event.target.value)}
          rows={2}
          className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-base text-foreground outline-none focus:border-accent"
        />
      </div>

      <div className="flex gap-3">
        <div className="flex-1">
          <FormField
            id="recipeServings"
            label="Raciones"
            inputMode="numeric"
            value={values.servings}
            onChange={(value) => set("servings", value)}
            error={errors.servings}
          />
        </div>
        <div className="flex-1">
          <FormField
            id="recipePrep"
            label="Tiempo (min)"
            inputMode="numeric"
            value={values.prepMinutes}
            onChange={(value) => set("prepMinutes", value)}
            error={errors.prepMinutes}
          />
        </div>
      </div>

      {/* Photo */}
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Foto (opcional)</span>
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview blob
          <img
            src={previewUrl}
            alt="Vista previa de la receta"
            className="h-40 w-full rounded-lg object-cover"
          />
        ) : showExistingImage ? (
          <RecipeImage
            path={existingImagePath}
            alt="Foto de la receta"
            className="h-40 w-full rounded-lg object-cover"
          />
        ) : null}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => pickImage(event.target.files?.[0])}
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium text-accent"
          >
            <ImagePlus aria-hidden className="size-4" />
            {previewUrl || showExistingImage ? "Cambiar foto" : "Añadir foto"}
          </button>
          {previewUrl || showExistingImage ? (
            <button
              type="button"
              onClick={clearImage}
              className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium text-muted"
            >
              <X aria-hidden className="size-4" />
              Quitar
            </button>
          ) : null}
        </div>
      </div>

      {/* Ingredients */}
      <div className="flex flex-col gap-3">
        <span className="text-sm font-medium">Ingredientes</span>
        {values.ingredients.map((row, index) => {
          const food = foodsById.get(row.foodId);
          return (
            <div key={index} className="rounded-lg border border-border bg-surface-raised p-3">
              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <FoodSelector
                    foods={foods}
                    value={row.foodId}
                    onChange={(foodId) => setIngredient(index, { foodId })}
                    onCreateFood={onCreateFood}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeIngredient(index)}
                  aria-label="Quitar ingrediente"
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-danger"
                >
                  <Trash2 aria-hidden className="size-4" />
                </button>
              </div>
              <div className="mt-2 flex items-end gap-2">
                <div className="flex-1">
                  <label htmlFor={`qty-${index}`} className="text-xs text-muted">
                    Cantidad{food ? ` (${unitLabels[food.unit]})` : ""}
                  </label>
                  <input
                    id={`qty-${index}`}
                    inputMode="decimal"
                    value={row.quantity}
                    onChange={(event) => setIngredient(index, { quantity: event.target.value })}
                    placeholder="Ej.: 150"
                    className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-base text-foreground outline-none focus:border-accent"
                  />
                </div>
              </div>
              {ingredientErrors[index] ? (
                <p className="mt-1 text-sm text-danger">{ingredientErrors[index]}</p>
              ) : null}
            </div>
          );
        })}
        <button
          type="button"
          onClick={addIngredient}
          className="flex min-h-11 items-center justify-center gap-1 self-start rounded-lg border border-border px-4 text-sm font-medium text-accent"
        >
          Añadir ingrediente
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="recipeInstructions" className="text-sm font-medium">
          Pasos (opcional)
        </label>
        <textarea
          id="recipeInstructions"
          value={values.instructions}
          onChange={(event) => set("instructions", event.target.value)}
          rows={4}
          className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-base text-foreground outline-none focus:border-accent"
        />
      </div>

      <p className="rounded-lg bg-surface-raised px-3 py-2 text-sm" aria-live="polite">
        <span className="text-muted">Calorías por ración: </span>
        {!perServing.hasRows ? (
          <span className="font-semibold text-accent">—</span>
        ) : perServing.value === null ? (
          <span className="font-semibold text-warning">desconocidas (!)</span>
        ) : (
          <span className="font-semibold text-accent">{formatKcal(perServing.value)}</span>
        )}
      </p>

      {formError ? (
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {formError}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => void persist(false)}
          disabled={submitting !== null || finalBlocker !== null}
          title={finalBlocker ?? undefined}
          className="min-h-11 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
        >
          {submitting === "final" ? "Guardando…" : "Guardar definitivamente"}
        </button>
        {finalBlocker ? <p className="text-xs text-muted">{finalBlocker}</p> : null}
        <button
          type="button"
          onClick={() => void persist(true)}
          disabled={submitting !== null}
          className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-accent disabled:opacity-50"
        >
          {submitting === "draft" ? "Guardando…" : "Guardar como borrador"}
        </button>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting !== null}
            className="min-h-11 rounded-lg px-6 text-sm font-medium text-muted disabled:opacity-50"
          >
            Cancelar
          </button>
        ) : null}
      </div>

      {guard.pendingHref !== null ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cambios sin guardar"
          className="fixed inset-0 z-20 flex items-end justify-center bg-black/50 p-4 sm:items-center"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-surface p-5">
            <h3 className="text-base font-semibold">
              Si sales perderás la información de la receta
            </h3>
            <p className="mt-1 text-sm text-muted">
              Puedes guardarla como borrador para no perder lo que llevas.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => void guard.saveDraftAndLeave()}
                disabled={submitting !== null}
                className="min-h-11 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
              >
                {submitting === "draft" ? "Guardando…" : "Guardar como borrador"}
              </button>
              <button
                type="button"
                onClick={guard.stay}
                className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-accent"
              >
                No salir
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
}

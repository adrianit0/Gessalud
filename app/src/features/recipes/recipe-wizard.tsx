"use client";

import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  ImagePlus,
  Plus,
  Trash2,
  X,
} from "lucide-react";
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
import { RecipeApiError, type IngredientDraft, type Recipe } from "@/features/recipes/api";
import { RecipeImage } from "@/features/recipes/recipe-image";
import { recipeFinalBlocker, recipeMetaSchema } from "@/features/recipes/schemas";
import { useUnsavedGuard } from "@/features/recipes/use-unsaved-guard";

/** Sticky bottom bar offset so it clears the bottom nav (min-h-14 + safe area). */
const STICKY_BOTTOM = "bottom-[calc(3.5rem+env(safe-area-inset-bottom))]";

interface IngredientRow {
  foodId: string;
  quantity: string;
}

/** A step while editing: text plus an existing photo path and/or a new file. */
interface StepRow {
  instruction: string;
  /** Saved photo path (edit mode), kept unless replaced or removed. */
  existingPath: string | null;
  /** Newly picked photo (replaces the existing one on save). */
  file: File | null;
  /** Object URL for the new file preview. */
  previewUrl: string | null;
}

/** What the page needs to persist a step (it resolves the photo upload). */
export interface StepSubmission {
  instruction: string | null;
  /** Existing path to keep (null = no photo) when no new file is picked. */
  keepPath: string | null;
  /** New file to upload; when set it wins over `keepPath`. */
  file: File | null;
}

export interface RecipeWizardValues {
  name: string;
  description: string;
  servings: string;
  prepMinutes: string;
  ingredients: IngredientRow[];
  steps: StepRow[];
}

export function emptyRecipeWizardValues(): RecipeWizardValues {
  return {
    name: "",
    description: "",
    servings: "",
    prepMinutes: "",
    ingredients: [{ foodId: "", quantity: "" }],
    steps: [],
  };
}

export function valuesFromRecipe(recipe: Recipe): RecipeWizardValues {
  return {
    name: recipe.name,
    description: recipe.description ?? "",
    servings: recipe.servings !== null ? String(recipe.servings) : "",
    prepMinutes: recipe.prepMinutes !== null ? String(recipe.prepMinutes) : "",
    ingredients:
      recipe.ingredients.length > 0
        ? recipe.ingredients.map((item) => ({
            foodId: item.foodId,
            quantity: String(item.quantity),
          }))
        : [{ foodId: "", quantity: "" }],
    steps: recipe.steps.map((step) => ({
      instruction: step.instruction ?? "",
      existingPath: step.imagePath,
      file: null,
      previewUrl: null,
    })),
  };
}

/** Serialisable view of the values (no File objects) for change detection. */
function serialize(values: RecipeWizardValues): string {
  return JSON.stringify({
    ...values,
    steps: values.steps.map((step) => ({
      instruction: step.instruction,
      existingPath: step.existingPath,
      hasFile: step.file !== null,
    })),
  });
}

interface RecipeWizardProps {
  foods: Food[];
  foodsById: Map<string, Food>;
  onCreateFood: (input: FoodInput) => Promise<Food>;
  initial?: RecipeWizardValues;
  onSubmit: (
    meta: ReturnType<typeof recipeMetaSchema.parse>,
    isDraft: boolean,
    ingredients: IngredientDraft[],
    steps: StepSubmission[],
  ) => Promise<void>;
  onCancel?: () => void;
}

export function RecipeWizard({
  foods,
  foodsById,
  onCreateFood,
  initial,
  onSubmit,
  onCancel,
}: RecipeWizardProps) {
  const [values, setValues] = useState<RecipeWizardValues>(initial ?? emptyRecipeWizardValues());
  // Section: "info", "ingredients" or a step index (0-based).
  const [section, setSection] = useState<"info" | "ingredients" | number>("info");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [ingredientErrors, setIngredientErrors] = useState<Record<number, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<"draft" | "final" | null>(null);
  // "Cancelar" reuses the same leave dialog so an accidental tap can't discard.
  const [confirmCancel, setConfirmCancel] = useState(false);

  const baseline = useMemo(() => serialize(initial ?? emptyRecipeWizardValues()), [initial]);
  const dirty = serialize(values) !== baseline;

  // Ordered list of section keys for the navigator combo and prev/next.
  const sectionKeys: ("info" | "ingredients" | number)[] = useMemo(
    () => ["info", "ingredients", ...values.steps.map((_, index) => index)],
    [values.steps],
  );
  const currentIndex = sectionKeys.findIndex((key) => key === section);
  const safeIndex = currentIndex === -1 ? 0 : currentIndex;

  function set<K extends keyof RecipeWizardValues>(key: K, value: RecipeWizardValues[K]) {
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
    // Confirm to avoid removing an ingredient by mistake.
    if (!window.confirm("¿Quitar este ingrediente de la receta?")) {
      return;
    }
    setValues((current) => ({
      ...current,
      ingredients: current.ingredients.filter((_, i) => i !== index),
    }));
  }

  function setStep(index: number, patch: Partial<StepRow>) {
    setValues((current) => ({
      ...current,
      steps: current.steps.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    }));
  }

  function addStep() {
    setValues((current) => ({
      ...current,
      steps: [
        ...current.steps,
        { instruction: "", existingPath: null, file: null, previewUrl: null },
      ],
    }));
    setSection(values.steps.length); // jump to the new step
  }

  function removeStep(index: number) {
    const preview = values.steps[index]?.previewUrl;
    if (preview) {
      URL.revokeObjectURL(preview);
    }
    setValues((current) => ({
      ...current,
      steps: current.steps.filter((_, i) => i !== index),
    }));
    // Move to the previous section so we never sit on a removed step.
    setSection(index > 0 ? index - 1 : "ingredients");
  }

  function pickStepPhoto(index: number, file: File | undefined) {
    if (!file) {
      return;
    }
    const previous = values.steps[index]?.previewUrl;
    if (previous) {
      URL.revokeObjectURL(previous);
    }
    setStep(index, { file, previewUrl: URL.createObjectURL(file) });
  }

  function clearStepPhoto(index: number) {
    const previous = values.steps[index]?.previewUrl;
    if (previous) {
      URL.revokeObjectURL(previous);
    }
    setStep(index, { file: null, previewUrl: null, existingPath: null });
  }

  // Live calories per serving from the rows that already have food + quantity.
  const perServing = useMemo(() => {
    const resolved = values.ingredients
      .map((row) => {
        const food = foodsById.get(row.foodId);
        const quantity = parseDecimal(row.quantity);
        if (!food || quantity === null || !Number.isFinite(quantity) || quantity <= 0) {
          return null;
        }
        return { unit: food.unit, caloriesReference: food.caloriesReference, quantity };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
    if (resolved.length === 0) {
      return { value: null as number | null, hasRows: false };
    }
    const total = recipeTotalCalories(resolved);
    return { value: recipeCaloriesPerServing(total, parseDecimal(values.servings)), hasRows: true };
  }, [values.ingredients, values.servings, foodsById]);

  function collectIngredients(): { ingredients: IngredientDraft[]; valid: boolean } {
    const rowErrors: Record<number, string> = {};
    const ingredients: IngredientDraft[] = [];
    values.ingredients.forEach((row, index) => {
      if (row.foodId === "" && row.quantity.trim() === "") {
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

  function collectSteps(): StepSubmission[] {
    return values.steps
      .map((step) => {
        const instruction = step.instruction.trim() === "" ? null : step.instruction.trim();
        return { instruction, keepPath: step.existingPath, file: step.file };
      })
      .filter((step) => step.instruction !== null || step.keepPath !== null || step.file !== null);
  }

  async function persist(isDraft: boolean): Promise<boolean> {
    setFormError(null);
    const parsed = recipeMetaSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      setSection("info");
      return false;
    }
    setErrors({});

    const { ingredients, valid } = collectIngredients();
    if (!valid) {
      setSection("ingredients");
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
      await onSubmit(parsed.data, isDraft, ingredients, collectSteps());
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

  const guard = useUnsavedGuard(dirty, () => persist(true));

  // The leave dialog appears for in-app navigation (guard) and for "Cancelar".
  const showLeaveDialog = guard.pendingHref !== null || confirmCancel;

  function requestCancel() {
    if (dirty) {
      setConfirmCancel(true);
    } else {
      onCancel?.();
    }
  }

  function dismissLeave() {
    setConfirmCancel(false);
    guard.stay();
  }

  async function saveDraftAndLeave() {
    if (confirmCancel) {
      if (await persist(true)) {
        setConfirmCancel(false);
        onCancel?.();
      }
      return;
    }
    await guard.saveDraftAndLeave();
  }

  function leaveWithoutSaving() {
    if (confirmCancel) {
      setConfirmCancel(false);
      onCancel?.();
      return;
    }
    guard.leaveWithoutSaving();
  }

  const finalBlocker = recipeFinalBlocker(
    {
      ...parseMeta(values),
    },
    values.ingredients.filter((row) => row.foodId !== "").length,
  );

  function sectionLabel(key: "info" | "ingredients" | number): string {
    if (key === "info") {
      return "Información";
    }
    if (key === "ingredients") {
      return "Ingredientes";
    }
    return `Paso ${key + 1}`;
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Navigator: combo + prev/next */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Sección anterior"
          disabled={safeIndex === 0}
          onClick={() => setSection(sectionKeys[safeIndex - 1])}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-accent disabled:opacity-40"
        >
          <ChevronLeft aria-hidden className="size-4" />
        </button>
        <label className="sr-only" htmlFor="recipeSection">
          Sección de la receta
        </label>
        <select
          id="recipeSection"
          value={String(section)}
          onChange={(event) => {
            const raw = event.target.value;
            setSection(raw === "info" || raw === "ingredients" ? raw : Number(raw));
          }}
          className="min-h-11 flex-1 rounded-lg border border-border bg-surface-raised px-3 text-base font-medium text-foreground outline-none focus:border-accent"
        >
          {sectionKeys.map((key) => (
            <option key={String(key)} value={String(key)}>
              {sectionLabel(key)}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-label="Sección siguiente"
          disabled={safeIndex === sectionKeys.length - 1}
          onClick={() => setSection(sectionKeys[safeIndex + 1])}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-accent disabled:opacity-40"
        >
          <ChevronRight aria-hidden className="size-4" />
        </button>
      </div>

      <form noValidate className="flex flex-col gap-4" onSubmit={(event) => event.preventDefault()}>
        {section === "info" ? (
          <>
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
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSection("ingredients")}
                className="flex min-h-11 items-center gap-1 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
              >
                Avanzar
                <ChevronRight aria-hidden className="size-4" />
              </button>
            </div>
          </>
        ) : null}

        {section === "ingredients" ? (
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
                        selectedName={food?.name}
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
              <Plus aria-hidden className="size-4" />
              Añadir ingrediente
            </button>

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
          </div>
        ) : null}

        {typeof section === "number" && values.steps[section] ? (
          <StepEditor
            key={section}
            index={section}
            step={values.steps[section]}
            onChangeText={(text) => setStep(section, { instruction: text })}
            onPick={(file) => pickStepPhoto(section, file)}
            onClear={() => clearStepPhoto(section)}
            onRemove={() => removeStep(section)}
          />
        ) : null}

        {/* Steps live after the ingredients; you can always add one. The button
            stands out (filled) and sits on the right, below "Añadir foto". */}
        {section === "ingredients" || typeof section === "number" ? (
          <button
            type="button"
            onClick={addStep}
            className="flex min-h-11 items-center justify-center gap-1 self-end rounded-lg bg-primary px-5 text-sm font-semibold text-white active:bg-primary-strong"
          >
            <Plus aria-hidden className="size-4" />
            Añadir paso
          </button>
        ) : null}

        {formError ? (
          <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
            {formError}
          </p>
        ) : null}

        <div
          className={`sticky ${STICKY_BOTTOM} z-10 -mx-4 flex flex-col gap-2 border-t border-border bg-surface px-4 pt-3 pb-3`}
        >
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
              onClick={requestCancel}
              disabled={submitting !== null}
              className="min-h-11 rounded-lg px-6 text-sm font-medium text-muted disabled:opacity-50"
            >
              Cancelar
            </button>
          ) : null}
        </div>
      </form>

      {showLeaveDialog ? (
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
                onClick={() => void saveDraftAndLeave()}
                disabled={submitting !== null}
                className="min-h-11 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
              >
                {submitting === "draft" ? "Guardando…" : "Guardar como borrador"}
              </button>
              <button
                type="button"
                onClick={leaveWithoutSaving}
                disabled={submitting !== null}
                className="min-h-11 rounded-lg px-6 text-sm font-medium text-danger disabled:opacity-50"
              >
                Salir sin guardar
              </button>
              <button
                type="button"
                onClick={dismissLeave}
                className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-accent"
              >
                No salir
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Meta in the shape `recipeFinalBlocker` expects (parsed numbers, trimmed name). */
function parseMeta(values: RecipeWizardValues) {
  return {
    name: values.name.trim(),
    description: null,
    servings: parseDecimal(values.servings),
    prepMinutes: null,
  };
}

interface StepEditorProps {
  index: number;
  step: StepRow;
  onChangeText: (text: string) => void;
  onPick: (file: File | undefined) => void;
  onClear: () => void;
  onRemove: () => void;
}

function StepEditor({ index, step, onChangeText, onPick, onClear, onRemove }: StepEditorProps) {
  // Two separate inputs: gallery (pick an existing image) and camera (capture).
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [chooseSource, setChooseSource] = useState(false);
  const hasPhoto = step.previewUrl !== null || step.existingPath !== null;

  function pick(file: File | undefined) {
    setChooseSource(false);
    onPick(file);
  }

  function confirmRemove() {
    if (window.confirm("¿Eliminar este paso? Se perderá su texto y su foto.")) {
      onRemove();
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Paso {index + 1}</span>
        <button
          type="button"
          onClick={confirmRemove}
          className="flex min-h-11 items-center gap-1 rounded-lg border border-border px-3 text-sm font-medium text-danger"
        >
          <Trash2 aria-hidden className="size-4" />
          Eliminar paso
        </button>
      </div>

      {/* Photo above the instructions; thought for mobile (gallery or camera). */}
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Foto del paso (opcional)</span>
        {step.previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview blob
          <img
            src={step.previewUrl}
            alt={`Vista previa del paso ${index + 1}`}
            className="h-40 w-full rounded-lg object-cover"
          />
        ) : step.existingPath ? (
          <RecipeImage
            path={step.existingPath}
            alt={`Foto del paso ${index + 1}`}
            className="h-40 w-full rounded-lg object-cover"
          />
        ) : null}
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => pick(event.target.files?.[0])}
        />
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(event) => pick(event.target.files?.[0])}
        />
        {chooseSource ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => cameraRef.current?.click()}
              className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium text-accent"
            >
              <Camera aria-hidden className="size-4" />
              Hacer foto
            </button>
            <button
              type="button"
              onClick={() => galleryRef.current?.click()}
              className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium text-accent"
            >
              <ImageIcon aria-hidden className="size-4" />
              Galería
            </button>
            <button
              type="button"
              onClick={() => setChooseSource(false)}
              className="flex min-h-11 items-center px-3 text-sm font-medium text-muted"
            >
              Cancelar
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setChooseSource(true)}
              className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium text-accent"
            >
              <ImagePlus aria-hidden className="size-4" />
              {hasPhoto ? "Cambiar foto" : "Añadir foto"}
            </button>
            {hasPhoto ? (
              <button
                type="button"
                onClick={onClear}
                className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium text-muted"
              >
                <X aria-hidden className="size-4" />
                Quitar
              </button>
            ) : null}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={`step-text-${index}`} className="text-sm font-medium">
          Instrucción
        </label>
        <textarea
          id={`step-text-${index}`}
          value={step.instruction}
          onChange={(event) => onChangeText(event.target.value)}
          rows={4}
          placeholder="Describe qué hacer en este paso…"
          className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-base text-foreground outline-none focus:border-accent"
        />
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { fieldErrors } from "@/features/auth/schemas";
import { FormField } from "@/components/form-field";
import { scaleNutrients, toInputValue } from "@/features/diary/nutrition";
import { autoKcalText } from "@/features/foods/nutrition";
import { parseDecimal } from "@/features/foods/schemas";
import {
  entryFormSchema,
  entryUnitLabels,
  mealLabels,
  mealValues,
  type DiaryEntry,
  type EntryFormOutput,
  type Meal,
  type Nutrients,
} from "@/features/diary/schemas";

/** Parsed form values plus the non-editable nutrients, rescaled to the quantity. */
export interface EntryFormResult extends EntryFormOutput {
  extras: Pick<Nutrients, "satFat" | "sugar" | "fiber" | "salt">;
}

interface EntryFormProps {
  /** Entry being edited; omitted for a quick log. */
  entry?: DiaryEntry;
  initialMeal: Meal;
  /** Default time for a new entry (HH:MM). */
  defaultTime?: string;
  onSubmit: (result: EntryFormResult) => Promise<void>;
  onDelete?: () => void;
}

const EXTRAS_NONE = { satFat: null, sugar: null, fiber: null, salt: null };

/**
 * Quick log (kcal required; fat, carbs, protein, name and time optional; "save
 * as food") and entry editing (values, quantity, meal, time). When the entry
 * has a quantity, changing it rescales the values in proportion.
 */
export function EntryForm({ entry, initialMeal, defaultTime, onSubmit, onDelete }: EntryFormProps) {
  const isEdit = entry !== undefined;
  const [meal, setMeal] = useState<Meal>(entry?.meal ?? initialMeal);
  const [quantity, setQuantity] = useState(toInputValue(entry?.quantity ?? null));
  const [kcal, setKcal] = useState(entry ? toInputValue(entry.kcal) : "");
  const [fat, setFat] = useState(toInputValue(entry?.fat ?? null));
  const [carbs, setCarbs] = useState(toInputValue(entry?.carbs ?? null));
  const [protein, setProtein] = useState(toInputValue(entry?.protein ?? null));
  const [name, setName] = useState(entry?.name ?? "");
  const [time, setTime] = useState(entry ? (entry.entryTime ?? "") : (defaultTime ?? ""));
  const [saveAsFood, setSaveAsFood] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hasQuantity = isEdit && entry.quantity !== null;

  function handleQuantityChange(value: string) {
    setQuantity(value);
    const parsed = parseDecimal(value);
    if (!entry || parsed === null || !Number.isFinite(parsed) || parsed <= 0) {
      return;
    }
    const scaled = scaleNutrients(entry, parsed);
    setKcal(toInputValue(scaled.kcal));
    setFat(toInputValue(scaled.fat));
    setCarbs(toInputValue(scaled.carbs));
    setProtein(toInputValue(scaled.protein));
  }

  /**
   * Editing a macro recalculates the kcal (4/4/9 kcal per gram of pure
   * macronutrient). The kcal input can still be changed by hand afterwards;
   * editing the kcal never touches the macros.
   */
  function handleMacroChange(key: "fat" | "carbs" | "protein", value: string) {
    const next = { fat, carbs, protein, [key]: value };
    const setters = { fat: setFat, carbs: setCarbs, protein: setProtein };
    setters[key](value);
    const auto = autoKcalText(next.fat, next.carbs, next.protein);
    if (auto !== null) {
      setKcal(auto);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }
    const parsed = entryFormSchema.safeParse({
      meal,
      kcal,
      fat,
      carbs,
      protein,
      quantity: hasQuantity ? quantity : "",
      name,
      time,
      saveAsFood,
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setSubmitError(null);

    let extras: EntryFormResult["extras"] = EXTRAS_NONE;
    if (entry) {
      const scaled =
        hasQuantity && parsed.data.quantity !== null
          ? scaleNutrients(entry, parsed.data.quantity)
          : entry;
      extras = {
        satFat: scaled.satFat,
        sugar: scaled.sugar,
        fiber: scaled.fiber,
        salt: scaled.salt,
      };
    }

    setIsSubmitting(true);
    try {
      await onSubmit({ ...parsed.data, extras });
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "No se pudo guardar");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="entry-meal" className="text-sm font-medium">
          Comida
        </label>
        <select
          id="entry-meal"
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

      {hasQuantity ? (
        <FormField
          id="entry-quantity"
          label={`Cantidad (${entryUnitLabels[entry.unit ?? "ud"]})`}
          value={quantity}
          onChange={handleQuantityChange}
          inputMode="decimal"
          error={errors.quantity}
        />
      ) : null}

      <FormField
        id="entry-kcal"
        label="Kcal"
        value={kcal}
        onChange={setKcal}
        inputMode="decimal"
        error={errors.kcal}
      />

      <fieldset className="grid grid-cols-3 gap-2">
        <legend className="mb-1 text-sm font-medium">
          Macros (g) <span className="font-normal text-muted">· opcionales</span>
        </legend>
        <p id="entry-macros-hint" className="col-span-3 -mt-1 text-xs text-muted">
          Gramos de cada macronutriente, no el peso del alimento. Al cambiarlos, las kcal se
          calculan solas (4 kcal/g carbohidratos y proteína, 9 kcal/g grasa); luego puedes
          ajustarlas.
        </p>
        <FormField
          id="entry-fat"
          label="Grasa"
          value={fat}
          onChange={(value) => handleMacroChange("fat", value)}
          inputMode="decimal"
          error={errors.fat}
        />
        <FormField
          id="entry-carbs"
          label="Carbohidratos"
          value={carbs}
          onChange={(value) => handleMacroChange("carbs", value)}
          inputMode="decimal"
          error={errors.carbs}
        />
        <FormField
          id="entry-protein"
          label="Proteína"
          value={protein}
          onChange={(value) => handleMacroChange("protein", value)}
          inputMode="decimal"
          error={errors.protein}
        />
      </fieldset>

      <FormField
        id="entry-name"
        label="Nombre (opcional)"
        value={name}
        onChange={setName}
        autoComplete="off"
        error={errors.name}
      />

      <FormField
        id="entry-time"
        label="Hora (opcional)"
        type="time"
        value={time}
        onChange={setTime}
        error={errors.time}
      />

      {!isEdit ? (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={saveAsFood}
            onChange={(event) => setSaveAsFood(event.target.checked)}
            className="size-5 accent-primary"
          />
          Guardar también como alimento
        </label>
      ) : null}

      {submitError ? (
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {submitError}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isSubmitting}
        className="min-h-11 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-60"
      >
        {isSubmitting ? "Guardando…" : isEdit ? "Guardar cambios" : "Añadir"}
      </button>

      {onDelete ? (
        <button
          type="button"
          onClick={onDelete}
          className="min-h-11 rounded-lg border border-danger/40 px-6 text-sm font-medium text-danger"
        >
          Borrar entrada
        </button>
      ) : null}
    </form>
  );
}

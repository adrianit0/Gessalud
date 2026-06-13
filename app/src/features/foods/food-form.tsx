"use client";

import { useState } from "react";
import { FormField } from "@/components/form-field";
import { fieldErrors } from "@/features/auth/schemas";
import { FoodApiError } from "@/features/foods/api";
import {
  caloriesUnitLabels,
  foodSchema,
  unitOptionLabels,
  unitValues,
  type FoodInput,
  type Unit,
} from "@/features/foods/schemas";

export interface FoodFormValues {
  name: string;
  unit: Unit;
  caloriesReference: string;
  caloriesPending: boolean;
}

export function emptyFoodValues(): FoodFormValues {
  return { name: "", unit: "gr", caloriesReference: "", caloriesPending: false };
}

interface FoodFormProps {
  initial?: FoodFormValues;
  /** When editing, the measurement unit is locked (recipes depend on it). */
  lockUnit?: boolean;
  submitLabel: string;
  submittingLabel: string;
  onSubmit: (input: FoodInput) => Promise<void>;
  onCancel?: () => void;
}

export function FoodForm({
  initial,
  lockUnit = false,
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

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    // "Se pondrá más tarde" wins: clear the calories and mark them pending.
    const candidate = values.caloriesPending ? { ...values, caloriesReference: "" } : values;
    const parsed = foodSchema.safeParse(candidate);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setIsSubmitting(true);
    try {
      await onSubmit(parsed.data);
    } catch (error) {
      setFormError(
        error instanceof FoodApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo guardar el alimento. ¿Quizá ya existe ese nombre?",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <FormField
        id="foodName"
        label="Nombre del alimento"
        value={values.name}
        onChange={(value) => set("name", value)}
        error={errors.name}
      />

      <div className="flex flex-col gap-1">
        <label htmlFor="foodUnit" className="text-sm font-medium">
          Tipo de medición
        </label>
        <select
          id="foodUnit"
          value={values.unit}
          disabled={lockUnit}
          onChange={(event) => set("unit", event.target.value as Unit)}
          aria-invalid={Boolean(errors.unit)}
          className="min-h-11 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent disabled:opacity-60 aria-[invalid=true]:border-danger"
        >
          {unitValues.map((unit) => (
            <option key={unit} value={unit}>
              {unitOptionLabels[unit]}
            </option>
          ))}
        </select>
        {lockUnit ? (
          <p className="text-xs text-muted">
            El tipo de medición no se puede cambiar tras crear el alimento.
          </p>
        ) : null}
        {errors.unit ? <p className="text-sm text-danger">{errors.unit}</p> : null}
      </div>

      {!values.caloriesPending ? (
        <FormField
          id="foodCalories"
          label={caloriesUnitLabels[values.unit]}
          inputMode="decimal"
          value={values.caloriesReference}
          onChange={(value) => set("caloriesReference", value)}
          error={errors.caloriesReference}
        />
      ) : null}

      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={values.caloriesPending}
          onChange={(event) => set("caloriesPending", event.target.checked)}
          className="size-5 accent-primary"
        />
        Se pondrá más tarde
      </label>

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

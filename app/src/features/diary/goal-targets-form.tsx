"use client";

import { useState } from "react";
import { FormField } from "@/components/form-field";
import { fieldErrors } from "@/features/auth/schemas";
import {
  draftTargets,
  goalFormSchema,
  goalFormValues,
  type GoalFormOutput,
  type GoalFormValues,
} from "@/features/diary/goal-schemas";
import { convertTargets, kcalOfMacros, toDailyGoals, type MacroMode } from "@/features/diary/goals";
import { formatGramsValue, formatKcalValue } from "@/features/diary/nutrition";

interface GoalTargetsFormProps {
  /** Prefix of the field ids (several forms can live on one page). */
  idPrefix: string;
  initial: GoalFormValues;
  submitLabel: string;
  onSubmit: (output: GoalFormOutput) => Promise<void>;
}

const macroFields = [
  { key: "carbs", label: "Carbohidratos", dot: "bg-carbs" },
  { key: "fat", label: "Grasas", dot: "bg-fat" },
  { key: "protein", label: "Proteínas", dot: "bg-protein" },
] as const;

const modeOptions: { value: MacroMode; label: string }[] = [
  { value: "percent", label: "En %" },
  { value: "grams", label: "En gramos" },
];

const formatPercent = (value: number) =>
  value.toLocaleString("es-ES", { maximumFractionDigits: 1 });

/**
 * A daily goal: kcal and the macros in % of the kcal or in grams. Switching
 * the mode converts the typed values, so the goal stays the same. A live hint
 * shows the other unit. The general goal also sets the share of exercise kcal.
 */
export function GoalTargetsForm({
  idPrefix,
  initial,
  submitLabel,
  onSubmit,
}: GoalTargetsFormProps) {
  const [values, setValues] = useState<GoalFormValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const draft = draftTargets(values);
  const unit = values.macroMode === "percent" ? "%" : "g";

  function set<K extends keyof GoalFormValues>(key: K, value: GoalFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function switchMode(macroMode: MacroMode) {
    if (macroMode === values.macroMode) {
      return;
    }
    const converted = goalFormValues(convertTargets(draft, macroMode));
    setValues((current) => ({
      ...current,
      macroMode,
      carbs: converted.carbs,
      fat: converted.fat,
      protein: converted.protein,
    }));
    setErrors({});
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }
    const parsed = goalFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      await onSubmit(parsed.data);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "No se pudo guardar");
    } finally {
      setIsSubmitting(false);
    }
  }

  let hint: string;
  if (values.macroMode === "percent") {
    const grams = toDailyGoals(draft);
    hint = `Suman ${formatPercent(draft.carbs + draft.fat + draft.protein)} %. Equivale a ${formatGramsValue(grams.carbs)} g de carbohidratos, ${formatGramsValue(grams.fat)} g de grasas y ${formatGramsValue(grams.protein)} g de proteínas.`;
  } else {
    const percent = convertTargets(draft, "percent");
    hint = `Los macros suman ${formatKcalValue(kcalOfMacros(draft))} kcal (${formatPercent(percent.carbs)} / ${formatPercent(percent.fat)} / ${formatPercent(percent.protein)} %).`;
  }
  const hintId = `${idPrefix}-macros-hint`;
  const macrosErrorId = `${idPrefix}-macros-error`;

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <FormField
        id={`${idPrefix}-kcal`}
        label="Objetivo de kcal al día"
        value={values.kcal}
        onChange={(value) => set("kcal", value)}
        inputMode="numeric"
        error={errors.kcal}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Macros</legend>
        <div
          role="radiogroup"
          aria-label="Unidad de los macros"
          className="grid grid-cols-2 gap-1 rounded-lg bg-surface-raised p-1"
        >
          {modeOptions.map((option) => {
            const checked = values.macroMode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => switchMode(option.value)}
                className={`min-h-11 rounded-md text-sm font-medium ${
                  checked ? "bg-primary text-white" : "text-muted"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2">
          {macroFields.map(({ key, label, dot }) => {
            const id = `${idPrefix}-${key}`;
            const errorId = `${id}-error`;
            return (
              <div key={key} className="flex flex-col gap-1">
                <div className="flex items-center gap-3">
                  <label
                    htmlFor={id}
                    className="flex flex-1 items-center gap-2 text-sm font-medium"
                  >
                    <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${dot}`} />
                    {label}
                  </label>
                  <div className="flex w-32 items-center gap-1.5">
                    <input
                      id={id}
                      name={id}
                      value={values[key]}
                      onChange={(event) => set(key, event.target.value)}
                      inputMode="decimal"
                      aria-invalid={Boolean(errors[key] || errors.macros)}
                      aria-describedby={[
                        hintId,
                        errors[key] ? errorId : null,
                        errors.macros ? macrosErrorId : null,
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent aria-[invalid=true]:border-danger"
                    />
                    <span aria-hidden className="w-4 text-sm text-muted">
                      {unit}
                    </span>
                  </div>
                </div>
                {errors[key] ? (
                  <p id={errorId} className="text-right text-xs text-danger">
                    {errors[key]}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
        {errors.macros ? (
          <p id={macrosErrorId} role="alert" className="text-sm text-danger">
            {errors.macros}
          </p>
        ) : null}
      </fieldset>

      {values.exercisePercent !== undefined ? (
        <div className="flex flex-col gap-1">
          <FormField
            id={`${idPrefix}-exercise`}
            label="% de las kcal de ejercicio que se suman al objetivo"
            value={values.exercisePercent}
            onChange={(value) => set("exercisePercent", value)}
            inputMode="numeric"
            error={errors.exercisePercent}
          />
          <p className="text-xs text-muted">
            100 % suma todas las kcal gastadas; 0 % deja el objetivo igual aunque hagas ejercicio.
            Los macros crecen en la misma proporción.
          </p>
        </div>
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
        {isSubmitting ? "Guardando…" : submitLabel}
      </button>
    </form>
  );
}

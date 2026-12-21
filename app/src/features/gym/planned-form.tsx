"use client";

import { useState } from "react";
import { FormField } from "@/components/form-field";
import { fieldErrors } from "@/features/auth/schemas";
import type { RoutineExercise } from "@/features/gym/api";
import { weightText } from "@/features/gym/active-workout";
import { plannedSchema, type PlannedInput } from "@/features/gym/schemas";

interface PlannedFormProps {
  item: RoutineExercise;
  onSubmit: (planned: PlannedInput) => Promise<void>;
  onCancel: () => void;
}

/** Target sets, repetitions and starting weight of a routine exercise (HU-101). */
export function PlannedForm({ item, onSubmit, onCancel }: PlannedFormProps) {
  const [sets, setSets] = useState(String(item.sets));
  const [reps, setReps] = useState(String(item.reps));
  const [weight, setWeight] = useState(weightText(item.weightKg));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = plannedSchema.safeParse({ sets, reps, weightKg: weight });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setIsSubmitting(true);
    try {
      await onSubmit(parsed.data);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <FormField
          id="planned-sets"
          label="Series"
          inputMode="numeric"
          value={sets}
          onChange={setSets}
          error={errors.sets}
        />
        <FormField
          id="planned-reps"
          label="Repeticiones"
          inputMode="numeric"
          value={reps}
          onChange={setReps}
          error={errors.reps}
        />
      </div>
      <div className="flex flex-col gap-1">
        <FormField
          id="planned-weight"
          label="Peso inicial (kg, opcional)"
          inputMode="decimal"
          value={weight}
          onChange={setWeight}
          error={errors.weightKg}
        />
        <p className="text-xs text-muted">0 = peso corporal. Se acepta coma decimal (42,5).</p>
      </div>
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="min-h-11 flex-1 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
        >
          {isSubmitting ? "Guardando…" : "Guardar"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-muted disabled:opacity-50"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}

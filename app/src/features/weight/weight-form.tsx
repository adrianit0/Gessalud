"use client";

import { useState } from "react";
import { FormField } from "@/components/form-field";
import { fieldErrors } from "@/features/auth/schemas";
import { WeightApiError } from "@/features/weight/api";
import { todayIsoDate, weightLogSchema, type WeightLogInput } from "@/features/weight/schemas";

interface WeightFormProps {
  /** Initial values when editing; omit for the quick-add form. */
  initial?: { weightKg: string; recordedAt: string; note: string };
  submitLabel: string;
  submittingLabel: string;
  onSubmit: (input: WeightLogInput) => Promise<void>;
  onCancel?: () => void;
}

export function WeightForm({
  initial,
  submitLabel,
  submittingLabel,
  onSubmit,
  onCancel,
}: WeightFormProps) {
  const [weightKg, setWeightKg] = useState(initial?.weightKg ?? "");
  const [recordedAt, setRecordedAt] = useState(initial?.recordedAt ?? todayIsoDate());
  const [note, setNote] = useState(initial?.note ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = weightLogSchema.safeParse({ weightKg, recordedAt, note });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setIsSubmitting(true);

    try {
      await onSubmit(parsed.data);
      if (!initial) {
        // Quick-add: leave the form ready for the next entry.
        setWeightKg("");
        setNote("");
        setRecordedAt(todayIsoDate());
      }
    } catch (error) {
      setFormError(
        error instanceof WeightApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo guardar el registro. Inténtalo de nuevo más tarde.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <FormField
        id="weightKg"
        label="Peso (kg)"
        value={weightKg}
        onChange={setWeightKg}
        error={errors.weightKg}
        inputMode="decimal"
      />
      <FormField
        id="recordedAt"
        label="Fecha"
        type="date"
        value={recordedAt}
        onChange={setRecordedAt}
        error={errors.recordedAt}
      />
      <FormField id="note" label="Nota (opcional)" value={note} onChange={setNote} />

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

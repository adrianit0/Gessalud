"use client";

import { useState } from "react";
import { FormField } from "@/components/form-field";
import { fieldErrors } from "@/features/auth/schemas";
import { HabitApiError } from "@/features/habits/api";
import { habitSchema, type HabitInput } from "@/features/habits/schemas";
import { todayIsoDate } from "@/lib/dates";

interface HabitFormProps {
  /** Initial values when editing; omit to create. */
  initial?: {
    name: string;
    description: string;
    startedAt: string;
    motivation: string;
    resetOnRelapse: boolean;
  };
  submitLabel: string;
  submittingLabel: string;
  onSubmit: (input: HabitInput) => Promise<void>;
  onCancel?: () => void;
}

export function HabitForm({
  initial,
  submitLabel,
  submittingLabel,
  onSubmit,
  onCancel,
}: HabitFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [startedAt, setStartedAt] = useState(initial?.startedAt ?? todayIsoDate());
  const [motivation, setMotivation] = useState(initial?.motivation ?? "");
  const [resetOnRelapse, setResetOnRelapse] = useState(initial?.resetOnRelapse ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = habitSchema.safeParse({
      name,
      description,
      startedAt,
      motivation,
      resetOnRelapse,
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setIsSubmitting(true);

    try {
      await onSubmit(parsed.data);
      if (!initial) {
        setName("");
        setDescription("");
        setStartedAt(todayIsoDate());
        setMotivation("");
        setResetOnRelapse(true);
      }
    } catch (error) {
      setFormError(
        error instanceof HabitApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo guardar el hábito. Inténtalo de nuevo más tarde.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <FormField id="name" label="Nombre" value={name} onChange={setName} error={errors.name} />
      <FormField
        id="description"
        label="Descripción (opcional)"
        value={description}
        onChange={setDescription}
      />
      <FormField
        id="startedAt"
        label="Fecha de inicio"
        type="date"
        value={startedAt}
        onChange={setStartedAt}
        error={errors.startedAt}
      />

      <div className="flex flex-col gap-1">
        <label htmlFor="motivation" className="text-sm font-medium">
          Motivación (opcional)
        </label>
        <textarea
          id="motivation"
          name="motivation"
          value={motivation}
          onChange={(event) => setMotivation(event.target.value)}
          rows={2}
          placeholder="Ej.: dormir mejor y tener más energía"
          className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-base text-foreground outline-none focus:border-accent"
        />
        <p className="text-xs text-muted">Se te mostrará en los momentos de riesgo.</p>
      </div>

      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={resetOnRelapse}
          onChange={(event) => setResetOnRelapse(event.target.checked)}
          className="size-5 accent-[var(--color-primary)]"
        />
        Una recaída reinicia el contador de días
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

"use client";

import { useState } from "react";
import { FormField } from "@/components/form-field";
import { ActivityApiError, type ActivityType } from "@/features/activity/api";
import { activityTypeSchema, type ActivityTypeInput } from "@/features/activity/schemas";
import { fieldErrors } from "@/features/auth/schemas";

interface ActivityTypeFormProps {
  type?: ActivityType;
  submitLabel: string;
  onSubmit: (input: ActivityTypeInput) => Promise<void>;
  onCancel: () => void;
}

/** Own sport: name, approximate duration and kcal burned in that time (It-9). */
export function ActivityTypeForm({ type, submitLabel, onSubmit, onCancel }: ActivityTypeFormProps) {
  const [name, setName] = useState(type?.name ?? "");
  const [minutes, setMinutes] = useState(type?.durationMinutes?.toString() ?? "");
  const [kcal, setKcal] = useState(type?.calories?.toString() ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = activityTypeSchema.safeParse({ name, durationMinutes: minutes, calories: kcal });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setFormError(null);
    setIsSubmitting(true);
    try {
      await onSubmit(parsed.data);
    } catch (error) {
      setFormError(
        error instanceof ActivityApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo guardar. ¿Quizá ya existe un deporte con ese nombre?",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
      <FormField
        id={`type-name-${type?.id ?? "new"}`}
        label="Nombre del deporte"
        value={name}
        onChange={setName}
        error={errors.name}
        autoComplete="off"
      />
      <div className="grid grid-cols-2 gap-3">
        <FormField
          id={`type-minutes-${type?.id ?? "new"}`}
          label="Duración (min)"
          inputMode="numeric"
          value={minutes}
          onChange={setMinutes}
          error={errors.durationMinutes}
        />
        <FormField
          id={`type-kcal-${type?.id ?? "new"}`}
          label="Kcal gastadas"
          inputMode="numeric"
          value={kcal}
          onChange={setKcal}
          error={errors.calories}
        />
      </div>
      <p className="text-xs text-muted">
        Valores aproximados de una sesión. Al registrar la actividad se rellenan solos y, si cambias
        la duración, las kcal se ajustan en proporción.
      </p>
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
          {isSubmitting ? "Guardando…" : submitLabel}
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

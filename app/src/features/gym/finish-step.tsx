"use client";

import { AlertTriangle, PartyPopper } from "lucide-react";
import { useState } from "react";
import { FormField } from "@/components/form-field";
import { fieldErrors } from "@/features/auth/schemas";
import { useLocalData } from "@/features/diary/local-data-provider";
import {
  proposedDuration,
  routineWeightUpdates,
  workoutSummary,
  type ActiveWorkout,
} from "@/features/gym/active-workout";
import type { GymRoutine, GymWorkout } from "@/features/gym/api";
import { applyWeights, changeRoutineDays, saveFinishedWorkout } from "@/features/gym/repository";
import { finishSchema } from "@/features/gym/schemas";
import { isoDateOfTimestamp, todayIsoDate } from "@/lib/dates";

interface FinishStepProps {
  draft: ActiveWorkout;
  routine: GymRoutine | undefined;
  onSaved: (workout: GymWorkout) => void;
  onCancel: () => void;
}

/**
 * Step 1 of finishing (HU-107): summary and the two values to confirm, the
 * day (never in the future) and the duration in minutes (DG-3: no times).
 * The duration proposed is now − start, or last set − start when the workout
 * was left open for more than 3 h (DG-7). What is saved is what is confirmed.
 * Saving here moves the draft to the finished workouts at once, so nothing is
 * lost even if the next step is skipped.
 */
export function FinishStep({ draft, routine, onSaved, onCancel }: FinishStepProps) {
  const { db } = useLocalData();
  const [proposal] = useState(() => proposedDuration(draft, new Date()));
  const [performedOn, setPerformedOn] = useState(() => {
    const started = isoDateOfTimestamp(draft.startedAt);
    const today = todayIsoDate();
    return started > today ? today : started;
  });
  const [minutes, setMinutes] = useState(String(proposal.minutes));
  const weights = routineWeightUpdates(draft, routine);
  const [updateRoutine, setUpdateRoutine] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const summary = workoutSummary(draft);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = finishSchema.safeParse({ performedOn, durationMinutes: minutes });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setFormError(null);
    setIsSaving(true);
    try {
      const workout = await saveFinishedWorkout(db, draft, parsed.data);
      if (updateRoutine && routine && weights.size > 0) {
        await changeRoutineDays(db, routine.id, (days) => applyWeights(days, weights));
      }
      onSaved(workout);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "No se pudo guardar el entrenamiento.");
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <div className="flex items-center gap-3 rounded-xl bg-success/10 p-3">
        <PartyPopper aria-hidden className="size-6 shrink-0 text-success" />
        <div>
          <p className="text-base font-semibold">¡Entrenamiento completado!</p>
          <p className="text-sm text-muted">
            {summary.exercises} {summary.exercises === 1 ? "ejercicio" : "ejercicios"} ·{" "}
            {summary.doneSets} de {summary.plannedSets} series hechas
          </p>
        </div>
      </div>

      <FormField
        id="finish-date"
        label="Fecha"
        type="date"
        value={performedOn}
        onChange={setPerformedOn}
        error={errors.performedOn}
      />

      <div className="flex flex-col gap-1">
        <FormField
          id="finish-minutes"
          label="Duración (min)"
          inputMode="numeric"
          value={minutes}
          onChange={setMinutes}
          error={errors.durationMinutes}
        />
        {proposal.forgotten ? (
          <p
            role="status"
            className="flex items-start gap-2 rounded-lg bg-warning/10 p-2 text-sm text-warning"
          >
            <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
            Han pasado más de 3 horas desde la última serie: proponemos la duración hasta esa serie.
            Corrígela si no es así.
          </p>
        ) : (
          <p className="text-xs text-muted">
            Se guarda el día y la duración que confirmes, no la hora.
          </p>
        )}
      </div>

      {weights.size > 0 ? (
        <label className="flex min-h-11 items-center gap-3 rounded-lg border border-border p-3 text-sm">
          <input
            type="checkbox"
            checked={updateRoutine}
            onChange={(event) => setUpdateRoutine(event.target.checked)}
            className="size-5 accent-primary"
          />
          <span>
            Actualizar la rutina con los pesos de hoy ({weights.size}{" "}
            {weights.size === 1 ? "ejercicio superado" : "ejercicios superados"})
          </span>
        </label>
      ) : null}

      {formError ? (
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {formError}
        </p>
      ) : null}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={isSaving}
          className="min-h-11 flex-1 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
        >
          {isSaving ? "Guardando…" : "Guardar entrenamiento"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-muted disabled:opacity-50"
        >
          Seguir
        </button>
      </div>
    </form>
  );
}

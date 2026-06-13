"use client";

import { useState } from "react";
import { FormField } from "@/components/form-field";
import { fieldErrors } from "@/features/auth/schemas";
import { SleepApiError } from "@/features/sleep/api";
import { estimatedSleepMinutes, formatSleepDuration } from "@/features/sleep/duration";
import { sleepLogSchema, todayIsoDate, type SleepLogInput } from "@/features/sleep/schemas";

export interface SleepFormValues {
  sleepDate: string;
  bedtime: string;
  wakeTime: string;
  estimatedSleepTime: string;
  nightAwakenings: string;
  napMinutes: string;
  quality: string;
  daytimeSleepiness: string;
  snoring: boolean;
  note: string;
}

interface SleepFormProps {
  /** Initial values when editing; omit for the quick-add form. */
  initial?: SleepFormValues;
  submitLabel: string;
  submittingLabel: string;
  onSubmit: (input: SleepLogInput) => Promise<void>;
  onCancel?: () => void;
}

const ratingOptions = [1, 2, 3, 4, 5];

function emptyValues(): SleepFormValues {
  return {
    sleepDate: todayIsoDate(),
    bedtime: "",
    wakeTime: "",
    estimatedSleepTime: "",
    nightAwakenings: "",
    napMinutes: "",
    quality: "",
    daytimeSleepiness: "",
    snoring: false,
    note: "",
  };
}

export function SleepForm({
  initial,
  submitLabel,
  submittingLabel,
  onSubmit,
  onCancel,
}: SleepFormProps) {
  const [values, setValues] = useState<SleepFormValues>(initial ?? emptyValues());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function set<K extends keyof SleepFormValues>(key: K, value: SleepFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  const previewMinutes = estimatedSleepMinutes(values.bedtime || null, values.wakeTime || null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = sleepLogSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setIsSubmitting(true);

    try {
      await onSubmit(parsed.data);
      if (!initial) {
        // Quick-add: leave the form ready for the next night.
        setValues(emptyValues());
      }
    } catch (error) {
      setFormError(
        error instanceof SleepApiError && error.isNetworkError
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
        id="sleepDate"
        label="Noche del"
        type="date"
        value={values.sleepDate}
        onChange={(value) => set("sleepDate", value)}
        error={errors.sleepDate}
      />

      <div className="flex gap-3">
        <div className="flex-1">
          <FormField
            id="bedtime"
            label="Hora de acostarse"
            type="time"
            value={values.bedtime}
            onChange={(value) => set("bedtime", value)}
            error={errors.bedtime}
          />
        </div>
        <div className="flex-1">
          <FormField
            id="wakeTime"
            label="Hora de despertar"
            type="time"
            value={values.wakeTime}
            onChange={(value) => set("wakeTime", value)}
            error={errors.wakeTime}
          />
        </div>
      </div>

      <p className="rounded-lg bg-surface-raised px-3 py-2 text-sm" aria-live="polite">
        <span className="text-muted">Duración estimada: </span>
        <span className="font-semibold text-accent">
          {previewMinutes !== null ? formatSleepDuration(previewMinutes) : "—"}
        </span>
      </p>

      <FormField
        id="estimatedSleepTime"
        label="Hora estimada de dormirse (opcional)"
        type="time"
        value={values.estimatedSleepTime}
        onChange={(value) => set("estimatedSleepTime", value)}
        error={errors.estimatedSleepTime}
      />

      <div className="flex gap-3">
        <div className="flex-1">
          <FormField
            id="nightAwakenings"
            label="Despertares (opcional)"
            type="number"
            inputMode="numeric"
            value={values.nightAwakenings}
            onChange={(value) => set("nightAwakenings", value)}
            error={errors.nightAwakenings}
          />
        </div>
        <div className="flex-1">
          <FormField
            id="napMinutes"
            label="Siesta en min (opcional)"
            type="number"
            inputMode="numeric"
            value={values.napMinutes}
            onChange={(value) => set("napMinutes", value)}
            error={errors.napMinutes}
          />
        </div>
      </div>

      <div className="flex gap-3">
        <div className="flex flex-1 flex-col gap-1">
          <label htmlFor="quality" className="text-sm font-medium">
            Calidad (opcional)
          </label>
          <select
            id="quality"
            value={values.quality}
            onChange={(event) => set("quality", event.target.value)}
            className="min-h-11 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent"
          >
            <option value="">—</option>
            {ratingOptions.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
          {errors.quality ? <p className="text-sm text-danger">{errors.quality}</p> : null}
        </div>
        <div className="flex flex-1 flex-col gap-1">
          <label htmlFor="daytimeSleepiness" className="text-sm font-medium">
            Somnolencia diurna (opcional)
          </label>
          <select
            id="daytimeSleepiness"
            value={values.daytimeSleepiness}
            onChange={(event) => set("daytimeSleepiness", event.target.value)}
            className="min-h-11 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent"
          >
            <option value="">—</option>
            {ratingOptions.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
          {errors.daytimeSleepiness ? (
            <p className="text-sm text-danger">{errors.daytimeSleepiness}</p>
          ) : null}
        </div>
      </div>

      <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
        <input
          type="checkbox"
          checked={values.snoring}
          onChange={(event) => set("snoring", event.target.checked)}
          className="size-5 rounded border-border accent-accent"
        />
        Ronquidos
      </label>

      <div className="flex flex-col gap-1">
        <label htmlFor="note" className="text-sm font-medium">
          Nota (opcional)
        </label>
        <textarea
          id="note"
          name="note"
          value={values.note}
          onChange={(event) => set("note", event.target.value)}
          rows={2}
          className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-base text-foreground outline-none focus:border-accent"
        />
      </div>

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

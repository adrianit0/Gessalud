"use client";

import { Plus, Star } from "lucide-react";
import { useState } from "react";
import { FormField } from "@/components/form-field";
import { ActivityApiError, type ActivityType } from "@/features/activity/api";
import {
  activityLogSchema,
  activityTypeSchema,
  completionLabels,
  completionValues,
  todayIsoDate,
  type ActivityLogInput,
  type Completion,
} from "@/features/activity/schemas";
import { fieldErrors } from "@/features/auth/schemas";

export interface ActivityFormValues {
  activityTypeId: string;
  performedAt: string;
  completion: "" | Completion;
  quality: string;
  note: string;
}

interface ActivityFormProps {
  types: ActivityType[];
  /** Creates a custom type and returns it so the form can select it. */
  onCreateType: (name: string) => Promise<ActivityType>;
  /** Initial values when editing; omit for the quick-add form. */
  initial?: ActivityFormValues;
  submitLabel: string;
  submittingLabel: string;
  onSubmit: (input: ActivityLogInput) => Promise<void>;
  onCancel?: () => void;
}

function emptyValues(): ActivityFormValues {
  return {
    activityTypeId: "",
    performedAt: todayIsoDate(),
    completion: "",
    quality: "0",
    note: "",
  };
}

export function ActivityForm({
  types,
  onCreateType,
  initial,
  submitLabel,
  submittingLabel,
  onSubmit,
  onCancel,
}: ActivityFormProps) {
  const [values, setValues] = useState<ActivityFormValues>(initial ?? emptyValues());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [showNewType, setShowNewType] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");
  const [newTypeError, setNewTypeError] = useState<string | null>(null);
  const [isCreatingType, setIsCreatingType] = useState(false);

  function set<K extends keyof ActivityFormValues>(key: K, value: ActivityFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  const stars = Number(values.quality) || 0;

  async function handleCreateType() {
    const parsed = activityTypeSchema.safeParse({ name: newTypeName });
    if (!parsed.success) {
      setNewTypeError(fieldErrors(parsed.error).name ?? "Nombre no válido");
      return;
    }
    setNewTypeError(null);
    setIsCreatingType(true);
    try {
      const created = await onCreateType(parsed.data.name);
      set("activityTypeId", created.id);
      setShowNewType(false);
      setNewTypeName("");
    } catch (error) {
      setNewTypeError(
        error instanceof ActivityApiError && error.isNetworkError
          ? "No se pudo conectar. Inténtalo de nuevo."
          : "No se pudo crear el tipo. ¿Quizá ya existe?",
      );
    } finally {
      setIsCreatingType(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = activityLogSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setIsSubmitting(true);

    try {
      await onSubmit(parsed.data);
      if (!initial) {
        setValues(emptyValues());
      }
    } catch (error) {
      setFormError(
        error instanceof ActivityApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo guardar el registro. Inténtalo de nuevo más tarde.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="activityTypeId" className="text-sm font-medium">
          Tipo de actividad
        </label>
        <select
          id="activityTypeId"
          value={values.activityTypeId}
          onChange={(event) => set("activityTypeId", event.target.value)}
          aria-invalid={Boolean(errors.activityTypeId)}
          className="min-h-11 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent aria-[invalid=true]:border-danger"
        >
          <option value="">Elige un tipo…</option>
          {types.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}
            </option>
          ))}
        </select>
        {errors.activityTypeId ? (
          <p className="text-sm text-danger">{errors.activityTypeId}</p>
        ) : null}

        {showNewType ? (
          <div className="mt-2 flex flex-col gap-2 rounded-lg bg-surface-raised p-3">
            <label htmlFor="newTypeName" className="text-sm font-medium">
              Nuevo tipo propio
            </label>
            <input
              id="newTypeName"
              value={newTypeName}
              onChange={(event) => setNewTypeName(event.target.value)}
              placeholder="Ej.: natación"
              className="min-h-11 rounded-lg border border-border bg-surface px-3 text-base text-foreground outline-none focus:border-accent"
            />
            {newTypeError ? <p className="text-sm text-danger">{newTypeError}</p> : null}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCreateType}
                disabled={isCreatingType}
                className="min-h-11 flex-1 rounded-lg bg-primary px-4 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
              >
                {isCreatingType ? "Añadiendo…" : "Añadir"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNewType(false);
                  setNewTypeError(null);
                }}
                disabled={isCreatingType}
                className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-muted disabled:opacity-50"
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowNewType(true)}
            className="mt-1 flex items-center gap-1 self-start text-sm font-medium text-accent"
          >
            <Plus aria-hidden className="size-4" />
            Nuevo tipo
          </button>
        )}
      </div>

      <FormField
        id="performedAt"
        label="Fecha"
        type="date"
        value={values.performedAt}
        onChange={(value) => set("performedAt", value)}
        error={errors.performedAt}
      />

      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">¿Cómo terminó?</span>
        <div className="flex gap-2" role="radiogroup" aria-label="Cómo terminó la actividad">
          {completionValues.map((value) => {
            const selected = values.completion === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => set("completion", value)}
                className={`min-h-11 flex-1 rounded-lg border px-3 text-sm font-medium ${
                  selected
                    ? "border-primary bg-primary text-white"
                    : "border-border text-muted active:bg-surface-raised"
                }`}
              >
                {completionLabels[value]}
              </button>
            );
          })}
        </div>
        {errors.completion ? <p className="text-sm text-danger">{errors.completion}</p> : null}
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">Calidad (opcional)</span>
        <div className="flex gap-1" role="group" aria-label="Valoración de calidad">
          {[1, 2, 3, 4, 5].map((value) => {
            const active = value <= stars;
            return (
              <button
                key={value}
                type="button"
                aria-label={`${value} ${value === 1 ? "estrella" : "estrellas"}`}
                aria-pressed={active}
                onClick={() => set("quality", stars === value ? "0" : String(value))}
                className="flex min-h-11 min-w-11 items-center justify-center"
              >
                <Star
                  aria-hidden
                  className={`size-7 ${active ? "fill-warning text-warning" : "text-border"}`}
                />
              </button>
            );
          })}
        </div>
      </div>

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

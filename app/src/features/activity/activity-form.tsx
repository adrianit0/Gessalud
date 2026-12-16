"use client";

import { Plus, Star } from "lucide-react";
import { useState } from "react";
import { FormField } from "@/components/form-field";
import { ActivityApiError, type ActivityLog, type ActivityType } from "@/features/activity/api";
import { caloriesForDuration } from "@/features/activity/calories";
import {
  activityLogSchema,
  activityTypeSchema,
  completionLabels,
  completionValues,
  todayIsoDate,
  type ActivityLogInput,
  type ActivityTypeInput,
  type Completion,
} from "@/features/activity/schemas";
import { fieldErrors } from "@/features/auth/schemas";
import { isoDateOfTimestamp } from "@/lib/dates";

export interface ActivityFormValues {
  activityTypeId: string;
  performedAt: string;
  completion: "" | Completion;
  quality: string;
  note: string;
  /** Minutes (It-9). */
  durationMinutes: string;
  /** kcal burned (It-9). */
  calories: string;
}

interface ActivityFormProps {
  types: ActivityType[];
  /** Creates a custom type and returns it so the form can select it. */
  onCreateType: (input: ActivityTypeInput) => Promise<ActivityType>;
  /** Initial values when editing; omit for the quick-add form. */
  initial?: ActivityFormValues;
  /** Date for a new activity (e.g. the day open in the diary); default today. */
  defaultDate?: string;
  submitLabel: string;
  submittingLabel: string;
  onSubmit: (input: ActivityLogInput) => Promise<void>;
  onCancel?: () => void;
}

function emptyValues(date?: string): ActivityFormValues {
  return {
    activityTypeId: "",
    performedAt: date ?? todayIsoDate(),
    completion: "",
    quality: "0",
    note: "",
    durationMinutes: "",
    calories: "",
  };
}

function toText(value: number | null): string {
  return value === null ? "" : String(value).replace(".", ",");
}

/** Form values of a saved activity log (for editing). */
export function activityLogToFormValues(log: ActivityLog): ActivityFormValues {
  return {
    activityTypeId: log.activityTypeId,
    performedAt: isoDateOfTimestamp(log.performedAt),
    completion: log.completion ?? "",
    quality: log.quality?.toString() ?? "0",
    note: log.note ?? "",
    durationMinutes: toText(log.durationMinutes),
    calories: toText(log.calories),
  };
}

export function ActivityForm({
  types,
  onCreateType,
  initial,
  defaultDate,
  submitLabel,
  submittingLabel,
  onSubmit,
  onCancel,
}: ActivityFormProps) {
  const [values, setValues] = useState<ActivityFormValues>(initial ?? emptyValues(defaultDate));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [showNewType, setShowNewType] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");
  const [newTypeMinutes, setNewTypeMinutes] = useState("");
  const [newTypeKcal, setNewTypeKcal] = useState("");
  const [newTypeError, setNewTypeError] = useState<string | null>(null);
  const [isCreatingType, setIsCreatingType] = useState(false);

  function set<K extends keyof ActivityFormValues>(key: K, value: ActivityFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  const stars = Number(values.quality) || 0;
  const selectedType = types.find((type) => type.id === values.activityTypeId);

  /** Choosing a type fills its default duration and kcal (editable). */
  function selectType(type: ActivityType | undefined, id: string) {
    setValues((current) => ({
      ...current,
      activityTypeId: id,
      ...(type && (type.durationMinutes !== null || type.calories !== null)
        ? { durationMinutes: toText(type.durationMinutes), calories: toText(type.calories) }
        : {}),
    }));
  }

  /** Changing the minutes rescales the kcal from the type's default session. */
  function changeDuration(value: string) {
    setValues((current) => {
      const minutes = Number(value.trim().replace(",", "."));
      const kcal = selectedType ? caloriesForDuration(selectedType, minutes) : null;
      return {
        ...current,
        durationMinutes: value,
        ...(kcal !== null ? { calories: String(kcal) } : {}),
      };
    });
  }

  async function handleCreateType() {
    const parsed = activityTypeSchema.safeParse({
      name: newTypeName,
      durationMinutes: newTypeMinutes,
      calories: newTypeKcal,
    });
    if (!parsed.success) {
      const typeErrors = fieldErrors(parsed.error);
      setNewTypeError(
        typeErrors.name ?? typeErrors.durationMinutes ?? typeErrors.calories ?? "Datos no válidos",
      );
      return;
    }
    setNewTypeError(null);
    setIsCreatingType(true);
    try {
      const created = await onCreateType(parsed.data);
      selectType(created, created.id);
      setShowNewType(false);
      setNewTypeName("");
      setNewTypeMinutes("");
      setNewTypeKcal("");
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
        setValues(emptyValues(defaultDate));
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
          onChange={(event) =>
            selectType(
              types.find((type) => type.id === event.target.value),
              event.target.value,
            )
          }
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
            <div className="grid grid-cols-2 gap-2">
              <FormField
                id="newTypeMinutes"
                label="Duración (min)"
                inputMode="numeric"
                value={newTypeMinutes}
                onChange={setNewTypeMinutes}
              />
              <FormField
                id="newTypeKcal"
                label="Kcal gastadas"
                inputMode="numeric"
                value={newTypeKcal}
                onChange={setNewTypeKcal}
              />
            </div>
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

      <div className="flex flex-col gap-1">
        <div className="grid grid-cols-2 gap-3">
          <FormField
            id="durationMinutes"
            label="Duración (min)"
            inputMode="numeric"
            value={values.durationMinutes}
            onChange={changeDuration}
            error={errors.durationMinutes}
          />
          <FormField
            id="calories"
            label="Kcal gastadas"
            inputMode="decimal"
            value={values.calories}
            onChange={(value) => set("calories", value)}
            error={errors.calories}
          />
        </div>
        <p className="text-xs text-muted">
          Se suman al objetivo de kcal del día en el diario. Cómo terminó y la calidad no las
          cambian.
        </p>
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

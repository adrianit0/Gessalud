"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { FormField } from "@/components/form-field";
import { fieldErrors } from "@/features/auth/schemas";
import { SleepApiError, type SleepTag } from "@/features/sleep/api";
import { estimatedSleepMinutes, formatSleepDuration } from "@/features/sleep/duration";
import { sleepLogSchema, sleepTagSchema, type SleepLogInput } from "@/features/sleep/schemas";

export interface SleepFormValues {
  sleepDate: string;
  bedtime: string;
  wakeTime: string;
  note: string;
  tagIds: string[];
}

interface SleepFormProps {
  initial: SleepFormValues;
  /** When true, shows the quality tag checks (morning / completing a night). */
  showTags: boolean;
  tags: SleepTag[];
  onCreateTag: (name: string) => Promise<SleepTag>;
  submitLabel: string;
  submittingLabel: string;
  onSubmit: (input: SleepLogInput, tagIds: string[]) => Promise<void>;
  onCancel?: () => void;
}

export function SleepForm({
  initial,
  showTags,
  tags,
  onCreateTag,
  submitLabel,
  submittingLabel,
  onSubmit,
  onCancel,
}: SleepFormProps) {
  const [sleepDate, setSleepDate] = useState(initial.sleepDate);
  const [bedtime, setBedtime] = useState(initial.bedtime);
  const [wakeTime, setWakeTime] = useState(initial.wakeTime);
  const [note, setNote] = useState(initial.note);
  const [selectedTags, setSelectedTags] = useState<string[]>(initial.tagIds);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [showNewTag, setShowNewTag] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const [newTagError, setNewTagError] = useState<string | null>(null);
  const [isCreatingTag, setIsCreatingTag] = useState(false);

  const previewMinutes = estimatedSleepMinutes(bedtime || null, wakeTime || null);

  function toggleTag(id: string) {
    setSelectedTags((current) =>
      current.includes(id) ? current.filter((tagId) => tagId !== id) : [...current, id],
    );
  }

  async function handleCreateTag() {
    const parsed = sleepTagSchema.safeParse({ name: newTagName });
    if (!parsed.success) {
      setNewTagError(fieldErrors(parsed.error).name ?? "Nombre no válido");
      return;
    }
    setNewTagError(null);
    setIsCreatingTag(true);
    try {
      const created = await onCreateTag(parsed.data.name);
      setSelectedTags((current) => [...current, created.id]);
      setShowNewTag(false);
      setNewTagName("");
    } catch (error) {
      setNewTagError(
        error instanceof SleepApiError && error.isNetworkError
          ? "No se pudo conectar. Inténtalo de nuevo."
          : "No se pudo crear el check. ¿Quizá ya existe?",
      );
    } finally {
      setIsCreatingTag(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = sleepLogSchema.safeParse({ sleepDate, bedtime, wakeTime, note });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setIsSubmitting(true);

    try {
      await onSubmit(parsed.data, selectedTags);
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
        value={sleepDate}
        onChange={setSleepDate}
        error={errors.sleepDate}
      />

      <div className="flex gap-3">
        <div className="flex-1">
          <FormField
            id="bedtime"
            label="Hora de acostarse"
            type="time"
            value={bedtime}
            onChange={setBedtime}
            error={errors.bedtime}
          />
        </div>
        <div className="flex-1">
          <FormField
            id="wakeTime"
            label="Hora de despertar"
            type="time"
            value={wakeTime}
            onChange={setWakeTime}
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

      {showTags ? (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">¿Cómo has dormido?</span>
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => {
              const selected = selectedTags.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleTag(tag.id)}
                  className={`min-h-11 rounded-full border px-4 text-sm font-medium ${
                    selected
                      ? "border-primary bg-primary text-white"
                      : "border-border text-muted active:bg-surface-raised"
                  }`}
                >
                  {tag.name}
                </button>
              );
            })}
          </div>

          {showNewTag ? (
            <div className="mt-1 flex flex-col gap-2 rounded-lg bg-surface-raised p-3">
              <label htmlFor="newTagName" className="text-sm font-medium">
                Nuevo check propio
              </label>
              <input
                id="newTagName"
                value={newTagName}
                onChange={(event) => setNewTagName(event.target.value)}
                placeholder="Ej.: pesadillas"
                className="min-h-11 rounded-lg border border-border bg-surface px-3 text-base text-foreground outline-none focus:border-accent"
              />
              {newTagError ? <p className="text-sm text-danger">{newTagError}</p> : null}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCreateTag}
                  disabled={isCreatingTag}
                  className="min-h-11 flex-1 rounded-lg bg-primary px-4 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
                >
                  {isCreatingTag ? "Añadiendo…" : "Añadir"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewTag(false);
                    setNewTagError(null);
                  }}
                  disabled={isCreatingTag}
                  className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-muted disabled:opacity-50"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowNewTag(true)}
              className="flex items-center gap-1 self-start text-sm font-medium text-accent"
            >
              <Plus aria-hidden className="size-4" />
              Nuevo check
            </button>
          )}
        </div>
      ) : null}

      <div className="flex flex-col gap-1">
        <label htmlFor="note" className="text-sm font-medium">
          Nota (opcional)
        </label>
        <textarea
          id="note"
          name="note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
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

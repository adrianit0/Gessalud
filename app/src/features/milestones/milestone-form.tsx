"use client";

import { useState } from "react";
import { FormField } from "@/components/form-field";
import { fieldErrors } from "@/features/auth/schemas";
import { MilestoneApiError } from "@/features/milestones/api";
import { milestoneSchema, type MilestoneInput } from "@/features/milestones/schemas";
import { todayIsoDate } from "@/lib/dates";

interface MilestoneFormProps {
  /** Initial values when editing; omit to create. */
  initial?: { title: string; occurredAt: string; description: string };
  submitLabel: string;
  submittingLabel: string;
  onSubmit: (input: MilestoneInput) => Promise<void>;
  onCancel?: () => void;
}

export function MilestoneForm({
  initial,
  submitLabel,
  submittingLabel,
  onSubmit,
  onCancel,
}: MilestoneFormProps) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [occurredAt, setOccurredAt] = useState(initial?.occurredAt ?? todayIsoDate());
  const [description, setDescription] = useState(initial?.description ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = milestoneSchema.safeParse({ title, occurredAt, description });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setIsSubmitting(true);

    try {
      await onSubmit(parsed.data);
      if (!initial) {
        setTitle("");
        setOccurredAt(todayIsoDate());
        setDescription("");
      }
    } catch (error) {
      setFormError(
        error instanceof MilestoneApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo guardar el hito. Inténtalo de nuevo más tarde.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <FormField id="title" label="Título" value={title} onChange={setTitle} error={errors.title} />
      <FormField
        id="occurredAt"
        label="Fecha"
        type="date"
        value={occurredAt}
        onChange={setOccurredAt}
        error={errors.occurredAt}
      />
      <div className="flex flex-col gap-1">
        <label htmlFor="description" className="text-sm font-medium">
          Descripción (opcional)
        </label>
        <textarea
          id="description"
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={2}
          placeholder="Ej.: último refresco azucarado"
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

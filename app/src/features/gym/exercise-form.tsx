"use client";

import { useState } from "react";
import { FormField } from "@/components/form-field";
import { fieldErrors } from "@/features/auth/schemas";
import type { GymExercise } from "@/features/gym/api";
import { equipmentLabels, equipmentValues, type MuscleGroup } from "@/features/gym/catalog";
import { MuscleChips } from "@/features/gym/muscle-chips";
import { exerciseSchema, type ExerciseInput } from "@/features/gym/schemas";

interface ExerciseFormProps {
  /** Own exercise being edited; omit to create one. */
  initial?: GymExercise;
  onSubmit: (input: ExerciseInput) => Promise<void>;
  onDelete?: () => Promise<void>;
  onCancel: () => void;
}

/** Create or edit an own exercise (It-19): name, muscle groups and equipment. */
export function ExerciseForm({ initial, onSubmit, onDelete, onCancel }: ExerciseFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [primary, setPrimary] = useState<MuscleGroup[]>(initial?.primaryMuscles ?? []);
  const [secondary, setSecondary] = useState<MuscleGroup[]>(initial?.secondaryMuscles ?? []);
  const [equipment, setEquipment] = useState<string>(initial?.equipment ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const parsed = exerciseSchema.safeParse({
      name,
      primaryMuscles: primary,
      secondaryMuscles: secondary.filter((muscle) => !primary.includes(muscle)),
      equipment,
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setIsSubmitting(true);
    try {
      await onSubmit(parsed.data);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "No se pudo guardar el ejercicio.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!onDelete || !window.confirm(`¿Borrar el ejercicio «${initial?.name}»?`)) {
      return;
    }
    setIsSubmitting(true);
    try {
      await onDelete();
    } catch {
      setFormError("No se pudo borrar el ejercicio.");
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <FormField
        id="exercise-name"
        label="Nombre"
        value={name}
        onChange={setName}
        error={errors.name}
        autoComplete="off"
      />

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Grupos musculares principales</span>
        <MuscleChips
          label="Grupos musculares principales"
          selected={primary}
          onChange={setPrimary}
        />
        {errors.primaryMuscles ? (
          <p role="alert" className="text-sm text-danger">
            {errors.primaryMuscles}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Secundarios (opcional)</span>
        <MuscleChips
          label="Grupos musculares secundarios"
          selected={secondary}
          onChange={setSecondary}
          exclude={primary}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="exercise-form-equipment" className="text-sm font-medium">
          Material (opcional)
        </label>
        <select
          id="exercise-form-equipment"
          value={equipment}
          onChange={(event) => setEquipment(event.target.value)}
          className="min-h-11 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent"
        >
          <option value="">Sin indicar</option>
          {equipmentValues.map((value) => (
            <option key={value} value={value}>
              {equipmentLabels[value]}
            </option>
          ))}
        </select>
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
          {isSubmitting ? "Guardando…" : initial ? "Guardar cambios" : "Crear ejercicio"}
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
      {onDelete ? (
        <button
          type="button"
          onClick={handleDelete}
          disabled={isSubmitting}
          className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-danger disabled:opacity-50"
        >
          Borrar ejercicio
        </button>
      ) : null}
    </form>
  );
}

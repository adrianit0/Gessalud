"use client";

import { ArrowLeft, CircleCheck, Minus, NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { FormField } from "@/components/form-field";
import { fieldErrors } from "@/features/auth/schemas";
import { useLocalData } from "@/features/diary/local-data-provider";
import {
  editableSets,
  parseEditedSets,
  suggestedCompletion,
  type DraftSet,
} from "@/features/gym/active-workout";
import type { GymExercise, GymWorkout } from "@/features/gym/api";
import { bestSet, formatSet, plannedText } from "@/features/gym/history";
import { updateWorkout } from "@/features/gym/repository";
import { finishSchema } from "@/features/gym/schemas";
import { SetRow } from "@/features/gym/set-row";
import { WorkoutActivityForm } from "@/features/gym/workout-activity-form";
import { formatDateEs } from "@/features/weight/stats";

interface WorkoutDetailProps {
  workout: GymWorkout;
  exercisesById: ReadonlyMap<string, GymExercise>;
  /** It has a live activity log in Deporte. */
  registered: boolean;
  onBack: () => void;
  onDelete: () => void;
}

type Mode = "view" | "edit" | "register";

/**
 * A finished workout (HU-108, HU-109): its exercises and sets, editing (sets,
 * day, duration), «Registrar en el diario» while it has no activity in
 * Deporte, and delete. Opened with page state (no dynamic routes).
 */
export function WorkoutDetail({
  workout,
  exercisesById,
  registered,
  onBack,
  onDelete,
}: WorkoutDetailProps) {
  const { db, requestSync } = useLocalData();
  const [mode, setMode] = useState<Mode>("view");
  const [performedOn, setPerformedOn] = useState(workout.performedOn);
  const [minutes, setMinutes] = useState(String(workout.durationMinutes));
  const [sets, setSets] = useState<DraftSet[][]>(() =>
    workout.exercises.map((exercise) => editableSets(exercise.sets)),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const completion = suggestedCompletion(
    workout.exercises.map((exercise) => ({
      planned: exercise.planned.sets,
      done: exercise.sets.length,
    })),
  );

  function startEditing() {
    setPerformedOn(workout.performedOn);
    setMinutes(String(workout.durationMinutes));
    setSets(workout.exercises.map((exercise) => editableSets(exercise.sets)));
    setErrors({});
    setFormError(null);
    setMode("edit");
  }

  function changeSets(exerciseIndex: number, change: (current: DraftSet[]) => DraftSet[]) {
    setSets((current) =>
      current.map((item, index) => (index === exerciseIndex ? change(item) : item)),
    );
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    const parsed = finishSchema.safeParse({ performedOn, durationMinutes: minutes });
    const parsedSets = sets.map(parseEditedSets);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    if (parsedSets.some((item) => item === null)) {
      setFormError("Revisa las series: peso entre 0 y 500 kg y repeticiones entre 1 y 100.");
      return;
    }
    setFormError(null);
    setIsSaving(true);
    try {
      await updateWorkout(db, workout.id, {
        ...parsed.data,
        exercises: workout.exercises.map((exercise, index) => ({
          ...exercise,
          sets: parsedSets[index] ?? exercise.sets,
        })),
      });
      void requestSync();
      setMode("view");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "No se pudieron guardar los cambios.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <button
        type="button"
        onClick={onBack}
        className="flex min-h-11 items-center gap-2 self-start text-sm font-medium text-accent"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Gimnasio
      </button>

      <section className="rounded-xl border border-border bg-surface p-4">
        <h2 className="text-lg font-semibold">
          {workout.routineName} · {workout.dayName}
        </h2>
        <p className="text-sm text-muted">
          {formatDateEs(workout.performedOn)} · {workout.durationMinutes} min
        </p>
        <p
          className={`mt-2 flex items-center gap-1 text-sm ${registered ? "text-success" : "text-muted"}`}
        >
          {registered ? (
            <>
              <CircleCheck aria-hidden className="size-4" />
              Registrado en Deporte
            </>
          ) : (
            "Sin registrar en el diario"
          )}
        </p>
      </section>

      {mode === "register" ? (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Registrar en tu actividad física</h2>
          <div className="mt-3">
            <WorkoutActivityForm
              workout={workout}
              completion={completion}
              onSaved={() => setMode("view")}
              onCancel={() => setMode("view")}
            />
          </div>
        </section>
      ) : null}

      {mode === "edit" ? (
        <form onSubmit={handleSave} noValidate className="flex flex-col gap-4">
          <section className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-surface p-4">
            <FormField
              id="edit-date"
              label="Fecha"
              type="date"
              value={performedOn}
              onChange={setPerformedOn}
              error={errors.performedOn}
            />
            <FormField
              id="edit-minutes"
              label="Duración (min)"
              inputMode="numeric"
              value={minutes}
              onChange={setMinutes}
              error={errors.durationMinutes}
            />
          </section>
          {workout.exercises.map((exercise, exerciseIndex) => (
            <section
              key={exerciseIndex}
              className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4"
            >
              <h3 className="text-base font-semibold">{exercise.exerciseName}</h3>
              {sets[exerciseIndex].length === 0 ? (
                <p className="text-sm text-muted">Sin series.</p>
              ) : (
                <ol className="flex flex-col gap-2">
                  {sets[exerciseIndex].map((set, setIndex) => (
                    <SetRow
                      key={setIndex}
                      idPrefix={`edit-${exerciseIndex}-${setIndex}`}
                      number={setIndex + 1}
                      set={set}
                      onChange={(patch) =>
                        changeSets(exerciseIndex, (current) =>
                          current.map((item, index) =>
                            index === setIndex ? { ...item, ...patch } : item,
                          ),
                        )
                      }
                    />
                  ))}
                </ol>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    changeSets(exerciseIndex, (current) => [
                      ...current,
                      current[current.length - 1] ?? {
                        weight: "",
                        reps: String(exercise.planned.reps || 10),
                        doneAt: null,
                      },
                    ])
                  }
                  className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-border text-sm font-medium"
                >
                  <Plus aria-hidden className="size-4" />
                  Añadir serie
                </button>
                <button
                  type="button"
                  onClick={() => changeSets(exerciseIndex, (current) => current.slice(0, -1))}
                  disabled={sets[exerciseIndex].length === 0}
                  className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-border text-sm font-medium text-muted disabled:opacity-40"
                >
                  <Minus aria-hidden className="size-4" />
                  Quitar la última
                </button>
              </div>
            </section>
          ))}
          {formError ? (
            <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
              {formError}
            </p>
          ) : null}
          <p className="text-xs text-muted">
            Los cambios no modifican su actividad en Deporte: si cambias la fecha o la duración,
            edítala también allí.
          </p>
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-11 flex-1 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
            >
              {isSaving ? "Guardando…" : "Guardar cambios"}
            </button>
            <button
              type="button"
              onClick={() => setMode("view")}
              disabled={isSaving}
              className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-muted disabled:opacity-50"
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : null}

      {mode === "view" ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={startEditing}
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border text-sm font-medium"
            >
              <Pencil aria-hidden className="size-4 text-accent" />
              Editar
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border text-sm font-medium text-danger"
            >
              <Trash2 aria-hidden className="size-4" />
              Borrar
            </button>
          </div>
          {!registered ? (
            <button
              type="button"
              onClick={() => setMode("register")}
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
            >
              <NotebookPen aria-hidden className="size-4" />
              Registrar en el diario
            </button>
          ) : null}
          <ul className="flex flex-col gap-3">
            {workout.exercises.map((exercise, index) => {
              const best = bestSet(exercise.sets);
              const replacedName = exercise.replacedExerciseId
                ? exercisesById.get(exercise.replacedExerciseId)?.name
                : null;
              return (
                <li key={index} className="rounded-xl border border-border bg-surface p-4">
                  <p className="text-base font-semibold">{exercise.exerciseName}</p>
                  <p className="text-xs text-muted">
                    Objetivo: {plannedText(exercise.planned)}
                    {replacedName ? ` · en lugar de ${replacedName}` : ""}
                  </p>
                  <p className="mt-2 text-sm">
                    {exercise.sets.length === 0
                      ? "Sin series hechas"
                      : exercise.sets.map(formatSet).join(" · ")}
                  </p>
                  {best ? (
                    <p className="text-xs text-success">Mejor serie: {formatSet(best)}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
    </div>
  );
}

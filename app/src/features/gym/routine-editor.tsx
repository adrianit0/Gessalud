"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { BottomSheet } from "@/components/bottom-sheet";
import { useLocalData } from "@/features/diary/local-data-provider";
import type { GymExercise, RoutineDay, RoutineExercise } from "@/features/gym/api";
import { ExercisePicker } from "@/features/gym/exercise-picker";
import { plannedText } from "@/features/gym/history";
import { InlineName } from "@/features/gym/inline-name";
import { PlannedForm } from "@/features/gym/planned-form";
import {
  changeRoutineDays,
  mapDay,
  moveItem,
  newDay,
  newRoutineExercise,
  renameRoutine,
  setPlanned,
} from "@/features/gym/repository";

interface RoutineEditorProps {
  routineId: string;
  exercises: GymExercise[];
  onClose: () => void;
}

type Sheet =
  | { kind: "add"; dayId: string }
  | { kind: "planned"; dayId: string; item: RoutineExercise }
  | null;

const iconButton =
  "flex size-11 shrink-0 items-center justify-center rounded-lg border border-border disabled:opacity-30";

/**
 * Routine editor (HU-100, HU-101): name, days (renamed, reordered with ↑ ↓,
 * removed) and their exercises with target sets × reps and weight. Every
 * change is saved on the device at once; the upload happens once, when the
 * editor closes (1 invocation per editing session).
 */
export function RoutineEditor({ routineId, exercises, onClose }: RoutineEditorProps) {
  const { db, requestSync } = useLocalData();
  const routine = useLiveQuery(() => db.gymRoutines.get(routineId), [db, routineId]);
  const [sheet, setSheet] = useState<Sheet>(null);
  // Stable: the sheet re-runs its focus effect when onClose changes.
  const closeSheet = useCallback(() => setSheet(null), []);

  // One upload for the whole editing session.
  useEffect(() => () => void requestSync(), [requestSync]);

  const namesById = new Map(exercises.map((exercise) => [exercise.id, exercise.name]));

  if (routine === undefined) {
    return <p className="p-4 text-sm text-muted">Cargando rutina…</p>;
  }
  if (!routine || routine.deletedAt) {
    return (
      <div className="flex flex-col gap-3 p-4">
        <p className="text-sm text-muted">Esta rutina ya no existe.</p>
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium"
        >
          Volver a Mis rutinas
        </button>
      </div>
    );
  }

  function changeDays(change: (days: RoutineDay[]) => RoutineDay[]) {
    return changeRoutineDays(db, routineId, change);
  }

  function changeDay(dayId: string, change: (day: RoutineDay) => RoutineDay) {
    return changeDays((days) => mapDay(days, dayId, change));
  }

  async function handleRemoveDay(day: RoutineDay) {
    if (
      day.exercises.length > 0 &&
      !window.confirm(
        `¿Quitar «${day.name}» y sus ${day.exercises.length} ejercicios de la rutina?`,
      )
    ) {
      return;
    }
    await changeDays((days) => days.filter((item) => item.id !== day.id));
  }

  async function handlePick(dayId: string, exercise: GymExercise) {
    await changeDay(dayId, (day) => ({
      ...day,
      exercises: [...day.exercises, newRoutineExercise(exercise.id)],
    }));
    setSheet(null);
  }

  const days = routine.days;

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <button
        type="button"
        onClick={onClose}
        className="flex min-h-11 items-center gap-2 self-start text-sm font-medium text-accent"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Mis rutinas
      </button>

      <section className="rounded-xl border border-border bg-surface p-4">
        <h2 className="text-xs font-medium text-muted">Nombre de la rutina</h2>
        <InlineName
          id="routine-name"
          value={routine.name}
          label="nombre de la rutina"
          className="text-lg font-semibold"
          onSave={async (name) => {
            await renameRoutine(db, routineId, name);
          }}
        />
      </section>

      {days.map((day, dayIndex) => (
        <section
          key={day.id}
          className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4"
        >
          <div className="flex items-center gap-1">
            <InlineName
              id={`day-name-${day.id}`}
              value={day.name}
              label={`nombre de ${day.name}`}
              className="text-base font-semibold"
              onSave={async (name) => {
                await changeDay(day.id, (current) => ({ ...current, name }));
              }}
            />
            <button
              type="button"
              aria-label={`Subir ${day.name}`}
              disabled={dayIndex === 0}
              onClick={() => changeDays((current) => moveItem(current, dayIndex, -1))}
              className={iconButton}
            >
              <ArrowUp aria-hidden className="size-4" />
            </button>
            <button
              type="button"
              aria-label={`Bajar ${day.name}`}
              disabled={dayIndex === days.length - 1}
              onClick={() => changeDays((current) => moveItem(current, dayIndex, 1))}
              className={iconButton}
            >
              <ArrowDown aria-hidden className="size-4" />
            </button>
            <button
              type="button"
              aria-label={`Quitar ${day.name}`}
              onClick={() => handleRemoveDay(day)}
              className={`${iconButton} text-danger`}
            >
              <Trash2 aria-hidden className="size-4" />
            </button>
          </div>

          {day.exercises.length === 0 ? (
            <p className="rounded-lg bg-surface-raised p-3 text-sm text-muted">
              Aún no hay ejercicios en este día. Añade el primero.
            </p>
          ) : (
            <ol className="flex flex-col divide-y divide-border">
              {day.exercises.map((item, index) => (
                <li key={item.id} className="flex items-center gap-1 py-2">
                  <button
                    type="button"
                    onClick={() => setSheet({ kind: "planned", dayId: day.id, item })}
                    className="flex min-h-11 min-w-0 flex-1 flex-col justify-center text-left"
                  >
                    <span className="truncate text-sm font-medium">
                      {index + 1}. {namesById.get(item.exerciseId) ?? "Ejercicio"}
                    </span>
                    <span className="text-xs text-accent">{plannedText(item)}</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Subir ejercicio"
                    disabled={index === 0}
                    onClick={() =>
                      changeDay(day.id, (current) => ({
                        ...current,
                        exercises: moveItem(current.exercises, index, -1),
                      }))
                    }
                    className={iconButton}
                  >
                    <ArrowUp aria-hidden className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Bajar ejercicio"
                    disabled={index === day.exercises.length - 1}
                    onClick={() =>
                      changeDay(day.id, (current) => ({
                        ...current,
                        exercises: moveItem(current.exercises, index, 1),
                      }))
                    }
                    className={iconButton}
                  >
                    <ArrowDown aria-hidden className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Quitar ${namesById.get(item.exerciseId) ?? "ejercicio"}`}
                    onClick={() =>
                      changeDay(day.id, (current) => ({
                        ...current,
                        exercises: current.exercises.filter((other) => other.id !== item.id),
                      }))
                    }
                    className={`${iconButton} text-danger`}
                  >
                    <X aria-hidden className="size-4" />
                  </button>
                </li>
              ))}
            </ol>
          )}

          <button
            type="button"
            onClick={() => setSheet({ kind: "add", dayId: day.id })}
            className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-dashed border-border text-sm font-medium text-accent"
          >
            <Plus aria-hidden className="size-4" />
            Añadir ejercicio
          </button>
        </section>
      ))}

      <button
        type="button"
        onClick={() => changeDays((current) => [...current, newDay(`Día ${current.length + 1}`)])}
        className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border text-sm font-medium"
      >
        <Plus aria-hidden className="size-4" />
        Añadir día
      </button>

      <button
        type="button"
        onClick={onClose}
        className="min-h-11 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
      >
        Listo
      </button>

      {sheet?.kind === "add" ? (
        <BottomSheet title="Añadir ejercicio" onClose={closeSheet}>
          <ExercisePicker
            exercises={exercises}
            onPick={(exercise) => handlePick(sheet.dayId, exercise)}
          />
        </BottomSheet>
      ) : null}
      {sheet?.kind === "planned" ? (
        <BottomSheet
          title={namesById.get(sheet.item.exerciseId) ?? "Ejercicio"}
          onClose={closeSheet}
        >
          <PlannedForm
            item={sheet.item}
            onCancel={closeSheet}
            onSubmit={async (planned) => {
              await changeDays((current) =>
                setPlanned(current, sheet.dayId, sheet.item.id, planned),
              );
              setSheet(null);
            }}
          />
        </BottomSheet>
      ) : null}
    </div>
  );
}

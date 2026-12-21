"use client";

import { ArrowDown, ArrowUp, ClipboardList, Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { UndoToast } from "@/components/undo-toast";
import { useLocalData } from "@/features/diary/local-data-provider";
import type { GymRoutine } from "@/features/gym/api";
import { useGymExercises, useGymRoutines } from "@/features/gym/hooks";
import { RoutineEditor } from "@/features/gym/routine-editor";
import {
  createRoutine,
  deleteRoutine,
  moveRoutine,
  restoreRoutine,
} from "@/features/gym/repository";
import { gymNameSchema } from "@/features/gym/schemas";
import { useRegisterPageRefresh } from "@/features/shared/data-cache";

function routineSummary(routine: GymRoutine): string {
  const exercises = routine.days.reduce((total, day) => total + day.exercises.length, 0);
  const days = routine.days.length;
  return `${days} ${days === 1 ? "día" : "días"} · ${exercises} ${
    exercises === 1 ? "ejercicio" : "ejercicios"
  }`;
}

const iconButton =
  "flex size-11 shrink-0 items-center justify-center rounded-lg border border-border disabled:opacity-30";

/**
 * «Mis rutinas» (It-19, HU-100/HU-101): create, reorder (↑ ↓), edit and delete
 * (with undo) routines. The editor opens with page state (static export: no
 * dynamic routes). Local-first (ADR-007).
 */
export default function GymRoutinesPage() {
  const { db, requestSync, refresh } = useLocalData();
  const routines = useGymRoutines();
  const exercises = useGymExercises();
  useRegisterPageRefresh(refresh);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState<GymRoutine | null>(null);
  const dismissToast = useCallback(() => setDeleted(null), []);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    const parsed = gymNameSchema.safeParse(name);
    if (!parsed.success) {
      setNameError(parsed.error.issues[0]?.message ?? "Nombre no válido");
      return;
    }
    const routine = await createRoutine(db, parsed.data);
    setName("");
    setNameError(null);
    setShowCreate(false);
    // The upload happens when the editor closes (one for the whole session).
    setEditingId(routine.id);
  }

  async function handleDelete(routine: GymRoutine) {
    await deleteRoutine(db, routine.id);
    void requestSync();
    setDeleted(routine);
  }

  async function handleUndo() {
    if (!deleted) {
      return;
    }
    await restoreRoutine(db, deleted.id);
    void requestSync();
    setDeleted(null);
  }

  async function handleMove(routine: GymRoutine, direction: -1 | 1) {
    await moveRoutine(db, routine.id, direction);
    void requestSync();
  }

  if (routines === undefined || exercises === undefined) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando rutinas…</p>
      </div>
    );
  }

  if (editingId) {
    return (
      <RoutineEditor
        routineId={editingId}
        exercises={exercises}
        onClose={() => setEditingId(null)}
      />
    );
  }

  const createForm = (
    <form
      onSubmit={handleCreate}
      noValidate
      className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4"
    >
      <label htmlFor="new-routine-name" className="text-sm font-medium">
        Nombre de la rutina
      </label>
      <input
        id="new-routine-name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="Ej.: Torso / pierna"
        maxLength={60}
        autoComplete="off"
        aria-invalid={Boolean(nameError)}
        aria-describedby={nameError ? "new-routine-name-error" : undefined}
        className="min-h-11 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent aria-[invalid=true]:border-danger"
      />
      {nameError ? (
        <p id="new-routine-name-error" role="alert" className="text-sm text-danger">
          {nameError}
        </p>
      ) : null}
      <div className="flex gap-3">
        <button
          type="submit"
          className="min-h-11 flex-1 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
        >
          Crear rutina
        </button>
        {routines.length > 0 ? (
          <button
            type="button"
            onClick={() => setShowCreate(false)}
            className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-muted"
          >
            Cancelar
          </button>
        ) : null}
      </div>
    </form>
  );

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      {routines.length === 0 ? (
        <>
          <EmptyState
            icon={ClipboardList}
            title="Crea tu primera rutina"
            description="Ponle nombre, añade días (por ejemplo «Día A · Pecho y tríceps») y en cada día los ejercicios con sus series, repeticiones y peso."
          />
          {createForm}
        </>
      ) : (
        <>
          {showCreate ? (
            createForm
          ) : (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
            >
              <Plus aria-hidden className="size-4" />
              Nueva rutina
            </button>
          )}
          <ul className="flex flex-col gap-3">
            {routines.map((routine, index) => (
              <li
                key={routine.id}
                className="flex items-center gap-1 rounded-xl border border-border bg-surface p-3"
              >
                <button
                  type="button"
                  onClick={() => setEditingId(routine.id)}
                  className="flex min-h-11 min-w-0 flex-1 flex-col justify-center text-left"
                >
                  <span className="truncate text-base font-semibold">{routine.name}</span>
                  <span className="flex items-center gap-1 text-xs text-muted">
                    <Pencil aria-hidden className="size-3 text-accent" />
                    {routineSummary(routine)}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Subir ${routine.name}`}
                  disabled={index === 0}
                  onClick={() => handleMove(routine, -1)}
                  className={iconButton}
                >
                  <ArrowUp aria-hidden className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Bajar ${routine.name}`}
                  disabled={index === routines.length - 1}
                  onClick={() => handleMove(routine, 1)}
                  className={iconButton}
                >
                  <ArrowDown aria-hidden className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Borrar ${routine.name}`}
                  onClick={() => handleDelete(routine)}
                  className={`${iconButton} text-danger`}
                >
                  <Trash2 aria-hidden className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {deleted ? (
        <UndoToast
          message={`Rutina «${deleted.name}» borrada`}
          onUndo={handleUndo}
          onDismiss={dismissToast}
        />
      ) : null}
    </div>
  );
}

"use client";

import { Dumbbell, Pencil, Plus, Search } from "lucide-react";
import { useCallback, useState } from "react";
import { BottomSheet } from "@/components/bottom-sheet";
import { EmptyState } from "@/components/empty-state";
import { useLocalData } from "@/features/diary/local-data-provider";
import type { GymExercise } from "@/features/gym/api";
import {
  equipmentLabels,
  equipmentValues,
  musclesText,
  type Equipment,
  type MuscleGroup,
} from "@/features/gym/catalog";
import { ExerciseForm } from "@/features/gym/exercise-form";
import { ExerciseHistory } from "@/features/gym/exercise-history";
import { useGymExercises, useGymWorkouts } from "@/features/gym/hooks";
import { MuscleChips } from "@/features/gym/muscle-chips";
import { createGymExercise, deleteGymExercise, updateGymExercise } from "@/features/gym/repository";
import type { ExerciseInput } from "@/features/gym/schemas";
import { filterExercises } from "@/features/gym/selection";
import { useRegisterPageRefresh } from "@/features/shared/data-cache";

type Sheet =
  | { kind: "create" }
  | { kind: "edit"; exercise: GymExercise }
  | { kind: "history"; exercise: GymExercise }
  | null;

/**
 * «Ejercicios» (It-19): the catalog (global + own) with search and filters by
 * muscle group and equipment; create, edit and delete own exercises; open the
 * history of any exercise (HU-106). Local-first (ADR-007).
 */
export default function GymExercisesPage() {
  const { db, userId, requestSync, refresh } = useLocalData();
  const exercises = useGymExercises();
  const workouts = useGymWorkouts();
  useRegisterPageRefresh(refresh);

  const [query, setQuery] = useState("");
  const [muscles, setMuscles] = useState<MuscleGroup[]>([]);
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const closeSheet = useCallback(() => setSheet(null), []);

  async function handleCreate(input: ExerciseInput) {
    await createGymExercise(db, userId, input);
    void requestSync();
    setSheet(null);
  }

  async function handleUpdate(exercise: GymExercise, input: ExerciseInput) {
    await updateGymExercise(db, exercise.id, input);
    void requestSync();
    setSheet(null);
  }

  async function handleDelete(exercise: GymExercise) {
    await deleteGymExercise(db, exercise.id);
    void requestSync();
    setSheet(null);
  }

  if (exercises === undefined || workouts === undefined) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando ejercicios…</p>
      </div>
    );
  }

  const results = filterExercises(exercises, { query, muscles, equipment });
  const hasCatalog = exercises.some((exercise) => exercise.deletedAt === null);

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <button
        type="button"
        onClick={() => setSheet({ kind: "create" })}
        className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
      >
        <Plus aria-hidden className="size-4" />
        Nuevo ejercicio
      </button>

      {!hasCatalog ? (
        <EmptyState
          icon={Dumbbell}
          title="El catálogo aún no ha llegado"
          description="Los ejercicios habituales se descargan al sincronizar. Pulsa «Actualizar» arriba con conexión o crea el tuyo."
        />
      ) : (
        <>
          <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
            <div className="relative">
              <label htmlFor="catalog-search" className="sr-only">
                Buscar ejercicio
              </label>
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
              />
              <input
                id="catalog-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar ejercicio"
                autoComplete="off"
                className="min-h-11 w-full rounded-lg border border-border bg-surface-raised pr-3 pl-9 text-base text-foreground outline-none focus:border-accent"
              />
            </div>
            <MuscleChips
              label="Grupos musculares"
              selected={muscles}
              onChange={setMuscles}
              scroll
            />
            <div className="flex flex-col gap-1">
              <label htmlFor="catalog-equipment" className="text-xs font-medium text-muted">
                Material
              </label>
              <select
                id="catalog-equipment"
                value={equipment ?? ""}
                onChange={(event) => setEquipment((event.target.value || null) as Equipment | null)}
                className="min-h-11 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent"
              >
                <option value="">Cualquier material</option>
                {equipmentValues.map((value) => (
                  <option key={value} value={value}>
                    {equipmentLabels[value]}
                  </option>
                ))}
              </select>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-surface p-4">
            <h2 className="text-sm font-medium text-muted">
              {results.length} {results.length === 1 ? "ejercicio" : "ejercicios"}
            </h2>
            {results.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Ningún ejercicio coincide con los filtros.</p>
            ) : (
              <ul className="mt-2 divide-y divide-border">
                {results.map((exercise) => (
                  <li key={exercise.id} className="flex items-center gap-2 py-1">
                    <button
                      type="button"
                      onClick={() => setSheet({ kind: "history", exercise })}
                      aria-label={`Historial de ${exercise.name}`}
                      className="flex min-h-14 min-w-0 flex-1 flex-col justify-center text-left"
                    >
                      <span className="text-sm font-medium">
                        {exercise.name}
                        {exercise.userId !== null ? (
                          <span className="ml-2 rounded-full bg-accent/15 px-2 py-0.5 text-xs text-accent">
                            Propio
                          </span>
                        ) : null}
                      </span>
                      <span className="text-xs text-muted">
                        {musclesText(exercise.primaryMuscles)}
                        {exercise.equipment ? ` · ${equipmentLabels[exercise.equipment]}` : ""}
                      </span>
                    </button>
                    {exercise.userId !== null ? (
                      <button
                        type="button"
                        onClick={() => setSheet({ kind: "edit", exercise })}
                        aria-label={`Editar ${exercise.name}`}
                        className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border text-accent"
                      >
                        <Pencil aria-hidden className="size-4" />
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {sheet?.kind === "create" ? (
        <BottomSheet title="Nuevo ejercicio" onClose={closeSheet}>
          <ExerciseForm onSubmit={handleCreate} onCancel={closeSheet} />
        </BottomSheet>
      ) : null}
      {sheet?.kind === "edit" ? (
        <BottomSheet title="Editar ejercicio" onClose={closeSheet}>
          <ExerciseForm
            initial={sheet.exercise}
            onSubmit={(input) => handleUpdate(sheet.exercise, input)}
            onDelete={() => handleDelete(sheet.exercise)}
            onCancel={closeSheet}
          />
        </BottomSheet>
      ) : null}
      {sheet?.kind === "history" ? (
        <BottomSheet title={`Historial · ${sheet.exercise.name}`} onClose={closeSheet}>
          <ExerciseHistory exerciseId={sheet.exercise.id} workouts={workouts} />
        </BottomSheet>
      ) : null}
    </div>
  );
}

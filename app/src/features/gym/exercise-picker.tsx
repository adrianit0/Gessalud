"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import type { GymExercise } from "@/features/gym/api";
import {
  equipmentLabels,
  equipmentValues,
  musclesText,
  type Equipment,
  type MuscleGroup,
} from "@/features/gym/catalog";
import { MuscleChips } from "@/features/gym/muscle-chips";
import { filterExercises } from "@/features/gym/selection";

interface ExercisePickerProps {
  exercises: GymExercise[];
  /** Preselected muscle filter (the original's primary muscles when replacing). */
  initialMuscles?: MuscleGroup[];
  /** Exercise not offered (the one being replaced). */
  excludeId?: string;
  onPick: (exercise: GymExercise) => void;
  /** Extra options above the list (e.g. «Cambiar también en la rutina»). */
  children?: React.ReactNode;
}

/**
 * Exercise selector (It-19, HU-101 and HU-105): search by name, filter by
 * primary muscle groups and equipment; one tap picks.
 */
export function ExercisePicker({
  exercises,
  initialMuscles = [],
  excludeId,
  onPick,
  children,
}: ExercisePickerProps) {
  const [query, setQuery] = useState("");
  const [muscles, setMuscles] = useState<MuscleGroup[]>(initialMuscles);
  const [equipment, setEquipment] = useState<Equipment | null>(null);

  const results = filterExercises(exercises, { query, muscles, equipment }).filter(
    (exercise) => exercise.id !== excludeId,
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <label htmlFor="exercise-search" className="sr-only">
          Buscar ejercicio
        </label>
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
        />
        <input
          id="exercise-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar ejercicio"
          autoComplete="off"
          className="min-h-11 w-full rounded-lg border border-border bg-surface-raised pr-3 pl-9 text-base text-foreground outline-none focus:border-accent"
        />
      </div>

      <MuscleChips label="Grupos musculares" selected={muscles} onChange={setMuscles} scroll />

      <div className="flex flex-col gap-1">
        <label htmlFor="exercise-equipment" className="text-xs font-medium text-muted">
          Material
        </label>
        <select
          id="exercise-equipment"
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

      {children}

      {results.length === 0 ? (
        <p className="rounded-lg bg-surface-raised p-3 text-sm text-muted">
          Ningún ejercicio coincide. Quita algún filtro o crea el tuyo en «Ejercicios».
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {results.map((exercise) => (
            <li key={exercise.id}>
              <button
                type="button"
                onClick={() => onPick(exercise)}
                className="flex min-h-14 w-full flex-col justify-center py-2 text-left active:bg-surface-raised"
              >
                <span className="text-sm font-medium">{exercise.name}</span>
                <span className="text-xs text-muted">
                  {musclesText(exercise.primaryMuscles)}
                  {exercise.equipment ? ` · ${equipmentLabels[exercise.equipment]}` : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

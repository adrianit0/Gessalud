"use client";

import { History, Trophy } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import type { GymWorkout } from "@/features/gym/api";
import { exerciseHistory, formatSet, formatShortDate, formatWeight } from "@/features/gym/history";

interface ExerciseHistoryProps {
  exerciseId: string;
  workouts: GymWorkout[];
}

/**
 * History of one exercise (HU-106): each day with its sets and the best one,
 * newest first, also when it replaced another exercise. Table only (DG-10).
 */
export function ExerciseHistory({ exerciseId, workouts }: ExerciseHistoryProps) {
  const entries = exerciseHistory(workouts, exerciseId);

  if (entries.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="Aún no hay historial"
        description="Cuando termines un entrenamiento con este ejercicio verás aquí cada serie, con su peso y sus repeticiones."
      />
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {entries.map((entry) => (
        <li key={entry.workoutId} className="rounded-xl border border-border bg-surface-raised p-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-sm font-semibold">{formatShortDate(entry.performedOn)}</p>
            <p className="truncate text-xs text-muted">
              {entry.routineName} · {entry.dayName}
              {entry.replaced ? " · por sustitución" : ""}
            </p>
          </div>
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th scope="col" className="py-1 text-left font-medium">
                  Serie
                </th>
                <th scope="col" className="py-1 text-right font-medium">
                  Peso
                </th>
                <th scope="col" className="py-1 text-right font-medium">
                  Reps
                </th>
              </tr>
            </thead>
            <tbody>
              {entry.sets.map((set, index) => (
                <tr key={index} className="border-t border-border">
                  <td className="py-1">{index + 1}</td>
                  <td className="py-1 text-right">
                    {set.weightKg === 0 ? "Peso corporal" : `${formatWeight(set.weightKg)} kg`}
                  </td>
                  <td className="py-1 text-right">{set.reps}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 flex items-center gap-1 text-xs text-success">
            <Trophy aria-hidden className="size-3.5" />
            Mejor serie: {formatSet(entry.best)}
          </p>
        </li>
      ))}
    </ul>
  );
}

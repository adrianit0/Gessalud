"use client";

import { Info } from "lucide-react";
import Link from "next/link";
import type { ActivityType } from "@/features/activity/api";
import { ActivityForm, type ActivityFormValues } from "@/features/activity/activity-form";
import { createActivityLog, createActivityType } from "@/features/activity/repository";
import type { ActivityLogInput, ActivityTypeInput, Completion } from "@/features/activity/schemas";
import { useLocalData } from "@/features/diary/local-data-provider";
import { useActivityLogs, useActivityTypes } from "@/features/diary/local-hooks";
import type { GymWorkout } from "@/features/gym/api";
import { formatNumber } from "@/features/gym/active-workout";
import { useGymWorkouts } from "@/features/gym/hooks";
import { linkActivityLog } from "@/features/gym/repository";
import { suggestActivityType, workoutCalories } from "@/features/gym/selection";

interface WorkoutActivityFormProps {
  workout: Pick<GymWorkout, "id" | "performedOn" | "durationMinutes">;
  completion: Completion;
  onSaved: () => void;
  onCancel?: () => void;
}

/**
 * Logs a finished workout in Deporte (HU-108) with the existing activity form,
 * prefilled: the gym activity type (DG-4/DG-5), the day and duration
 * confirmed, kcal proportional to the duration (editable) and how it ended.
 * Creates exactly one activity log and links it to the workout.
 */
export function WorkoutActivityForm({
  workout,
  completion,
  onSaved,
  onCancel,
}: WorkoutActivityFormProps) {
  const { db, userId, requestSync } = useLocalData();
  const types = useActivityTypes();
  const logs = useActivityLogs();
  const workouts = useGymWorkouts();

  if (types === undefined || logs === undefined || workouts === undefined) {
    return <p className="text-sm text-muted">Cargando…</p>;
  }

  const selectable = types.filter((type) => type.deletedAt === null);
  const type = suggestActivityType(types, logs, workouts);
  const kcal = workoutCalories(type, workout.durationMinutes);
  const initial: ActivityFormValues = {
    activityTypeId: type?.id ?? "",
    performedAt: workout.performedOn,
    completion,
    quality: "0",
    note: "",
    durationMinutes: String(workout.durationMinutes),
    calories: kcal === null ? "" : formatNumber(kcal),
  };

  async function handleCreateType(input: ActivityTypeInput): Promise<ActivityType> {
    return createActivityType(db, userId, input);
  }

  async function handleSubmit(input: ActivityLogInput) {
    const log = await createActivityLog(db, input);
    await linkActivityLog(db, workout.id, log.id);
    void requestSync();
    onSaved();
  }

  return (
    <div className="flex flex-col gap-3">
      {kcal === null ? (
        <p className="flex items-start gap-2 rounded-lg bg-surface-raised p-3 text-sm text-muted">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
          <span>
            Sin kcal por defecto para este deporte.{" "}
            <Link href="/activity-types" className="font-medium text-accent underline">
              Configura duración y kcal en Mis deportes
            </Link>{" "}
            y se calcularán solas la próxima vez.
          </span>
        </p>
      ) : null}
      <ActivityForm
        types={selectable}
        onCreateType={handleCreateType}
        initial={initial}
        submitLabel="Registrar en el diario"
        submittingLabel="Registrando…"
        onSubmit={handleSubmit}
        onCancel={onCancel}
      />
    </div>
  );
}

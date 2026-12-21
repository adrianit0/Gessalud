"use client";

import { ChevronRight, CircleCheck, ClipboardList, Dumbbell, Library, Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { UndoToast } from "@/components/undo-toast";
import { deleteActivityLog, restoreActivityLog } from "@/features/activity/repository";
import { useLocalData } from "@/features/diary/local-data-provider";
import { useActivityLogs } from "@/features/diary/local-hooks";
import { newId } from "@/features/diary/repository";
import { saveActiveWorkout, startWorkout } from "@/features/gym/active-workout";
import { ActiveWorkoutNotice } from "@/features/gym/active-workout-notice";
import type { GymWorkout } from "@/features/gym/api";
import { formatShortDate } from "@/features/gym/history";
import {
  useActiveWorkout,
  useGymExercises,
  useGymRoutines,
  useGymWorkouts,
} from "@/features/gym/hooks";
import { deleteWorkout, restoreWorkout } from "@/features/gym/repository";
import { isRegistered, suggestDayId, suggestRoutineId } from "@/features/gym/selection";
import { WorkoutDetail } from "@/features/gym/workout-detail";
import { useRegisterPageRefresh } from "@/features/shared/data-cache";

const RECENT = 10;

interface Deleted {
  workout: GymWorkout;
  activityLogId: string | null;
}

function setsDone(workout: GymWorkout): number {
  return workout.exercises.reduce((total, exercise) => total + exercise.sets.length, 0);
}

/**
 * «Gimnasio» (It-19): notice of a workout left open, routine and day
 * suggested to start with one tap (HU-102), the latest workouts (view, edit,
 * log in Deporte, delete with undo) and links to routines and exercises.
 */
export default function GymPage() {
  const { db, requestSync, refresh } = useLocalData();
  const router = useRouter();
  const routines = useGymRoutines();
  const exercises = useGymExercises();
  const workouts = useGymWorkouts();
  const logs = useActivityLogs();
  const active = useActiveWorkout();
  useRegisterPageRefresh(refresh);

  const [chosenRoutineId, setChosenRoutineId] = useState<string | null>(null);
  const [chosenDay, setChosenDay] = useState<{ routineId: string; dayId: string } | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [deleted, setDeleted] = useState<Deleted | null>(null);
  const dismissToast = useCallback(() => setDeleted(null), []);

  if (
    routines === undefined ||
    exercises === undefined ||
    workouts === undefined ||
    logs === undefined ||
    active === undefined
  ) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando gimnasio…</p>
      </div>
    );
  }

  const exercisesById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const logsById = new Map(logs.map((log) => [log.id, log]));
  const routineId =
    chosenRoutineId && routines.some((routine) => routine.id === chosenRoutineId)
      ? chosenRoutineId
      : suggestRoutineId(routines, workouts);
  const routine = routines.find((item) => item.id === routineId);
  const dayId =
    routine &&
    chosenDay?.routineId === routine.id &&
    routine.days.some((day) => day.id === chosenDay.dayId)
      ? chosenDay.dayId
      : routine
        ? suggestDayId(routine, workouts)
        : null;
  const day = routine?.days.find((item) => item.id === dayId);

  async function handleStart() {
    if (!routine || !day || day.exercises.length === 0 || active) {
      return;
    }
    setIsStarting(true);
    try {
      await saveActiveWorkout(db, startWorkout(routine, day, exercisesById, newId(), new Date()));
      router.push("/gym-workout");
    } finally {
      setIsStarting(false);
    }
  }

  async function handleDelete(workout: GymWorkout) {
    const registered = isRegistered(workout, logsById);
    const alsoActivity =
      registered &&
      window.confirm(
        "Este entrenamiento está registrado en tu actividad física. ¿Borrar también la actividad del diario?",
      );
    await deleteWorkout(db, workout.id);
    if (alsoActivity && workout.activityLogId) {
      await deleteActivityLog(db, workout.activityLogId);
    }
    void requestSync();
    setOpenId(null);
    setDeleted({ workout, activityLogId: alsoActivity ? workout.activityLogId : null });
  }

  async function handleUndo() {
    if (!deleted) {
      return;
    }
    await restoreWorkout(db, deleted.workout.id);
    if (deleted.activityLogId) {
      await restoreActivityLog(db, deleted.activityLogId);
    }
    void requestSync();
    setDeleted(null);
  }

  const toast = deleted ? (
    <UndoToast
      message={
        deleted.activityLogId ? "Entrenamiento y actividad borrados" : "Entrenamiento borrado"
      }
      onUndo={handleUndo}
      onDismiss={dismissToast}
    />
  ) : null;

  const opened = workouts.find((workout) => workout.id === openId);
  if (opened) {
    return (
      <>
        <WorkoutDetail
          key={opened.id}
          workout={opened}
          exercisesById={exercisesById}
          registered={isRegistered(opened, logsById)}
          onBack={() => setOpenId(null)}
          onDelete={() => handleDelete(opened)}
        />
        {toast}
      </>
    );
  }

  const visible = showAll ? workouts : workouts.slice(0, RECENT);

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <ActiveWorkoutNotice />

      {active ? null : routines.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="Crea tu primera rutina"
          description="Organiza tus ejercicios por días con sus series, repeticiones y peso, y entrena con ella desde aquí con un toque."
        >
          <Link
            href="/gym-routines"
            className="min-h-11 rounded-lg bg-primary px-6 py-3 text-sm font-medium text-white active:bg-primary-strong"
          >
            Crear rutina
          </Link>
        </EmptyState>
      ) : (
        <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="start-routine" className="text-sm font-medium">
              Rutina
            </label>
            <select
              id="start-routine"
              value={routineId ?? ""}
              onChange={(event) => {
                setChosenRoutineId(event.target.value);
                setChosenDay(null);
              }}
              className="min-h-11 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent"
            >
              {routines.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          {routine && routine.days.length > 0 ? (
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium">Día</span>
              <div role="radiogroup" aria-label="Día de la rutina" className="flex flex-wrap gap-2">
                {routine.days.map((item) => {
                  const selected = item.id === dayId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setChosenDay({ routineId: routine.id, dayId: item.id })}
                      className={`min-h-11 rounded-full border px-4 text-sm font-medium ${
                        selected
                          ? "border-primary bg-primary text-white"
                          : "border-border text-muted active:bg-surface-raised"
                      }`}
                    >
                      {item.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {day && day.exercises.length === 0 ? (
            <p className="rounded-lg bg-surface-raised p-3 text-sm text-muted">
              Este día aún no tiene ejercicios.{" "}
              <Link href="/gym-routines" className="font-medium text-accent underline">
                Añádelos en Mis rutinas
              </Link>
              .
            </p>
          ) : null}
          {routine && routine.days.length === 0 ? (
            <p className="rounded-lg bg-surface-raised p-3 text-sm text-muted">
              Esta rutina no tiene días.{" "}
              <Link href="/gym-routines" className="font-medium text-accent underline">
                Añádelos en Mis rutinas
              </Link>
              .
            </p>
          ) : null}

          <button
            type="button"
            onClick={handleStart}
            disabled={!day || day.exercises.length === 0 || isStarting}
            className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-base font-semibold text-white active:bg-primary-strong disabled:opacity-50"
          >
            <Play aria-hidden className="size-5" />
            {isStarting ? "Empezando…" : "Comenzar entrenamiento"}
          </button>
        </section>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Link
          href="/gym-routines"
          className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm font-medium"
        >
          <ClipboardList aria-hidden className="size-4 text-accent" />
          <span className="flex-1">Mis rutinas</span>
          <ChevronRight aria-hidden className="size-4 text-muted" />
        </Link>
        <Link
          href="/gym-exercises"
          className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm font-medium"
        >
          <Library aria-hidden className="size-4 text-accent" />
          <span className="flex-1">Ejercicios</span>
          <ChevronRight aria-hidden className="size-4 text-muted" />
        </Link>
      </div>

      <section className="rounded-xl border border-border bg-surface p-4">
        <h2 className="text-sm font-medium text-muted">Últimos entrenamientos</h2>
        {workouts.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            Aún no has terminado ningún entrenamiento. Aquí verás cada sesión con sus series.
          </p>
        ) : (
          <>
            <ul className="mt-2 divide-y divide-border">
              {visible.map((workout) => (
                <li key={workout.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(workout.id)}
                    className="flex min-h-14 w-full items-center gap-3 py-2 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {workout.routineName} · {workout.dayName}
                      </span>
                      <span className="text-xs text-muted">
                        {formatShortDate(workout.performedOn)} · {workout.durationMinutes} min ·{" "}
                        {setsDone(workout)} series
                      </span>
                    </span>
                    {isRegistered(workout, logsById) ? (
                      <CircleCheck
                        aria-label="Registrado en Deporte"
                        className="size-4 shrink-0 text-success"
                      />
                    ) : null}
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
                  </button>
                </li>
              ))}
            </ul>
            {workouts.length > RECENT ? (
              <button
                type="button"
                onClick={() => setShowAll((current) => !current)}
                className="mt-2 min-h-11 w-full rounded-lg border border-border text-sm font-medium text-accent"
              >
                {showAll ? "Ver menos" : `Ver todos (${workouts.length})`}
              </button>
            ) : null}
          </>
        )}
      </section>

      {toast}
    </div>
  );
}

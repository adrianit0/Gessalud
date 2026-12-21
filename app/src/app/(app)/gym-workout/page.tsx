"use client";

import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleCheck,
  CircleDot,
  Dumbbell,
  History,
  ListOrdered,
  Minus,
  Plus,
  Timer,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BottomSheet } from "@/components/bottom-sheet";
import { EmptyState } from "@/components/empty-state";
import { useLocalData } from "@/features/diary/local-data-provider";
import {
  addSet,
  doneSets,
  draftCompletion,
  draftExerciseStatus,
  exerciseStatusLabels,
  formatElapsed,
  goToExercise,
  removeLastSet,
  replaceExercise,
  saveActiveWorkout,
  toggleSetDone,
  updateSet,
  type ActiveWorkout,
  type ExerciseStatus,
} from "@/features/gym/active-workout";
import type { GymExercise, GymWorkout } from "@/features/gym/api";
import { ExerciseHistory } from "@/features/gym/exercise-history";
import { ExercisePicker } from "@/features/gym/exercise-picker";
import { FinishStep } from "@/features/gym/finish-step";
import { formatLastTime, lastTime, lastWeight, plannedText } from "@/features/gym/history";
import {
  useActiveWorkout,
  useGymExercises,
  useGymRoutines,
  useGymWorkouts,
} from "@/features/gym/hooks";
import { changeRoutineDays, replaceInRoutine } from "@/features/gym/repository";
import { SetRow } from "@/features/gym/set-row";
import { WorkoutActivityForm } from "@/features/gym/workout-activity-form";
import { clearFinishRequest, peekFinishRequest } from "@/features/gym/workout-request";
import type { Completion } from "@/features/activity/schemas";

const statusIcons: Record<ExerciseStatus, typeof Circle> = {
  pending: Circle,
  incomplete: CircleDot,
  complete: CircleCheck,
};

const statusTones: Record<ExerciseStatus, string> = {
  pending: "text-muted",
  incomplete: "text-warning",
  complete: "text-success",
};

type Sheet = "list" | "history" | "replace" | null;

/**
 * Workout in progress (It-19, HU-103..HU-105, HU-107/HU-108). The draft lives
 * on the device and is saved on every change (no request during the session,
 * DG-2). Finishing is one sheet in two steps: confirm day and duration, then
 * log it in Deporte or not.
 */
export default function GymWorkoutPage() {
  const { db, requestSync } = useLocalData();
  const router = useRouter();
  const stored = useActiveWorkout();
  const exercises = useGymExercises();
  const workouts = useGymWorkouts();
  const routines = useGymRoutines();

  // The page state is the source of truth while open; every change is also
  // written to the device at once.
  const [local, setLocal] = useState<ActiveWorkout | null>(null);
  const draft = local ?? stored ?? null;

  const [sheet, setSheet] = useState<Sheet>(null);
  const closeSheet = useCallback(() => setSheet(null), []);
  const [alsoInRoutine, setAlsoInRoutine] = useState(false);
  const [finishing, setFinishing] = useState(() => peekFinishRequest());
  const closeFinish = useCallback(() => setFinishing(false), []);
  const [saved, setSaved] = useState<{ workout: GymWorkout; completion: Completion } | null>(null);
  const [registering, setRegistering] = useState(false);
  const savedRef = useRef(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    clearFinishRequest();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // A finished workout is uploaded when leaving, whatever the second step did.
  useEffect(
    () => () => {
      if (savedRef.current) {
        void requestSync();
      }
    },
    [requestSync],
  );

  function update(next: ActiveWorkout) {
    setLocal(next);
    void saveActiveWorkout(db, next);
  }

  const leave = useCallback(() => {
    void requestSync();
    router.push("/gym");
  }, [requestSync, router]);

  if (
    stored === undefined ||
    exercises === undefined ||
    workouts === undefined ||
    routines === undefined
  ) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando entrenamiento…</p>
      </div>
    );
  }

  // Step 2 (the draft is already a finished workout).
  if (saved) {
    return (
      <div className="flex flex-1 flex-col">
        <EmptyState
          icon={Dumbbell}
          title="Entrenamiento guardado"
          description="Ya está en tu historial del gimnasio."
        >
          <Link
            href="/gym"
            className="min-h-11 rounded-lg border border-border px-4 py-3 text-sm font-medium"
          >
            Ir a Gimnasio
          </Link>
        </EmptyState>
        <BottomSheet title="¿Registrar en tu actividad física?" onClose={leave}>
          {registering ? (
            <WorkoutActivityForm
              workout={saved.workout}
              completion={saved.completion}
              onSaved={() => router.push("/gym")}
              onCancel={() => setRegistering(false)}
            />
          ) : (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-muted">
                Se añade a Deporte con su duración y sus kcal, que se suman al objetivo del día en
                el Diario.
              </p>
              <button
                type="button"
                onClick={() => setRegistering(true)}
                className="min-h-11 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
              >
                Sí, registrar
              </button>
              <button
                type="button"
                onClick={leave}
                className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium"
              >
                Ahora no
              </button>
              <p className="text-xs text-muted">
                Podrás registrarlo más tarde desde el entrenamiento, en «Gimnasio».
              </p>
            </div>
          )}
        </BottomSheet>
      </div>
    );
  }

  if (!draft) {
    return (
      <EmptyState
        icon={Dumbbell}
        title="No hay ningún entrenamiento en curso"
        description="Elige una rutina y un día en «Gimnasio» para empezar."
      >
        <Link
          href="/gym"
          className="min-h-11 rounded-lg bg-primary px-6 py-3 text-sm font-medium text-white active:bg-primary-strong"
        >
          Ir a Gimnasio
        </Link>
      </EmptyState>
    );
  }

  const workout = draft;
  const finished = workouts;
  const exercisesById = new Map<string, GymExercise>(exercises.map((item) => [item.id, item]));
  const routine = routines.find((item) => item.id === workout.routineId);
  const total = workout.exercises.length;
  const index = Math.min(workout.currentIndex, Math.max(0, total - 1));
  const current = workout.exercises[index];
  const isLast = index >= total - 1;
  const last = current ? lastTime(workouts, current.exerciseId) : null;
  const replaced = current?.replacedExerciseId
    ? exercisesById.get(current.replacedExerciseId)?.name
    : null;
  const routineHasItem = Boolean(
    current?.routineExerciseId &&
    routine?.days.some((day) =>
      day.exercises.some((item) => item.id === current.routineExerciseId),
    ),
  );

  function handleNext() {
    if (!current) {
      return;
    }
    if (
      draftExerciseStatus(current) !== "complete" &&
      !window.confirm("Este ejercicio está incompleto. ¿Pasar al siguiente?")
    ) {
      return;
    }
    update(goToExercise(workout, index + 1));
  }

  async function handleReplace(picked: GymExercise) {
    if (!current) {
      return;
    }
    if (
      doneSets(current).length > 0 &&
      !window.confirm(
        `Ya has hecho series de «${current.exerciseName}». ¿Cambiarlo por «${picked.name}»? Esas series se quitarán.`,
      )
    ) {
      return;
    }
    const weight = lastWeight(finished, picked.id);
    update(replaceExercise(workout, index, picked, weight));
    if (alsoInRoutine && routineHasItem && routine && current.routineExerciseId) {
      const itemId = current.routineExerciseId;
      // Saved on the device now; uploaded with the workout when it finishes.
      await changeRoutineDays(db, routine.id, (days) =>
        replaceInRoutine(days, itemId, picked.id, weight),
      );
    }
    setAlsoInRoutine(false);
    setSheet(null);
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col gap-4 p-4">
        <section className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3">
          <div className="flex min-w-0 flex-1 flex-col">
            <p className="truncate text-sm font-semibold">
              {workout.routineName} · {workout.dayName}
            </p>
            <p className="flex items-center gap-2 text-xs text-muted">
              <span className="flex items-center gap-1" aria-label="Tiempo transcurrido">
                <Timer aria-hidden className="size-3.5 text-accent" />
                {formatElapsed(now - new Date(workout.startedAt).getTime())}
              </span>
              {total > 0 ? (
                <span>
                  · Ejercicio {index + 1} de {total}
                </span>
              ) : null}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFinishing(true)}
            className="min-h-11 shrink-0 rounded-lg border border-border px-3 text-sm font-medium text-accent"
          >
            Finalizar
          </button>
        </section>

        {!current ? (
          <EmptyState
            icon={Dumbbell}
            title="Este día no tiene ejercicios"
            description="Añádelos en «Mis rutinas» o finaliza el entrenamiento."
          />
        ) : (
          <>
            <section className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
              <h2 className="text-xl font-semibold">{current.exerciseName}</h2>
              <p className="text-sm font-medium text-accent">
                Objetivo: {plannedText(current.planned)}
              </p>
              {replaced ? <p className="text-xs text-muted">En lugar de {replaced}</p> : null}
              <div className="flex items-center gap-2 rounded-lg bg-surface-raised p-2">
                <History aria-hidden className="size-4 shrink-0 text-muted" />
                <p className="min-w-0 flex-1 text-sm">
                  <span className="text-muted">Última vez: </span>
                  {last ? formatLastTime(last) : "es la primera vez"}
                </p>
                <button
                  type="button"
                  onClick={() => setSheet("history")}
                  className="min-h-11 shrink-0 px-2 text-sm font-medium text-accent"
                >
                  Ver historial
                </button>
              </div>
            </section>

            <ol className="flex flex-col gap-2" aria-label="Series">
              {current.sets.map((set, setIndex) => (
                <SetRow
                  key={`${current.key}-${setIndex}`}
                  idPrefix={`set-${current.key}-${setIndex}`}
                  number={setIndex + 1}
                  set={set}
                  onChange={(patch) => update(updateSet(workout, index, setIndex, patch))}
                  onToggleDone={() => update(toggleSetDone(workout, index, setIndex, new Date()))}
                />
              ))}
            </ol>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => update(addSet(workout, index))}
                className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-border text-sm font-medium"
              >
                <Plus aria-hidden className="size-4" />
                Añadir serie
              </button>
              <button
                type="button"
                onClick={() => update(removeLastSet(workout, index))}
                disabled={current.sets.length <= 1}
                className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-border text-sm font-medium text-muted disabled:opacity-40"
              >
                <Minus aria-hidden className="size-4" />
                Quitar la última
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSheet("replace")}
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-dashed border-border text-sm font-medium text-accent"
            >
              <ArrowLeftRight aria-hidden className="size-4" />
              Hacer un ejercicio diferente
            </button>
          </>
        )}
      </div>

      {/* Fixed bar above the app's bottom navigation. */}
      <nav
        aria-label="Ejercicios del entrenamiento"
        className="sticky z-10 grid grid-cols-3 gap-2 border-t border-border/50 bg-background/90 px-4 py-2 backdrop-blur-md"
        style={{ bottom: "calc(4rem + 1px + env(safe-area-inset-bottom))" }}
      >
        <button
          type="button"
          onClick={() => update(goToExercise(workout, index - 1))}
          disabled={index === 0 || total === 0}
          className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-border text-sm font-medium disabled:opacity-40"
        >
          <ChevronLeft aria-hidden className="size-4" />
          Anterior
        </button>
        <button
          type="button"
          onClick={() => setSheet("list")}
          disabled={total === 0}
          className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-border text-sm font-medium disabled:opacity-40"
        >
          <ListOrdered aria-hidden className="size-4" />
          Lista
        </button>
        {isLast || total === 0 ? (
          <button
            type="button"
            onClick={() => setFinishing(true)}
            className="min-h-11 rounded-lg bg-primary px-2 text-sm leading-tight font-medium text-white active:bg-primary-strong"
          >
            Finalizar entrenamiento
          </button>
        ) : (
          <button
            type="button"
            onClick={handleNext}
            className="flex min-h-11 items-center justify-center gap-1 rounded-lg bg-primary text-sm font-medium text-white active:bg-primary-strong"
          >
            Siguiente
            <ChevronRight aria-hidden className="size-4" />
          </button>
        )}
      </nav>

      {sheet === "list" ? (
        <BottomSheet title="Ejercicios" onClose={closeSheet}>
          <ol className="divide-y divide-border">
            {workout.exercises.map((exercise, position) => {
              const status = draftExerciseStatus(exercise);
              const Icon = statusIcons[status];
              return (
                <li key={exercise.key}>
                  <button
                    type="button"
                    aria-current={position === index ? "step" : undefined}
                    onClick={() => {
                      update(goToExercise(workout, position));
                      setSheet(null);
                    }}
                    className="flex min-h-14 w-full items-center gap-3 py-2 text-left aria-[current=step]:font-semibold"
                  >
                    <Icon aria-hidden className={`size-5 shrink-0 ${statusTones[status]}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">
                        {position + 1}. {exercise.exerciseName}
                      </span>
                      <span className="text-xs text-muted">
                        {doneSets(exercise).length} de {exercise.planned.sets} series ·{" "}
                        {exerciseStatusLabels[status]}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </BottomSheet>
      ) : null}

      {sheet === "history" && current ? (
        <BottomSheet title={`Historial · ${current.exerciseName}`} onClose={closeSheet}>
          <ExerciseHistory exerciseId={current.exerciseId} workouts={workouts} />
        </BottomSheet>
      ) : null}

      {sheet === "replace" && current ? (
        <BottomSheet title="Hacer un ejercicio diferente" onClose={closeSheet}>
          <ExercisePicker
            exercises={exercises}
            initialMuscles={exercisesById.get(current.exerciseId)?.primaryMuscles ?? []}
            excludeId={current.exerciseId}
            onPick={handleReplace}
          >
            {routineHasItem ? (
              <label className="flex min-h-11 items-center gap-3 rounded-lg border border-border p-3 text-sm">
                <input
                  type="checkbox"
                  checked={alsoInRoutine}
                  onChange={(event) => setAlsoInRoutine(event.target.checked)}
                  className="size-5 accent-primary"
                />
                Cambiar también en la rutina
              </label>
            ) : null}
          </ExercisePicker>
        </BottomSheet>
      ) : null}

      {finishing ? (
        <BottomSheet title="Finalizar entrenamiento" onClose={closeFinish}>
          <FinishStep
            draft={workout}
            routine={routine}
            onCancel={closeFinish}
            onSaved={(finished) => {
              savedRef.current = true;
              setFinishing(false);
              setSaved({ workout: finished, completion: draftCompletion(workout) });
            }}
          />
        </BottomSheet>
      ) : null}
    </div>
  );
}

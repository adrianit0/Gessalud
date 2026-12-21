"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useLocalData } from "@/features/diary/local-data-provider";
import { loadActiveWorkout, type ActiveWorkout } from "@/features/gym/active-workout";
import type { GymExercise, GymRoutine, GymWorkout } from "@/features/gym/api";
import { compareWorkoutsDesc } from "@/features/gym/history";
import { sortRoutines } from "@/features/gym/repository";

/**
 * Reactive reads of the gym (It-19), from the local database like the rest of
 * the offline-first domain (ADR-007). Undefined only while the database opens.
 */

/** Every exercise (global + own, deleted included so old routines keep their name). */
export function useGymExercises(): GymExercise[] | undefined {
  const { db } = useLocalData();
  return useLiveQuery(
    async () =>
      (await db.gymExercises.toArray()).sort((a, b) => a.name.localeCompare(b.name, "es")),
    [db],
  );
}

/** Live routines in their order. */
export function useGymRoutines(): GymRoutine[] | undefined {
  const { db } = useLocalData();
  return useLiveQuery(async () => sortRoutines(await db.gymRoutines.toArray()), [db]);
}

/** Live finished workouts, newest first. */
export function useGymWorkouts(): GymWorkout[] | undefined {
  const { db } = useLocalData();
  return useLiveQuery(
    async () =>
      (await db.gymWorkouts.toArray())
        .filter((workout) => workout.deletedAt === null)
        .sort(compareWorkoutsDesc),
    [db],
  );
}

/** The workout in progress, null if none. */
export function useActiveWorkout(): ActiveWorkout | null | undefined {
  const { db } = useLocalData();
  return useLiveQuery(() => loadActiveWorkout(db), [db]);
}

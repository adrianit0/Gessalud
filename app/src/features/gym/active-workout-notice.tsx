"use client";

import { Dumbbell } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocalData } from "@/features/diary/local-data-provider";
import { discardActiveWorkout, formatStart } from "@/features/gym/active-workout";
import { useActiveWorkout } from "@/features/gym/hooks";
import { requestFinish } from "@/features/gym/workout-request";

/**
 * Notice of a workout left open (HU-104, §7.4): Continuar · Finalizar ·
 * Descartar. Shown in «Gimnasio» and «Más»; nothing when there is none.
 */
export function ActiveWorkoutNotice() {
  const { db } = useLocalData();
  const active = useActiveWorkout();
  const router = useRouter();

  if (!active) {
    return null;
  }

  async function handleDiscard() {
    if (
      !window.confirm(
        "¿Descartar el entrenamiento sin terminar? Se perderán las series registradas.",
      )
    ) {
      return;
    }
    await discardActiveWorkout(db);
  }

  function handleFinish() {
    requestFinish();
    router.push("/gym-workout");
  }

  return (
    <section
      aria-label="Entrenamiento sin terminar"
      className="flex flex-col gap-3 rounded-xl border border-warning/50 bg-warning/10 p-4"
    >
      <div className="flex items-start gap-3">
        <Dumbbell aria-hidden className="mt-0.5 size-5 shrink-0 text-warning" />
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-semibold">
            Tienes un entrenamiento sin terminar ({formatStart(active.startedAt)})
          </p>
          <p className="text-xs text-muted">
            {active.routineName} · {active.dayName}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => router.push("/gym-workout")}
          className="min-h-11 rounded-lg bg-primary px-2 text-sm font-medium text-white active:bg-primary-strong"
        >
          Continuar
        </button>
        <button
          type="button"
          onClick={handleFinish}
          className="min-h-11 rounded-lg border border-border px-2 text-sm font-medium"
        >
          Finalizar
        </button>
        <button
          type="button"
          onClick={handleDiscard}
          className="min-h-11 rounded-lg border border-border px-2 text-sm font-medium text-danger"
        >
          Descartar
        </button>
      </div>
    </section>
  );
}

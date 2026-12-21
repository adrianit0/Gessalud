"use client";

import { Check } from "lucide-react";
import {
  canMarkDone,
  isValidReps,
  isValidWeight,
  stepReps,
  stepWeight,
  type DraftSet,
} from "@/features/gym/active-workout";
import { Stepper } from "@/features/gym/stepper";

interface SetRowProps {
  idPrefix: string;
  number: number;
  set: DraftSet;
  onChange: (patch: Partial<Pick<DraftSet, "weight" | "reps">>) => void;
  /** ✓ «hecha» (live workout); omit when editing a finished workout. */
  onToggleDone?: () => void;
}

/**
 * One set (HU-103): weight (− / + of 2,5 kg) and repetitions (− / + of 1), plus
 * ✓. With the routine's values already filled in, a set is one tap.
 */
export function SetRow({ idPrefix, number, set, onChange, onToggleDone }: SetRowProps) {
  const done = set.doneAt !== null;
  const weightInvalid = !isValidWeight(set.weight);
  const repsInvalid = set.reps.trim() !== "" && !isValidReps(set.reps);

  return (
    <li
      className={`flex flex-col gap-2 rounded-xl border p-3 ${
        done ? "border-success/60 bg-success/10" : "border-border bg-surface"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">
          Serie {number}
          {done ? <span className="ml-2 text-xs font-medium text-success">Hecha</span> : null}
        </p>
        {onToggleDone ? (
          <button
            type="button"
            onClick={onToggleDone}
            disabled={!done && !canMarkDone(set)}
            aria-pressed={done}
            aria-label={
              done ? `Desmarcar la serie ${number}` : `Marcar la serie ${number} como hecha`
            }
            className={`flex min-h-11 min-w-16 items-center justify-center gap-1 rounded-lg px-3 text-sm font-semibold disabled:opacity-40 ${
              done
                ? "bg-success text-background"
                : "border border-border text-foreground active:bg-surface-raised"
            }`}
          >
            <Check aria-hidden className="size-5" strokeWidth={3} />
          </button>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Stepper
          id={`${idPrefix}-weight`}
          label="Peso (kg)"
          value={set.weight}
          inputMode="decimal"
          invalid={weightInvalid}
          onChange={(weight) => onChange({ weight })}
          onStep={(steps) => onChange({ weight: stepWeight(set.weight, steps) })}
        />
        <Stepper
          id={`${idPrefix}-reps`}
          label="Repeticiones"
          value={set.reps}
          inputMode="numeric"
          invalid={repsInvalid}
          onChange={(reps) => onChange({ reps })}
          onStep={(steps) => onChange({ reps: stepReps(set.reps, steps) })}
        />
      </div>
      {weightInvalid || repsInvalid ? (
        <p className="text-xs text-danger">
          {weightInvalid ? "Peso entre 0 y 500 kg (vacío = peso corporal). " : ""}
          {repsInvalid ? "Repeticiones entre 1 y 100." : ""}
        </p>
      ) : null}
    </li>
  );
}

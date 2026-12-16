"use client";

import { ChevronRight } from "lucide-react";
import { useCallback, useState } from "react";
import { BottomSheet } from "@/components/bottom-sheet";
import { goalFormValues } from "@/features/diary/goal-schemas";
import { GoalTargetsForm } from "@/features/diary/goal-targets-form";
import {
  DEFAULT_NUTRITION_GOALS,
  isoWeekdays,
  targetsSummary,
  type GoalTargets,
  type IsoWeekday,
  type NutritionGoalsInput,
} from "@/features/diary/goals";
import { useLocalData } from "@/features/diary/local-data-provider";
import { useNutritionGoals } from "@/features/diary/local-hooks";
import { saveNutritionGoals } from "@/features/diary/repository";
import { weekdayName } from "@/features/diary/week";
import { useRegisterPageRefresh } from "@/features/shared/data-cache";

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function weekdayLabel(weekday: IsoWeekday): string {
  return capitalize(weekdayName(Number(weekday) - 1));
}

/** Only what the user can set (drops the sync fields of a stored record). */
function toInput(goals: NutritionGoalsInput): NutritionGoalsInput {
  const { kcal, macroMode, carbs, fat, protein, weekdays, exercisePercent } = goals;
  return { kcal, macroMode, carbs, fat, protein, weekdays, exercisePercent };
}

/**
 * Nutrition goals (It-12): general daily goal (kcal + macros in % or grams),
 * an optional goal per weekday and the share of exercise kcal added to the
 * goal. Saved locally first and synced (ADR-007), so it works offline.
 */
export default function GoalsPage() {
  const { db, requestSync, refresh } = useLocalData();
  const stored = useNutritionGoals();
  const [weekday, setWeekday] = useState<IsoWeekday | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useRegisterPageRefresh(refresh);
  const closeSheet = useCallback(() => setWeekday(null), []);

  if (stored === undefined) {
    return (
      <p role="status" className="p-4 text-center text-sm text-muted">
        Cargando objetivos…
      </p>
    );
  }

  const goals = stored ? toInput(stored) : DEFAULT_NUTRITION_GOALS;

  async function save(next: NutritionGoalsInput, message: string) {
    await saveNutritionGoals(db, next);
    setNotice(message);
    void requestSync();
  }

  async function saveWeekday(day: IsoWeekday, targets: GoalTargets | null) {
    const weekdays = { ...goals.weekdays };
    if (targets) {
      weekdays[day] = targets;
    } else {
      delete weekdays[day];
    }
    setWeekday(null);
    await save(
      { ...goals, weekdays },
      targets
        ? `Objetivo del ${weekdayName(Number(day) - 1)} guardado.`
        : `El ${weekdayName(Number(day) - 1)} usa el objetivo general.`,
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4 pb-8">
      {stored === null ? (
        <p className="rounded-lg bg-surface-raised p-3 text-sm text-muted">
          Ahora usas el objetivo por defecto: 2000 kcal con 50 % de carbohidratos, 30 % de grasas y
          20 % de proteínas. Cámbialo a tu medida.
        </p>
      ) : null}

      {notice ? (
        <p role="status" className="rounded-lg bg-success/10 p-3 text-sm text-success">
          {notice}
        </p>
      ) : null}

      <section
        aria-labelledby="goals-general"
        className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4"
      >
        <h2 id="goals-general" className="text-base font-semibold">
          Objetivo diario
        </h2>
        <GoalTargetsForm
          key={stored === null ? "default" : "stored"}
          idPrefix="goal"
          initial={goalFormValues(goals, goals.exercisePercent)}
          submitLabel="Guardar objetivo"
          onSubmit={({ targets, exercisePercent }) =>
            save(
              {
                ...goals,
                ...targets,
                exercisePercent: exercisePercent ?? goals.exercisePercent,
              },
              "Objetivo guardado.",
            )
          }
        />
      </section>

      <section
        aria-labelledby="goals-weekdays"
        className="flex flex-col rounded-xl border border-border bg-surface"
      >
        <div className="px-4 pt-3 pb-2">
          <h2 id="goals-weekdays" className="text-base font-semibold">
            Por día de la semana
          </h2>
          <p className="text-xs text-muted">
            Opcional: un objetivo distinto para algunos días. El resto usa el objetivo diario.
          </p>
        </div>
        <ul className="border-t border-border">
          {isoWeekdays.map((day) => {
            const own = goals.weekdays[day];
            return (
              <li key={day} className="border-b border-border last:border-b-0">
                <button
                  type="button"
                  onClick={() => {
                    setNotice(null);
                    setWeekday(day);
                  }}
                  className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-surface-raised"
                >
                  <span className="flex flex-1 flex-col">
                    <span className="text-sm font-medium">{weekdayLabel(day)}</span>
                    <span className={`text-xs ${own ? "text-accent" : "text-muted"}`}>
                      {own ? targetsSummary(own) : "Objetivo diario"}
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="size-4 text-muted" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {weekday ? (
        <BottomSheet
          title={`Objetivo del ${weekdayName(Number(weekday) - 1)}`}
          onClose={closeSheet}
        >
          <div className="flex flex-col gap-3">
            <GoalTargetsForm
              idPrefix={`goal-${weekday}`}
              initial={goalFormValues(goals.weekdays[weekday] ?? goals)}
              submitLabel={`Guardar para el ${weekdayName(Number(weekday) - 1)}`}
              onSubmit={({ targets }) => saveWeekday(weekday, targets)}
            />
            {goals.weekdays[weekday] ? (
              <button
                type="button"
                onClick={() => void saveWeekday(weekday, null)}
                className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium"
              >
                Usar el objetivo diario
              </button>
            ) : null}
          </div>
        </BottomSheet>
      ) : null}
    </div>
  );
}

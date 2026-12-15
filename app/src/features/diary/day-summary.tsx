import type { DailyGoals } from "@/features/diary/goals";
import {
  formatGramsValue,
  formatKcalValue,
  macroProgress,
  type Totals,
} from "@/features/diary/nutrition";

interface DaySummaryProps {
  totals: Totals;
  goals: DailyGoals;
  /** True while the goals are the provisional defaults (until It-12). */
  isDefaultGoal: boolean;
}

const macros = [
  { key: "fat", label: "Grasa" },
  { key: "carbs", label: "Carbohidratos" },
  { key: "protein", label: "Proteína" },
] as const;

/** Objetivo − comido = restante, plus fat/carbs/protein bars with text values. */
export function DaySummary({ totals, goals, isDefaultGoal }: DaySummaryProps) {
  const remaining = goals.kcal - totals.kcal;
  const isOver = remaining < 0;

  return (
    <section
      aria-label="Resumen del día"
      className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4"
    >
      <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 text-center">
        <div className="flex flex-col">
          <span className="text-lg font-semibold">{formatKcalValue(goals.kcal)}</span>
          <span className="text-xs text-muted">Objetivo</span>
        </div>
        <span aria-hidden className="text-muted">
          −
        </span>
        <div className="flex flex-col">
          <span className="text-lg font-semibold">{formatKcalValue(totals.kcal)}</span>
          <span className="text-xs text-muted">Comido</span>
        </div>
        <span aria-hidden className="text-muted">
          =
        </span>
        <div className="flex flex-col">
          <span className={`text-lg font-semibold ${isOver ? "text-warning" : "text-accent"}`}>
            {formatKcalValue(Math.abs(remaining))}
          </span>
          <span className="text-xs text-muted">{isOver ? "Por encima" : "Restante"}</span>
        </div>
      </div>

      <ul className="flex flex-col gap-3">
        {macros.map(({ key, label }) => {
          const value = totals[key];
          const goal = goals[key];
          const { ratio, isOver: macroOver } = macroProgress(value, goal);
          return (
            <li key={key} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium">{label}</span>
                <span className={macroOver ? "text-warning" : "text-muted"}>
                  {formatGramsValue(value)} / {formatGramsValue(goal)} g
                  {macroOver ? " · por encima" : ""}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={Math.round(goal)}
                aria-valuenow={Math.round(value)}
                className="h-2 overflow-hidden rounded-full bg-surface-raised"
              >
                <div
                  className={`h-full rounded-full ${macroOver ? "bg-warning" : "bg-accent"}`}
                  style={{ width: `${ratio * 100}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>

      {isDefaultGoal ? (
        <p className="text-xs text-muted">
          Objetivo por defecto (2000 kcal). Podrás configurar el tuyo más adelante.
        </p>
      ) : null}
    </section>
  );
}

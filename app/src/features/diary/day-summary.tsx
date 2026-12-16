import Link from "next/link";
import { GoalBar, type GoalBarColor } from "@/components/goal-bar";
import type { DailyGoals } from "@/features/diary/goals";
import {
  barSegments,
  formatGramsValue,
  formatKcalValue,
  type Totals,
} from "@/features/diary/nutrition";

interface DaySummaryProps {
  totals: Totals;
  goals: DailyGoals;
  /** True while the user has not saved their own goals (It-12). */
  isDefaultGoal: boolean;
  /** kcal of physical activity already added to `goals` (It-9). */
  burnedKcal?: number;
  /** Share of the burned kcal that was added (It-12); 100 by default. */
  exercisePercent?: number;
}

const macros: { key: "carbs" | "fat" | "protein"; label: string; color: GoalBarColor }[] = [
  { key: "carbs", label: "Carbohidratos", color: "carbs" },
  { key: "fat", label: "Grasas", color: "fat" },
  { key: "protein", label: "Proteínas", color: "protein" },
];

/**
 * Day summary: a calories card (eaten / goal, remaining or over, blue bar) and
 * one row with carbohydrates, fat and protein, each with its own color. The
 * part over the goal is striped and also stated in text.
 */
export function DaySummary({
  totals,
  goals,
  isDefaultGoal,
  burnedKcal = 0,
  exercisePercent = 100,
}: DaySummaryProps) {
  const kcal = barSegments(totals.kcal, goals.kcal);
  const remaining = goals.kcal - totals.kcal;

  return (
    <div className="flex flex-col gap-3">
      <section
        aria-labelledby="summary-kcal"
        className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
      >
        <div className="-my-2 flex items-center justify-between">
          <h2 id="summary-kcal" className="text-sm font-medium text-muted">
            Calorías
          </h2>
          <Link
            href="/goals"
            className="flex min-h-11 items-center text-sm font-medium text-accent"
          >
            Objetivos
          </Link>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p>
            <span className="text-3xl font-bold">{formatKcalValue(totals.kcal)}</span>{" "}
            <span className="text-sm text-muted">/ {formatKcalValue(goals.kcal)} kcal</span>
          </p>
          {kcal.excess > 0 ? (
            <p className="text-sm">
              <span className="font-semibold text-warning">{formatKcalValue(kcal.excess)}</span>{" "}
              <span className="text-muted">por encima</span>
            </p>
          ) : (
            <p className="text-sm">
              <span className="font-semibold">{formatKcalValue(remaining)}</span>{" "}
              <span className="text-muted">restantes</span>
            </p>
          )}
        </div>
        <GoalBar value={totals.kcal} goal={goals.kcal} color="kcal" size="lg" />
        {burnedKcal > 0 ? (
          <p className="text-xs text-muted">
            Incluye{" "}
            <span className="font-semibold text-protein">+{formatKcalValue(burnedKcal)}</span> kcal
            de actividad física
            {exercisePercent < 100 ? ` (${exercisePercent} % de lo gastado)` : ""}; los macros
            crecen en proporción.
          </p>
        ) : null}
        {isDefaultGoal ? (
          <p className="text-xs text-muted">
            Objetivo por defecto. Ponlo a tu medida en Objetivos.
          </p>
        ) : null}
      </section>

      <section
        aria-label="Macronutrientes"
        className="grid grid-cols-3 gap-2 rounded-2xl border border-border bg-surface p-3"
      >
        {macros.map(({ key, label, color }) => {
          const value = totals[key];
          const goal = goals[key];
          const { excess } = barSegments(value, goal);
          return (
            <div key={key} className="flex min-w-0 flex-col gap-1.5">
              <h3 className="text-[0.8125rem] font-medium">{label}</h3>
              <p className="text-[0.8125rem] whitespace-nowrap">
                <span className="font-bold">{formatGramsValue(value)} g</span>{" "}
                <span className="text-muted">/ {Math.round(goal)}</span>
              </p>
              <GoalBar value={value} goal={goal} color={color} />
              {excess > 0 ? (
                <p className="text-xs text-muted">+{formatGramsValue(excess)} g de más</p>
              ) : null}
            </div>
          );
        })}
      </section>
    </div>
  );
}

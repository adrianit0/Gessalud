"use client";

import { useState } from "react";
import { goalFormValues } from "@/features/diary/goal-schemas";
import { GoalTargetsForm } from "@/features/diary/goal-targets-form";
import {
  DEFAULT_NUTRITION_GOALS,
  goalKcal,
  withPlan,
  type NutritionGoalsInput,
} from "@/features/diary/goals";
import { useLocalData } from "@/features/diary/local-data-provider";
import { useNutritionGoals } from "@/features/diary/local-hooks";
import { saveNutritionGoals } from "@/features/diary/repository";
import { ACTIVITY_OPTIONS, type WeightPlan } from "@/features/diary/weight-plan";
import { WeightPlanForm } from "@/features/diary/weight-plan-form";
import {
  EMPTY_PLAN_FORM,
  planFormValues,
  type PlanFormValues,
} from "@/features/diary/weight-plan-schemas";
import { useCachedData, useRegisterPageRefresh } from "@/features/shared/data-cache";
import { profileSettingsResource, weightLogsResource } from "@/features/shared/resources";

/** Only what the user can set (drops the sync fields of a stored record). */
function toInput(goals: NutritionGoalsInput): NutritionGoalsInput {
  const { kcal, macroMode, carbs, fat, protein, exercisePercent, plan } = goals;
  return { kcal, macroMode, carbs, fat, protein, exercisePercent, plan };
}

const kcalText = (value: number) => Math.round(value).toLocaleString("es-ES");
const kgText = (value: number) => value.toLocaleString("es-ES", { maximumFractionDigits: 1 });

function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/**
 * Goals (It-12, redesigned in It-13): the kcal goal comes from a plan
 * (questionnaire + safety limits); the user splits it in macros and sets the
 * share of exercise kcal. Saved locally first and synced (ADR-007).
 */
export default function GoalsPage() {
  const { db, requestSync, refresh } = useLocalData();
  const stored = useNutritionGoals();
  const [isEditingPlan, setIsEditingPlan] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // Optional prefill, only if another page already loaded them (no extra calls).
  const profile = useCachedData(profileSettingsResource);
  const weightLogs = useCachedData(weightLogsResource);

  useRegisterPageRefresh(refresh);

  if (stored === undefined) {
    return (
      <p role="status" className="p-4 text-center text-sm text-muted">
        Cargando objetivos…
      </p>
    );
  }

  const goals = stored ? toInput(stored) : DEFAULT_NUTRITION_GOALS;
  const plan = goals.plan;
  const kcal = goalKcal(goals);

  async function save(next: NutritionGoalsInput, message: string) {
    await saveNutritionGoals(db, next);
    setNotice(message);
    void requestSync();
  }

  async function savePlan(next: WeightPlan) {
    await save(
      withPlan(goals, next),
      `Objetivo guardado: ${kcalText(next.targetKcal)} kcal al día.`,
    );
    setIsEditingPlan(false);
  }

  function initialPlanForm(): PlanFormValues {
    if (plan) {
      return planFormValues(plan);
    }
    const lastWeight = weightLogs?.[0]?.weightKg;
    return {
      ...EMPTY_PLAN_FORM,
      heightCm: profile?.heightCm ? String(profile.heightCm).replace(".", ",") : "",
      startWeightKg: lastWeight ? String(lastWeight).replace(".", ",") : "",
    };
  }

  const showForm = !plan || isEditingPlan;

  return (
    <div className="flex flex-col gap-4 p-4 pb-8">
      <p className="rounded-lg bg-surface-raised p-3 text-xs text-muted">
        Esta información es orientativa: es una estimación con límites de seguridad prudentes, no
        una pauta médica. Consulta con un profesional sanitario antes de empezar una dieta.
      </p>

      {notice ? (
        <p role="status" className="rounded-lg bg-success/10 p-3 text-sm text-success">
          {notice}
        </p>
      ) : null}

      <section
        aria-labelledby="goals-plan"
        className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4"
      >
        <h2 id="goals-plan" className="text-base font-semibold">
          {showForm ? "Calcula tu objetivo" : "Tu objetivo"}
        </h2>
        {!plan && !isEditingPlan ? (
          <p className="text-sm text-muted">
            Ahora usas el objetivo por defecto de 2.000 kcal. Responde estas preguntas y
            calcularemos tus kcal diarias para llegar a tu peso objetivo de forma gradual.
          </p>
        ) : null}

        {showForm ? (
          <WeightPlanForm
            initial={initialPlanForm()}
            onSubmit={savePlan}
            onCancel={plan ? () => setIsEditingPlan(false) : undefined}
          />
        ) : (
          <PlanSummary
            plan={plan}
            onRecalculate={() => {
              setNotice(null);
              setIsEditingPlan(true);
            }}
          />
        )}
      </section>

      <section
        aria-labelledby="goals-macros"
        className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4"
      >
        <h2 id="goals-macros" className="text-base font-semibold">
          Macros y ejercicio
        </h2>
        <GoalTargetsForm
          key={`${kcal}-${stored?.updatedAt ?? "default"}`}
          idPrefix="goal"
          kcal={kcal}
          initial={goalFormValues(goals, goals.exercisePercent)}
          submitLabel="Guardar macros"
          onSubmit={({ macros, exercisePercent }) =>
            save({ ...goals, ...macros, kcal, exercisePercent }, "Macros guardados.")
          }
        />
      </section>
    </div>
  );
}

function PlanSummary({ plan, onRecalculate }: { plan: WeightPlan; onRecalculate: () => void }) {
  const activity = ACTIVITY_OPTIONS.find((option) => option.value === plan.activity);
  const maintenance = plan.zone === "maintenance";
  const rows: [string, string][] = [
    [
      "Peso",
      maintenance
        ? `${kgText(plan.startWeightKg)} kg (mantener)`
        : `${kgText(plan.startWeightKg)} → ${kgText(plan.targetWeightKg)} kg`,
    ],
    ...(maintenance ? [] : [["Plazo", `${plan.weeks} semanas`] as [string, string]]),
    ["Actividad diaria", activity?.label ?? ""],
    ["Metabolismo basal", `${kcalText(plan.bmr)} kcal`],
    ["Gasto diario (sin deporte)", `${kcalText(plan.tdee)} kcal`],
    ...(maintenance
      ? []
      : ([
          ["Déficit diario", `${kcalText(plan.dailyDeficit)} kcal`],
          [
            "Pérdida semanal estimada",
            `${plan.weeklyLossKg.toLocaleString("es-ES")} kg (${plan.weeklyLossPercent.toLocaleString("es-ES")} %)`,
          ],
        ] as [string, string][])),
  ];

  return (
    <div className="flex flex-col gap-3">
      <p className="flex flex-col">
        <span className="text-2xl font-semibold tabular-nums">
          {kcalText(plan.targetKcal)} kcal/día
        </span>
        <span className="text-xs text-muted">
          Calculado el {formatDate(plan.createdOn)}. El deporte que apuntes se suma aparte.
        </span>
      </p>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {plan.zone === "caution" ? (
        <p className="rounded-lg bg-warning/10 p-3 text-sm">
          Ritmo dentro de los límites, pero más rápido que el recomendado (0,5 % de tu peso por
          semana).
        </p>
      ) : null}
      <p className="text-xs text-muted">
        Tu gasto cambia a medida que cambia tu peso: recalcula el objetivo cuando tu peso haya
        variado unos kilos.
      </p>
      <button
        type="button"
        onClick={onRecalculate}
        className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium"
      >
        Recalcular objetivo
      </button>
    </div>
  );
}

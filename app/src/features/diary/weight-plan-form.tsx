"use client";

import { AlertTriangle, CheckCircle2, OctagonX } from "lucide-react";
import { useState } from "react";
import { FormField } from "@/components/form-field";
import { fieldErrors } from "@/features/auth/schemas";
import {
  ACTIVITY_OPTIONS,
  assessPlan,
  buildPlan,
  type PlanAssessment,
  type PlanLimit,
  type WeightPlan,
} from "@/features/diary/weight-plan";
import { planFormSchema, type PlanFormValues } from "@/features/diary/weight-plan-schemas";
import { addDays, todayIsoDate } from "@/lib/dates";

interface WeightPlanFormProps {
  initial: PlanFormValues;
  onSubmit: (plan: WeightPlan) => Promise<void>;
  onCancel?: () => void;
}

const sexOptions = [
  { value: "male", label: "Hombre" },
  { value: "female", label: "Mujer" },
] as const;

const kcal = (value: number) => Math.round(value).toLocaleString("es-ES");
const decimal = (value: number, digits = 2) =>
  value.toLocaleString("es-ES", { maximumFractionDigits: digits });

const limitTexts: Record<PlanLimit, string> = {
  speed: "perderías más del 1 % de tu peso por semana",
  deficit: "el déficit diario superaría el máximo (750 kcal o el 20 % de tu gasto)",
  minKcal: "la ingesta bajaría del mínimo configurado",
};

/** Month and year only: the plan never promises an exact arrival date. */
function approximateMonth(weeks: number): string {
  const [year, month] = addDays(todayIsoDate(), weeks * 7)
    .split("-")
    .map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("es-ES", {
    month: "long",
    year: "numeric",
  });
}

/** Live assessment of the typed answers (the screening is only needed to save). */
function liveAssessment(values: PlanFormValues): PlanAssessment | null {
  const parsed = planFormSchema.safeParse({ ...values, screening: true });
  return parsed.success ? assessPlan(parsed.data) : null;
}

/**
 * Plan questionnaire (It-13): the 7 answers, a screening box and the result,
 * calculated as the user types. A time frame that breaks a safety limit
 * cannot be saved and no confirmation skips it: the shortest allowed one is
 * proposed instead (one tap to use it).
 */
export function WeightPlanForm({ initial, onSubmit, onCancel }: WeightPlanFormProps) {
  const [values, setValues] = useState<PlanFormValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const assessment = liveAssessment(values);

  function set<K extends keyof PlanFormValues>(key: K, value: PlanFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!(key in current)) {
        return current;
      }
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }
    const parsed = planFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    const plan = buildPlan(parsed.data, todayIsoDate());
    if (!plan) {
      // The result card already says why; nothing is saved.
      setErrors({});
      setSubmitError("Este objetivo no cumple los límites de seguridad: revisa el resultado.");
      return;
    }
    setErrors({});
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      await onSubmit(plan);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "No se pudo guardar");
    } finally {
      setIsSubmitting(false);
    }
  }

  const useWeeks = (weeks: number) => {
    set("weeks", String(weeks));
    setSubmitError(null);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <FormField
          id="plan-age"
          label="Edad (años)"
          value={values.age}
          onChange={(value) => set("age", value)}
          inputMode="numeric"
          error={errors.age}
        />
        <FormField
          id="plan-height"
          label="Altura (cm)"
          value={values.heightCm}
          onChange={(value) => set("heightCm", value)}
          inputMode="decimal"
          error={errors.heightCm}
        />
      </div>

      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-medium">Sexo biológico</legend>
        <div
          role="radiogroup"
          aria-label="Sexo biológico"
          aria-describedby={errors.sex ? "plan-sex-error" : undefined}
          className="grid grid-cols-2 gap-1 rounded-lg bg-surface-raised p-1"
        >
          {sexOptions.map((option) => {
            const checked = values.sex === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => set("sex", option.value)}
                className={`min-h-11 rounded-md text-sm font-medium ${
                  checked ? "bg-primary text-white" : "text-muted"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        {errors.sex ? (
          <p id="plan-sex-error" className="text-sm text-danger">
            {errors.sex}
          </p>
        ) : null}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <FormField
          id="plan-start-weight"
          label="Peso actual (kg)"
          value={values.startWeightKg}
          onChange={(value) => set("startWeightKg", value)}
          inputMode="decimal"
          error={errors.startWeightKg}
        />
        <FormField
          id="plan-target-weight"
          label="Peso objetivo (kg)"
          value={values.targetWeightKg}
          onChange={(value) => set("targetWeightKg", value)}
          inputMode="decimal"
          error={errors.targetWeightKg}
        />
      </div>

      <div className="flex flex-col gap-1">
        <FormField
          id="plan-weeks"
          label="Plazo deseado (semanas)"
          value={values.weeks}
          onChange={(value) => set("weeks", value)}
          inputMode="numeric"
          error={errors.weeks}
        />
        <p className="text-xs text-muted">
          El plazo nunca está por encima de tu salud: si no es seguro, te proponemos uno más largo.
        </p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Actividad en tu día a día</legend>
        <p className="-mt-1 text-xs text-muted">
          Solo el trabajo y el día a día. No cuentes el deporte: lo apuntas en Actividad y se suma
          aparte al objetivo de ese día.
        </p>
        <div
          role="radiogroup"
          aria-label="Actividad en tu día a día"
          className="flex flex-col gap-1"
        >
          {ACTIVITY_OPTIONS.map((option) => {
            const checked = values.activity === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => set("activity", option.value)}
                className={`flex min-h-11 flex-col rounded-lg border px-3 py-2 text-left ${
                  checked ? "border-accent bg-accent/10" : "border-border bg-surface-raised"
                }`}
              >
                <span className="text-sm font-medium">{option.label}</span>
                <span className="text-xs text-muted">{option.description}</span>
              </button>
            );
          })}
        </div>
        {errors.activity ? <p className="text-sm text-danger">{errors.activity}</p> : null}
      </fieldset>

      <PlanResult assessment={assessment} onUseWeeks={useWeeks} />

      <div className="flex flex-col gap-1">
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={values.screening}
            onChange={(event) => set("screening", event.target.checked)}
            aria-describedby={errors.screening ? "plan-screening-error" : undefined}
            className="mt-0.5 size-5 shrink-0 accent-primary"
          />
          <span>
            Confirmo que no estoy embarazada ni en periodo de lactancia, y que no tengo un trastorno
            de la conducta alimentaria ni una enfermedad que requiera una dieta pautada.
          </span>
        </label>
        {errors.screening ? (
          <p id="plan-screening-error" role="alert" className="text-sm text-danger">
            {errors.screening}
          </p>
        ) : null}
      </div>

      {submitError ? (
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {submitError}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isSubmitting || assessment?.status !== "ok"}
        className="min-h-11 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-60"
      >
        {isSubmitting ? "Guardando…" : "Guardar objetivo"}
      </button>
      {onCancel ? (
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium"
        >
          Cancelar
        </button>
      ) : null}
    </form>
  );
}

interface PlanResultProps {
  assessment: PlanAssessment | null;
  onUseWeeks: (weeks: number) => void;
}

function NumbersList({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted">{label}</dt>
          <dd className="text-right font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function WeeksButton({ weeks, label, onUse }: { weeks: number; label: string; onUse: () => void }) {
  return (
    <button
      type="button"
      onClick={onUse}
      className="min-h-11 rounded-lg border border-accent px-4 text-sm font-medium text-accent"
    >
      {label}: {weeks} semanas (≈ {approximateMonth(weeks)})
    </button>
  );
}

/** Result of the typed answers: the goal, a warning or why it is not allowed. */
function PlanResult({ assessment, onUseWeeks }: PlanResultProps) {
  if (!assessment) {
    return (
      <p className="rounded-lg bg-surface-raised p-3 text-sm text-muted" role="status">
        Completa los datos para ver tu objetivo calculado.
      </p>
    );
  }

  if (assessment.status === "gain") {
    return (
      <Blocked title="Objetivo no disponible">
        Por ahora el cálculo es para perder peso o mantenerlo. Para mantenerlo, pon el mismo peso
        como objetivo.
      </Blocked>
    );
  }
  if (assessment.status === "targetBmi") {
    return (
      <Blocked title="Peso objetivo no permitido">
        Con tu altura, ese peso queda por debajo de un IMC de 18,5 (rango OMS: bajo peso). El peso
        objetivo mínimo es {decimal(assessment.minTargetWeightKg, 1)} kg.
      </Blocked>
    );
  }
  if (assessment.status === "noRoom") {
    return (
      <Blocked title="No es posible calcular un objetivo seguro">
        Tu gasto estimado ({kcal(assessment.tdee)} kcal/día) no deja margen sin bajar del mínimo
        configurado de {kcal(assessment.minKcal)} kcal. Consulta con un profesional sanitario.
      </Blocked>
    );
  }

  const { numbers } = assessment;
  const energy: [string, string][] = [
    ["Metabolismo basal", `${kcal(numbers.bmr)} kcal`],
    ["Gasto diario (sin deporte)", `${kcal(numbers.tdee)} kcal`],
  ];

  if (assessment.status === "blocked") {
    const minKcalOnly = assessment.limits.length === 1 && assessment.limits[0] === "minKcal";
    return (
      <Blocked title="Plazo no permitido">
        <span className="flex flex-col gap-2">
          {minKcalOnly ? (
            <span>
              No es posible alcanzar el peso objetivo en ese plazo sin una ingesta excesivamente
              restrictiva: necesitarías {kcal(numbers.targetKcal)} kcal diarias, por debajo del
              mínimo configurado de {kcal(numbers.minKcal)} kcal.
            </span>
          ) : (
            <span>
              Con ese plazo necesitarías {kcal(numbers.targetKcal)} kcal diarias (
              {kcal(numbers.dailyDeficit)} kcal de déficit, {decimal(numbers.weeklyLossKg)} kg por
              semana) y {assessment.limits.map((limit) => limitTexts[limit]).join("; ")}.
            </span>
          )}
          <span>Amplía el plazo para conseguir tu objetivo de forma más gradual.</span>
          <WeeksButton
            weeks={assessment.minWeeks}
            label="Plazo mínimo permitido"
            onUse={() => onUseWeeks(assessment.minWeeks)}
          />
          {assessment.recommendedWeeks > assessment.minWeeks ? (
            <WeeksButton
              weeks={assessment.recommendedWeeks}
              label="Plazo recomendado"
              onUse={() => onUseWeeks(assessment.recommendedWeeks)}
            />
          ) : null}
          <span className="text-xs">
            Son estimaciones: la fecha real dependerá de tu metabolismo y tu actividad.
          </span>
        </span>
      </Blocked>
    );
  }

  const rows: [string, string][] =
    assessment.zone === "maintenance"
      ? energy
      : [
          ...energy,
          ["Déficit diario", `${kcal(numbers.dailyDeficit)} kcal`],
          [
            "Pérdida semanal estimada",
            `${decimal(numbers.weeklyLossKg)} kg (${decimal(numbers.weeklyLossPercent)} %)`,
          ],
        ];

  const caution = assessment.zone === "caution";
  return (
    <section
      aria-live="polite"
      className={`flex flex-col gap-3 rounded-xl border p-4 ${
        caution ? "border-warning/40 bg-warning/10" : "border-success/40 bg-success/10"
      }`}
    >
      <p className="flex flex-col">
        <span className="text-xs text-muted">
          {assessment.zone === "maintenance" ? "Objetivo para mantener tu peso" : "Tu objetivo"}
        </span>
        <span className="text-2xl font-semibold tabular-nums">
          {kcal(numbers.targetKcal)} kcal/día
        </span>
      </p>
      <NumbersList rows={rows} />
      {caution && assessment.recommendedWeeks ? (
        <div className="flex flex-col gap-2 text-sm">
          <p className="flex gap-2">
            <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
            <span>
              Este plazo está dentro de los límites, pero no es el ritmo recomendado: perderías
              entre el 0,5 % y el 1 % de tu peso cada semana. Un ritmo más gradual es más fácil de
              mantener.
            </span>
          </p>
          <WeeksButton
            weeks={assessment.recommendedWeeks}
            label="Plazo recomendado"
            onUse={() => onUseWeeks(assessment.recommendedWeeks!)}
          />
        </div>
      ) : (
        <p className="flex gap-2 text-sm">
          <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
          {assessment.zone === "maintenance"
            ? "Comer aproximadamente lo que gastas para mantener tu peso actual."
            : "Ritmo gradual, dentro del rango preferido (hasta el 0,5 % de tu peso por semana)."}
        </p>
      )}
    </section>
  );
}

function Blocked({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section
      aria-live="polite"
      className="flex flex-col gap-2 rounded-xl border border-danger/40 bg-danger/10 p-4"
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-danger">
        <OctagonX aria-hidden className="size-4 shrink-0" />
        {title}
      </p>
      <div className="text-sm">{children}</div>
    </section>
  );
}

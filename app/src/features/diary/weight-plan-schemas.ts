import { z } from "zod";
import { parseDecimal } from "@/features/foods/schemas";
import {
  PLAN_LIMITS,
  type ActivityLevel,
  type BiologicalSex,
  type WeightPlan,
  type WeightPlanInput,
} from "@/features/diary/weight-plan";

/** Values of the plan questionnaire (inputs are strings; comma decimals allowed). */
export interface PlanFormValues {
  age: string;
  sex: BiologicalSex | "";
  heightCm: string;
  startWeightKg: string;
  targetWeightKg: string;
  weeks: string;
  activity: ActivityLevel | "";
  /** "No estoy embarazada, en lactancia ni tengo…": required to create a plan. */
  screening: boolean;
}

export const EMPTY_PLAN_FORM: PlanFormValues = {
  age: "",
  sex: "",
  heightCm: "",
  startWeightKg: "",
  targetWeightKg: "",
  weeks: "",
  activity: "",
  screening: false,
};

const formatLimit = (value: number) => value.toLocaleString("es-ES");

function numberIn(
  text: string,
  range: { min: number; max: number },
  options: { integer?: boolean } = {},
): number | null {
  const value = parseDecimal(text);
  if (value === null || !Number.isFinite(value) || value < range.min || value > range.max) {
    return null;
  }
  if (options.integer && !Number.isInteger(value)) {
    return null;
  }
  return options.integer ? value : Math.round(value * 10) / 10;
}

/**
 * Validates the questionnaire: adults 18–80, height 120–230 cm, weights
 * 35–300 kg (one decimal), 1–260 whole weeks, sex, daily activity and the
 * screening box. The health rules (BMI, limits) are checked by assessPlan.
 */
export const planFormSchema = z
  .object({
    age: z.string(),
    sex: z.string(),
    heightCm: z.string(),
    startWeightKg: z.string(),
    targetWeightKg: z.string(),
    weeks: z.string(),
    activity: z.string(),
    screening: z.boolean(),
  })
  .transform((values, context): WeightPlanInput => {
    const issue = (path: string, message: string) =>
      context.addIssue({ code: "custom", path: [path], message });

    const age = numberIn(values.age, PLAN_LIMITS.age, { integer: true });
    if (age === null) {
      issue(
        "age",
        `El cálculo es solo para adultos de ${PLAN_LIMITS.age.min} a ${PLAN_LIMITS.age.max} años (edad en años enteros)`,
      );
    }
    if (values.sex !== "male" && values.sex !== "female") {
      issue("sex", "Elige el sexo biológico: la fórmula es distinta");
    }
    const heightCm = numberIn(values.heightCm, PLAN_LIMITS.heightCm);
    if (heightCm === null) {
      issue(
        "heightCm",
        `Introduce una altura entre ${PLAN_LIMITS.heightCm.min} y ${PLAN_LIMITS.heightCm.max} cm`,
      );
    }
    const weightMessage = `Introduce un peso entre ${PLAN_LIMITS.weightKg.min} y ${PLAN_LIMITS.weightKg.max} kg`;
    const startWeightKg = numberIn(values.startWeightKg, PLAN_LIMITS.weightKg);
    if (startWeightKg === null) {
      issue("startWeightKg", weightMessage);
    }
    const targetWeightKg = numberIn(values.targetWeightKg, PLAN_LIMITS.weightKg);
    if (targetWeightKg === null) {
      issue("targetWeightKg", weightMessage);
    }
    const weeks = numberIn(values.weeks, PLAN_LIMITS.weeks, { integer: true });
    if (weeks === null) {
      issue(
        "weeks",
        `Introduce un plazo de ${PLAN_LIMITS.weeks.min} a ${formatLimit(PLAN_LIMITS.weeks.max)} semanas enteras`,
      );
    }
    const activities = ["sedentary", "light", "moderate", "high", "veryHigh"];
    if (!activities.includes(values.activity)) {
      issue("activity", "Elige tu nivel de actividad diaria");
    }
    if (!values.screening) {
      issue(
        "screening",
        "Sin esta confirmación no se puede calcular el objetivo: en esos casos la alimentación la debe pautar un profesional sanitario",
      );
    }

    return {
      age: age ?? 0,
      sex: values.sex as BiologicalSex,
      heightCm: heightCm ?? 0,
      startWeightKg: startWeightKg ?? 0,
      targetWeightKg: targetWeightKg ?? 0,
      weeks: weeks ?? 0,
      activity: values.activity as ActivityLevel,
    };
  });

const toText = (value: number) => String(value).replace(".", ",");

/** Questionnaire values of a saved plan (the screening has to be confirmed again). */
export function planFormValues(plan: WeightPlan): PlanFormValues {
  return {
    age: toText(plan.age),
    sex: plan.sex,
    heightCm: toText(plan.heightCm),
    startWeightKg: toText(plan.startWeightKg),
    targetWeightKg: toText(plan.targetWeightKg),
    weeks: toText(plan.weeks),
    activity: plan.activity,
    screening: false,
  };
}

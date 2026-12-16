import { z } from "zod";
import type { GoalTargets, MacroMode } from "@/features/diary/goals";
import { parseDecimal } from "@/features/foods/schemas";

/** Values of the goals form (inputs are strings; comma decimals allowed). */
export interface GoalFormValues {
  kcal: string;
  macroMode: MacroMode;
  carbs: string;
  fat: string;
  protein: string;
  /** Only in the general goal form. */
  exercisePercent?: string;
}

const PERCENT_TOLERANCE = 1;

function inRange(value: number | null, min: number, max: number): value is number {
  return value !== null && Number.isFinite(value) && value >= min && value <= max;
}

/**
 * Validates a goal: kcal 1–20.000; macros 0–2.000 g, or 0–100 % adding up to
 * 100 % (±1, for rounding); share of exercise kcal 0–100 %.
 */
export const goalFormSchema = z
  .object({
    kcal: z.string(),
    macroMode: z.enum(["grams", "percent"]),
    carbs: z.string(),
    fat: z.string(),
    protein: z.string(),
    exercisePercent: z.string().optional(),
  })
  .transform((values, context) => {
    const kcal = parseDecimal(values.kcal);
    if (!inRange(kcal, 1, 20000)) {
      context.addIssue({
        code: "custom",
        path: ["kcal"],
        message: "Introduce unas kcal válidas (1 a 20.000)",
      });
    }

    const max = values.macroMode === "percent" ? 100 : 2000;
    const macroMessage =
      values.macroMode === "percent"
        ? "Introduce un porcentaje válido (0 a 100)"
        : "Introduce un valor válido (0 a 2.000 g)";
    const macros = { carbs: 0, fat: 0, protein: 0 };
    for (const key of ["carbs", "fat", "protein"] as const) {
      // An empty macro counts as 0.
      const value = parseDecimal(values[key]) ?? 0;
      if (!inRange(value, 0, max)) {
        context.addIssue({ code: "custom", path: [key], message: macroMessage });
      } else {
        macros[key] = value;
      }
    }

    const sum = macros.carbs + macros.fat + macros.protein;
    if (values.macroMode === "percent" && Math.abs(sum - 100) > PERCENT_TOLERANCE) {
      context.addIssue({
        code: "custom",
        path: ["macros"],
        message: `Los porcentajes deben sumar 100 % (ahora suman ${sum.toLocaleString("es-ES", { maximumFractionDigits: 1 })} %)`,
      });
    }

    let exercisePercent: number | null = null;
    if (values.exercisePercent !== undefined) {
      const parsed = parseDecimal(values.exercisePercent);
      if (!inRange(parsed, 0, 100) || !Number.isInteger(parsed)) {
        context.addIssue({
          code: "custom",
          path: ["exercisePercent"],
          message: "Introduce un porcentaje entero de 0 a 100",
        });
      } else {
        exercisePercent = parsed;
      }
    }

    const targets: GoalTargets = {
      kcal: Math.round(kcal ?? 0),
      macroMode: values.macroMode,
      ...macros,
    };
    return { targets, exercisePercent };
  });

export type GoalFormOutput = z.output<typeof goalFormSchema>;

const toText = (value: number) => (Number.isFinite(value) ? String(value).replace(".", ",") : "");

/** Form values of a stored goal. */
export function goalFormValues(targets: GoalTargets, exercisePercent?: number): GoalFormValues {
  return {
    kcal: toText(targets.kcal),
    macroMode: targets.macroMode,
    carbs: toText(targets.carbs),
    fat: toText(targets.fat),
    protein: toText(targets.protein),
    ...(exercisePercent === undefined ? {} : { exercisePercent: toText(exercisePercent) }),
  };
}

/** Typed numbers of the form (invalid ones as 0), for live hints and mode switching. */
export function draftTargets(values: GoalFormValues): GoalTargets {
  const read = (text: string) => {
    const value = parseDecimal(text);
    return value !== null && Number.isFinite(value) ? value : 0;
  };
  return {
    kcal: read(values.kcal),
    macroMode: values.macroMode,
    carbs: read(values.carbs),
    fat: read(values.fat),
    protein: read(values.protein),
  };
}

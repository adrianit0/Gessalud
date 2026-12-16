import { z } from "zod";
import {
  GRAMS_KCAL_TOLERANCE,
  kcalOfMacros,
  type GoalTargets,
  type MacroMode,
} from "@/features/diary/goals";
import { parseDecimal } from "@/features/foods/schemas";

/** Values of the macros form (inputs are strings; comma decimals allowed). */
export interface GoalFormValues {
  macroMode: MacroMode;
  carbs: string;
  fat: string;
  protein: string;
  exercisePercent: string;
}

/** What the macros form saves; the kcal goal comes from the plan. */
export interface GoalFormOutput {
  macros: Omit<GoalTargets, "kcal">;
  exercisePercent: number;
}

const PERCENT_TOLERANCE = 1;

const formatNumber = (value: number) => value.toLocaleString("es-ES", { maximumFractionDigits: 1 });

function inRange(value: number | null, min: number, max: number): value is number {
  return value !== null && Number.isFinite(value) && value >= min && value <= max;
}

/**
 * Validates the macro split of a kcal goal: 0–100 % adding up to 100 % (±1,
 * for rounding), or 0–2.000 g adding up to the kcal goal (±5 %, so the macros
 * cannot set a different goal than the plan); share of exercise kcal 0–100 %.
 */
export function goalFormSchema(kcal: number) {
  return z
    .object({
      macroMode: z.enum(["grams", "percent"]),
      carbs: z.string(),
      fat: z.string(),
      protein: z.string(),
      exercisePercent: z.string(),
    })
    .transform((values, context): GoalFormOutput => {
      const max = values.macroMode === "percent" ? 100 : 2000;
      const macroMessage =
        values.macroMode === "percent"
          ? "Introduce un porcentaje válido (0 a 100)"
          : "Introduce un valor válido (0 a 2.000 g)";
      const macros = { carbs: 0, fat: 0, protein: 0 };
      let valid = true;
      for (const key of ["carbs", "fat", "protein"] as const) {
        // An empty macro counts as 0.
        const value = parseDecimal(values[key]) ?? 0;
        if (!inRange(value, 0, max)) {
          context.addIssue({ code: "custom", path: [key], message: macroMessage });
          valid = false;
        } else {
          macros[key] = value;
        }
      }

      if (valid && values.macroMode === "percent") {
        const sum = macros.carbs + macros.fat + macros.protein;
        if (Math.abs(sum - 100) > PERCENT_TOLERANCE) {
          context.addIssue({
            code: "custom",
            path: ["macros"],
            message: `Los porcentajes deben sumar 100 % (ahora suman ${formatNumber(sum)} %)`,
          });
        }
      }
      if (valid && values.macroMode === "grams") {
        const macroKcal = kcalOfMacros(macros);
        if (Math.abs(macroKcal - kcal) > kcal * GRAMS_KCAL_TOLERANCE) {
          context.addIssue({
            code: "custom",
            path: ["macros"],
            message: `Los macros suman ${formatNumber(Math.round(macroKcal))} kcal; deben sumar unas ${formatNumber(kcal)} kcal (±5 %), el objetivo de tu plan`,
          });
        }
      }

      let exercisePercent = 0;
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

      return { macros: { macroMode: values.macroMode, ...macros }, exercisePercent };
    });
}

const toText = (value: number) => (Number.isFinite(value) ? String(value).replace(".", ",") : "");

/** Form values of a stored goal. */
export function goalFormValues(
  targets: Omit<GoalTargets, "kcal">,
  exercisePercent: number,
): GoalFormValues {
  return {
    macroMode: targets.macroMode,
    carbs: toText(targets.carbs),
    fat: toText(targets.fat),
    protein: toText(targets.protein),
    exercisePercent: toText(exercisePercent),
  };
}

/** Typed numbers of the form (invalid ones as 0), for live hints and mode switching. */
export function draftTargets(values: GoalFormValues, kcal: number): GoalTargets {
  const read = (text: string) => {
    const value = parseDecimal(text);
    return value !== null && Number.isFinite(value) ? value : 0;
  };
  return {
    kcal,
    macroMode: values.macroMode,
    carbs: read(values.carbs),
    fat: read(values.fat),
    protein: read(values.protein),
  };
}

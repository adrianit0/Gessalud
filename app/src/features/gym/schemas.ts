import { z } from "zod";
import { equipmentValues, muscleGroups } from "@/features/gym/catalog";
import { MAX_REPS, MAX_SETS, MAX_WEIGHT_KG, parseDecimal } from "@/features/gym/active-workout";
import { todayIsoDate } from "@/lib/dates";

/** Names of routines, days and exercises: 1–60 characters. */
export const gymNameSchema = z
  .string()
  .trim()
  .min(1, "El nombre es obligatorio")
  .max(60, "Máximo 60 caracteres");

export const exerciseSchema = z.object({
  name: gymNameSchema,
  primaryMuscles: z
    .array(z.enum(muscleGroups))
    .min(1, "Elige al menos un grupo muscular principal"),
  secondaryMuscles: z.array(z.enum(muscleGroups)),
  equipment: z
    .union([z.enum(equipmentValues), z.literal("")])
    .transform((value) => (value === "" ? null : value)),
});

export type ExerciseInput = z.output<typeof exerciseSchema>;

function wholeNumber(min: number, max: number, message: string) {
  return z
    .string()
    .transform((value) => parseDecimal(value))
    .refine(
      (value): value is number =>
        value !== null && Number.isInteger(value) && value >= min && value <= max,
      message,
    )
    .transform((value) => value as number);
}

/** Plan of an exercise in a routine day (HU-101). */
export const plannedSchema = z.object({
  sets: wholeNumber(1, MAX_SETS, `Introduce las series (1 a ${MAX_SETS})`),
  reps: wholeNumber(1, MAX_REPS, `Introduce las repeticiones (1 a ${MAX_REPS})`),
  weightKg: z
    .string()
    .transform((value) => parseDecimal(value))
    .refine(
      (value) => value === null || (!Number.isNaN(value) && value >= 0 && value <= MAX_WEIGHT_KG),
      `Introduce un peso entre 0 y ${MAX_WEIGHT_KG} kg (0 = peso corporal)`,
    ),
});

export type PlannedInput = z.output<typeof plannedSchema>;

/** Step 1 of finishing (HU-107): day and confirmed duration, never times. */
export const finishSchema = z.object({
  performedOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Introduce una fecha válida")
    .refine((value) => value <= todayIsoDate(), "La fecha no puede ser futura"),
  durationMinutes: wholeNumber(1, 1440, "Introduce los minutos (1 a 1440)"),
});

export type FinishInput = z.output<typeof finishSchema>;

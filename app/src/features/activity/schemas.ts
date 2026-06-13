import { z } from "zod";

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value));

/** Optional 1–max rating coming from a <select> ("" = sin especificar). */
function optionalRating(max: number) {
  return z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : Number(value)))
    .refine(
      (value) => value === null || (Number.isInteger(value) && value >= 1 && value <= max),
      `Introduce un valor entre 1 y ${max}`,
    );
}

const dateTimeLocalRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export const activityLogSchema = z.object({
  activityTypeId: z.string().min(1, "Elige un tipo de actividad"),
  performedAt: z
    .string()
    .regex(dateTimeLocalRegex, "Introduce una fecha y hora válidas")
    // datetime-local is local wall time; store it as an absolute timestamp.
    .transform((value) => new Date(value).toISOString()),
  durationMinutes: z
    .string()
    .trim()
    .min(1, "La duración es obligatoria")
    .transform((value) => Number(value))
    .refine(
      (value) => Number.isInteger(value) && value > 0 && value <= 1440,
      "La duración debe estar entre 1 y 1440 minutos",
    ),
  perceivedIntensity: optionalRating(10),
  fatigue: optionalRating(5),
  recovery: optionalRating(5),
  cardioProgress: optionalRating(5),
  note: optionalText,
});

export type ActivityLogInput = z.infer<typeof activityLogSchema>;

export const activityTypeSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(40, "Máximo 40 caracteres"),
});

export type ActivityTypeInput = z.infer<typeof activityTypeSchema>;

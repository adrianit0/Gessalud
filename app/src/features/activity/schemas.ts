import { z } from "zod";
import { todayIsoDate } from "@/lib/dates";

export { todayIsoDate };

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value));

export const completionValues = ["partial", "complete", "exceeded"] as const;
export type Completion = (typeof completionValues)[number];

export const completionLabels: Record<Completion, string> = {
  partial: "Parcial",
  complete: "Completo",
  exceeded: "Excedido",
};

/** Optional 1–5 star rating ("" / "0" = sin valorar). */
const optionalStars = z
  .string()
  .trim()
  .transform((value) => (value === "" || value === "0" ? null : Number(value)))
  .refine(
    (value) => value === null || (Number.isInteger(value) && value >= 1 && value <= 5),
    "Introduce una valoración entre 1 y 5",
  );

/** Optional whole minutes (1–1440); "" → null. */
const optionalMinutes = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = (value ?? "").trim();
    return trimmed === "" ? null : Number(trimmed.replace(",", "."));
  })
  .refine(
    (value) => value === null || (Number.isInteger(value) && value >= 1 && value <= 1440),
    "Introduce los minutos (1 a 1440)",
  );

/** Optional kcal burned (0–10.000, decimals allowed); "" → null. */
const optionalKcal = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = (value ?? "").trim();
    return trimmed === "" ? null : Number(trimmed.replace(",", "."));
  })
  .refine(
    (value) => value === null || (Number.isFinite(value) && value >= 0 && value <= 10000),
    "Introduce unas kcal válidas (0 a 10.000)",
  );

export const activityLogSchema = z.object({
  activityTypeId: z.string().min(1, "Elige un tipo de actividad"),
  performedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Introduce una fecha válida")
    .refine((value) => value <= todayIsoDate(), "La fecha no puede ser futura")
    // Store the day at local noon so week bucketing is tz-stable.
    .transform((value) => new Date(`${value}T12:00:00`).toISOString()),
  completion: z.enum(completionValues, { message: "Elige cómo terminó la actividad" }),
  quality: optionalStars,
  note: optionalText,
  // It-9: duration and kcal burned. How it ended and the quality never change
  // the kcal: they are feedback only.
  durationMinutes: optionalMinutes,
  calories: optionalKcal,
});

export type ActivityLogInput = z.output<typeof activityLogSchema>;

export const activityTypeSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(40, "Máximo 40 caracteres"),
  durationMinutes: optionalMinutes,
  calories: optionalKcal.refine(
    (value) => value === null || Number.isInteger(value),
    "Introduce las kcal sin decimales",
  ),
});

export type ActivityTypeInput = z.output<typeof activityTypeSchema>;

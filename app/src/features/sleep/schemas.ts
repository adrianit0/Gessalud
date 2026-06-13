import { z } from "zod";
import { todayIsoDate } from "@/lib/dates";

export { todayIsoDate };

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value));

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const requiredTime = z.string().regex(timeRegex, "Introduce una hora válida (HH:MM)");

const optionalTime = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value))
  .refine((value) => value === null || timeRegex.test(value), "Introduce una hora válida (HH:MM)");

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

/** Optional non-negative integer count from a number input. */
const optionalCount = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : Number(value)))
  .refine(
    (value) => value === null || (Number.isInteger(value) && value >= 0),
    "Introduce un número válido (0 o más)",
  );

export const sleepLogSchema = z.object({
  sleepDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Introduce una fecha válida")
    .refine((value) => value <= todayIsoDate(), "La fecha no puede ser futura"),
  bedtime: requiredTime,
  wakeTime: requiredTime,
  estimatedSleepTime: optionalTime,
  nightAwakenings: optionalCount,
  napMinutes: optionalCount,
  quality: optionalRating(5),
  daytimeSleepiness: optionalRating(5),
  snoring: z.boolean(),
  note: optionalText,
});

export type SleepLogInput = z.infer<typeof sleepLogSchema>;

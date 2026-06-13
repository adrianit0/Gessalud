import { z } from "zod";
import { todayIsoDate } from "@/lib/dates";

export { todayIsoDate };

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value));

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const requiredTime = z.string().regex(timeRegex, "Introduce una hora válida (HH:MM)");

export const sleepLogSchema = z.object({
  sleepDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Introduce una fecha válida")
    .refine((value) => value <= todayIsoDate(), "La fecha no puede ser futura"),
  bedtime: requiredTime,
  wakeTime: requiredTime,
  note: optionalText,
});

export type SleepLogInput = z.infer<typeof sleepLogSchema>;

export const sleepTagSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(40, "Máximo 40 caracteres"),
});

export type SleepTagInput = z.infer<typeof sleepTagSchema>;

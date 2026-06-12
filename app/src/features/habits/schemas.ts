import { z } from "zod";
import { todayIsoDate } from "@/lib/dates";

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value));

export const habitSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio"),
  description: optionalText,
  startedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Introduce una fecha válida")
    .refine((value) => value <= todayIsoDate(), "La fecha no puede ser futura"),
  motivation: optionalText,
  resetOnRelapse: z.boolean(),
});

export type HabitInput = z.infer<typeof habitSchema>;

export const habitEventTypes = ["relapse", "risk", "note"] as const;
export type HabitEventType = (typeof habitEventTypes)[number];

export const habitEventSchema = z.object({
  eventType: z.enum(habitEventTypes),
  note: optionalText,
});

export type HabitEventInput = z.infer<typeof habitEventSchema>;

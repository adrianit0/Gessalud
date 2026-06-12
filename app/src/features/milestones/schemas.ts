import { z } from "zod";
import { todayIsoDate } from "@/lib/dates";

export const milestoneSchema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio"),
  occurredAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Introduce una fecha válida")
    .refine((value) => value <= todayIsoDate(), "La fecha no puede ser futura"),
  description: z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value)),
});

export type MilestoneInput = z.infer<typeof milestoneSchema>;

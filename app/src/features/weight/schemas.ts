import { z } from "zod";

/** Today's date in the device's local timezone, as YYYY-MM-DD. */
export function todayIsoDate(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export const weightLogSchema = z.object({
  weightKg: z
    .string()
    .trim()
    .min(1, "El peso es obligatorio")
    .transform((value) => value.replace(",", "."))
    .refine((value) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) && parsed >= 20 && parsed <= 500;
    }, "El peso debe estar entre 20 y 500 kg")
    .transform(Number),
  recordedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Introduce una fecha válida")
    .refine((value) => value <= todayIsoDate(), "La fecha no puede ser futura"),
  note: z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value)),
});

export type WeightLogInput = z.infer<typeof weightLogSchema>;

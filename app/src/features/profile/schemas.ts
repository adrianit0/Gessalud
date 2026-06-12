import { z } from "zod";

/**
 * Optional decimal field bound to the SQL check constraints. Accepts the
 * comma as decimal separator (Spanish keyboards) and maps "" to null.
 */
function optionalDecimalField(min: number, max: number, message: string) {
  return z
    .string()
    .trim()
    .transform((value) => value.replace(",", "."))
    .refine((value) => {
      if (value === "") {
        return true;
      }
      const parsed = Number(value);
      return Number.isFinite(parsed) && parsed >= min && parsed <= max;
    }, message)
    .transform((value) => (value === "" ? null : Number(value)));
}

export const profileSettingsSchema = z.object({
  heightCm: optionalDecimalField(50, 280, "La altura debe estar entre 50 y 280 cm"),
  initialWeightKg: optionalDecimalField(20, 500, "El peso debe estar entre 20 y 500 kg"),
  goals: z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value)),
  unitSystem: z.enum(["metric", "imperial"]),
});

export type ProfileSettingsInput = z.infer<typeof profileSettingsSchema>;

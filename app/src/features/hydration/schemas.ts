import { z } from "zod";

/** Allowed glass sizes (ml). */
export const glassSizeValues = [250, 330, 500] as const;
export type GlassSize = (typeof glassSizeValues)[number];

/** Defaults used until the user configures hydration (D7-4). */
export const DEFAULT_DAILY_GOAL_ML = 2000;
export const DEFAULT_GLASS_SIZE_ML = 250;

export const hydrationSettingsSchema = z.object({
  dailyGoalMl: z
    .string()
    .trim()
    .transform((value) => Number(value))
    .refine(
      (value) => Number.isInteger(value) && value >= 250 && value <= 6000,
      "Introduce un objetivo entre 250 y 6000 ml",
    ),
  glassSizeMl: z
    .string()
    .trim()
    .transform((value) => Number(value))
    .refine(
      (value): value is GlassSize => (glassSizeValues as readonly number[]).includes(value),
      "Elige un tamaño de vaso válido",
    ),
});

export type HydrationSettingsInput = z.infer<typeof hydrationSettingsSchema>;

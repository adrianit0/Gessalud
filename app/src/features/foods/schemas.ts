import { z } from "zod";

/** Measurement unit of a food: unit / millilitre / gram. */
export const unitValues = ["ud", "ml", "gr"] as const;
export type Unit = (typeof unitValues)[number];

/** Short label of a unit, e.g. for the ingredient quantity ("2 ud", "150 gr"). */
export const unitLabels: Record<Unit, string> = {
  ud: "ud",
  ml: "ml",
  gr: "gr",
};

/** How the reference calories are expressed for each unit. */
export const caloriesUnitLabels: Record<Unit, string> = {
  ud: "kcal por unidad",
  ml: "kcal por 100 ml",
  gr: "kcal por 100 gr",
};

export const unitOptionLabels: Record<Unit, string> = {
  ud: "Unidades (ud)",
  ml: "Líquido (ml)",
  gr: "Peso (gr)",
};

/** Parses a decimal string allowing a comma as the separator; "" → null. */
export function parseDecimal(value: string): number | null {
  const trimmed = value.trim().replace(",", ".");
  if (trimmed === "") {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

const optionalCalories = z
  .string()
  .transform(parseDecimal)
  .refine(
    (value) => value === null || (Number.isFinite(value) && value >= 0),
    "Introduce unas calorías válidas (0 o más)",
  );

export const foodSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(60, "Máximo 60 caracteres"),
  unit: z.enum(unitValues, { message: "Elige un tipo de medición" }),
  caloriesReference: optionalCalories,
  caloriesPending: z.boolean(),
});

export type FoodInput = z.infer<typeof foodSchema>;

/** Quantity for an ingredient: positive decimal, comma allowed. */
export const ingredientSchema = z.object({
  foodId: z.string().min(1, "Elige un alimento"),
  quantity: z
    .string()
    .transform(parseDecimal)
    .refine(
      (value) => value !== null && Number.isFinite(value) && value > 0,
      "Introduce una cantidad mayor que 0",
    )
    .transform((value) => value as number),
});

export type IngredientInput = z.infer<typeof ingredientSchema>;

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

/** A typed or scanned barcode without spaces or dashes ("8 410 000-1" → "84100001"). */
export function normalizeBarcode(value: string): string {
  return value.replace(/[\s-]/g, "");
}

/** EAN-8, UPC-A, EAN-13 or GTIN-14: only digits, 8 to 14 of them (It-16). */
export function isValidBarcode(value: string): boolean {
  return /^\d{8,14}$/.test(value);
}

const optionalCalories = z
  .string()
  .transform(parseDecimal)
  .refine(
    (value) => value === null || (Number.isFinite(value) && value >= 0),
    "Introduce unas calorías válidas (0 o más)",
  );

/** Optional non-negative amount (grams of a nutrient), comma decimals; "" → null. */
const optionalAmount = z
  .string()
  .optional()
  .transform((value) => parseDecimal(value ?? ""))
  .refine(
    (value) => value === null || (Number.isFinite(value) && value >= 0 && value <= 10000),
    "Introduce un valor válido (0 o más)",
  );

/** Optional serving size (> 0) in the food's unit; "" → null. */
const optionalServing = z
  .string()
  .optional()
  .transform((value) => parseDecimal(value ?? ""))
  .refine(
    (value) => value === null || (Number.isFinite(value) && value > 0 && value <= 100000),
    "Introduce un tamaño de ración mayor que 0",
  );

/**
 * Food form. The nutrition values are validated as typed (per 100 g/ml, per
 * unit or per serving, depending on the form's basis); the form converts them
 * to the food's reference (per 100 g/ml or per 1 ud) before saving (It-9).
 */
export const foodSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(60, "Máximo 60 caracteres"),
  unit: z.enum(unitValues, { message: "Elige un tipo de medición" }),
  caloriesReference: optionalCalories,
  caloriesPending: z.boolean(),
  brand: z
    .string()
    .max(60, "Máximo 60 caracteres")
    .optional()
    .transform((value) => value?.trim() || null),
  servingSize: optionalServing,
  fat: optionalAmount,
  satFat: optionalAmount,
  carbs: optionalAmount,
  sugar: optionalAmount,
  fiber: optionalAmount,
  protein: optionalAmount,
  salt: optionalAmount,
  isFavorite: z
    .boolean()
    .optional()
    .transform((value) => value ?? false),
  barcode: z
    .string()
    .optional()
    .transform((value) => normalizeBarcode(value ?? "") || null)
    .refine(
      (value) => value === null || isValidBarcode(value),
      "El código de barras debe tener entre 8 y 14 cifras",
    ),
});

export type FoodInput = z.output<typeof foodSchema>;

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

import { z } from "zod";

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value));

/** Optional non-negative integer from a text input ("" → null). */
const optionalPositiveInt = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : Number(value)))
  .refine(
    (value) => value === null || (Number.isInteger(value) && value >= 1),
    "Introduce un número entero válido (1 o más)",
  );

const optionalNonNegativeInt = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : Number(value)))
  .refine(
    (value) => value === null || (Number.isInteger(value) && value >= 0),
    "Introduce un número entero válido (0 o más)",
  );

export const recipeMetaSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(80, "Máximo 80 caracteres"),
  description: optionalText,
  servings: optionalPositiveInt,
  instructions: optionalText,
  prepMinutes: optionalNonNegativeInt,
});

export type RecipeMetaInput = z.infer<typeof recipeMetaSchema>;

/**
 * Extra requirements to save a recipe as final (not a draft). Returns the first
 * blocking message, or null when the recipe can be saved definitively.
 */
export function recipeFinalBlocker(meta: RecipeMetaInput, ingredientCount: number): string | null {
  if (meta.servings === null) {
    return "Indica las raciones para guardarla definitivamente.";
  }
  if (ingredientCount === 0) {
    return "Añade al menos un ingrediente para guardarla definitivamente.";
  }
  return null;
}

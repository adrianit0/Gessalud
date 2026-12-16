import type { Food } from "@/features/foods/api";
import { parseDecimal, type Unit } from "@/features/foods/schemas";
import type { Nutrients } from "@/features/diary/schemas";

/**
 * Nutrition maths for catalog foods and recipes (It-9). A food stores its
 * values per its reference amount: 100 g / 100 ml, or 1 ud.
 */

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Amount (in the food's unit) its stored values refer to. */
export function referenceAmount(unit: Unit): number {
  return unit === "ud" ? 1 : 100;
}

export const unitShortLabels: Record<Unit, string> = { gr: "g", ml: "ml", ud: "ud" };

/** Formats an amount with up to 2 decimals, Spanish style: 30 → "30", 12.5 → "12,5". */
export function formatAmount(value: number): string {
  return value.toLocaleString("es-ES", { maximumFractionDigits: 2 });
}

export interface Portion {
  id: "base" | "hundred" | "serving";
  label: string;
  /** Size of one portion in the food's unit. */
  size: number;
}

/** Portion choices when logging a food: 1 g/ml or unit, 100 g/ml, and its serving if any. */
export function portionOptions(food: Pick<Food, "unit" | "servingSize">): Portion[] {
  const short = unitShortLabels[food.unit];
  const options: Portion[] =
    food.unit === "ud"
      ? [{ id: "base", label: "Unidad", size: 1 }]
      : [
          { id: "base", label: short, size: 1 },
          { id: "hundred", label: `100 ${short}`, size: 100 },
        ];
  if (food.servingSize && !(food.unit === "ud" && food.servingSize === 1)) {
    options.push({
      id: "serving",
      label: `Ración (${formatAmount(food.servingSize)} ${short})`,
      size: food.servingSize,
    });
  }
  return options;
}

/** The serving when defined; otherwise 1 unit or 100 g/ml. */
export function defaultPortion(food: Pick<Food, "unit" | "servingSize">): Portion {
  const options = portionOptions(food);
  return (
    options.find((option) => option.id === "serving") ??
    options.find((option) => option.id === "hundred") ??
    options[0]
  );
}

function scale(value: number | null, factor: number): number | null {
  return value === null ? null : round2(value * factor);
}

/**
 * Nutrients of `amount` (in the food's unit). `kcalKnown` is false when the
 * food has no calories yet: kcal then counts as 0 and the UI warns.
 */
export function foodNutrientsFor(food: Food, amount: number): Nutrients & { kcalKnown: boolean } {
  const factor = amount / referenceAmount(food.unit);
  return {
    kcal: food.caloriesReference === null ? 0 : round2(food.caloriesReference * factor),
    kcalKnown: food.caloriesReference !== null,
    fat: scale(food.fat, factor),
    satFat: scale(food.satFat, factor),
    carbs: scale(food.carbs, factor),
    sugar: scale(food.sugar, factor),
    fiber: scale(food.fiber, factor),
    protein: scale(food.protein, factor),
    salt: scale(food.salt, factor),
  };
}

/** Whether the form values are typed per the reference or per serving. */
export type ValueBasis = "reference" | "serving";

/** Converts a value typed per serving to the food's reference (no-op for "reference"). */
export function toReference(
  value: number | null,
  basis: ValueBasis,
  unit: Unit,
  servingSize: number | null,
): number | null {
  if (value === null || basis === "reference" || !servingSize) {
    return value;
  }
  return round2((value * referenceAmount(unit)) / servingSize);
}

/** Converts a stored per-reference value to per serving. */
export function toServing(
  value: number | null,
  unit: Unit,
  servingSize: number | null,
): number | null {
  if (value === null || !servingSize) {
    return null;
  }
  return round2((value * servingSize) / referenceAmount(unit));
}

/** kcal implied by the macros: 4 × carbohydrates + 4 × protein + 9 × fat. */
export function estimatedKcal(fat: number | null, carbs: number | null, protein: number | null) {
  return 4 * (carbs ?? 0) + 4 * (protein ?? 0) + 9 * (fat ?? 0);
}

function macroInput(text: string): number | null {
  const value = parseDecimal(text);
  return value !== null && Number.isFinite(value) && value >= 0 ? value : null;
}

/**
 * kcal to fill in automatically when a macro input changes (It-9): 4 kcal per
 * gram of carbohydrate or protein and 9 per gram of fat. The grams are of the
 * pure macronutrient, not the food's weight. Returns the text for the kcal
 * input (no decimals), or null when no macro has a valid value (then the kcal
 * input is left as it is). The kcal input stays editable afterwards.
 */
export function autoKcalText(fat: string, carbs: string, protein: string): string | null {
  const values = [macroInput(fat), macroInput(carbs), macroInput(protein)];
  if (values.every((value) => value === null)) {
    return null;
  }
  return String(Math.round(estimatedKcal(values[0], values[1], values[2])));
}

/**
 * True when macros were given and the kcal differ more than ±15 % from the
 * kcal they imply. Only a warning: fibre or alcohol explain real differences.
 */
export function kcalMismatch(
  kcal: number | null,
  fat: number | null,
  carbs: number | null,
  protein: number | null,
): boolean {
  if (kcal === null || (fat === null && carbs === null && protein === null)) {
    return false;
  }
  const estimate = estimatedKcal(fat, carbs, protein);
  if (estimate === 0) {
    return kcal > 0;
  }
  return Math.abs(kcal - estimate) > 0.15 * estimate;
}

function addOptional(total: number | null, value: number | null): number | null {
  if (value === null) {
    return total;
  }
  return (total ?? 0) + value;
}

/**
 * Nutrients per serving of a recipe: the sum of its ingredients (each in its
 * food's unit) divided by the servings (1 if missing). `complete` is false if
 * an ingredient's food is unknown or has no calories.
 */
export function recipeNutrientsPerServing(
  recipe: { ingredients: { foodId: string; quantity: number }[]; servings: number | null },
  foodsById: ReadonlyMap<string, Food>,
): Nutrients & { complete: boolean } {
  const total: Nutrients = {
    kcal: 0,
    fat: null,
    satFat: null,
    carbs: null,
    sugar: null,
    fiber: null,
    protein: null,
    salt: null,
  };
  let complete = true;
  for (const ingredient of recipe.ingredients) {
    const food = foodsById.get(ingredient.foodId);
    if (!food) {
      complete = false;
      continue;
    }
    const values = foodNutrientsFor(food, ingredient.quantity);
    if (!values.kcalKnown) {
      complete = false;
    }
    total.kcal += values.kcal;
    total.fat = addOptional(total.fat, values.fat);
    total.satFat = addOptional(total.satFat, values.satFat);
    total.carbs = addOptional(total.carbs, values.carbs);
    total.sugar = addOptional(total.sugar, values.sugar);
    total.fiber = addOptional(total.fiber, values.fiber);
    total.protein = addOptional(total.protein, values.protein);
    total.salt = addOptional(total.salt, values.salt);
  }
  const divisor = recipe.servings && recipe.servings > 0 ? recipe.servings : 1;
  return {
    kcal: round2(total.kcal / divisor),
    fat: scale(total.fat, 1 / divisor),
    satFat: scale(total.satFat, 1 / divisor),
    carbs: scale(total.carbs, 1 / divisor),
    sugar: scale(total.sugar, 1 / divisor),
    fiber: scale(total.fiber, 1 / divisor),
    protein: scale(total.protein, 1 / divisor),
    salt: scale(total.salt, 1 / divisor),
    complete,
  };
}

/** Accent- and case-insensitive text for searching. */
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

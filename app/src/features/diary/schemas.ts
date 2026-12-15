import { z } from "zod";
import { parseDecimal } from "@/features/foods/schemas";

/** Diary meals, in display order (matches the gessalud_diary_entries check). */
export const mealValues = ["breakfast", "lunch", "afternoon_snack", "dinner", "snack"] as const;
export type Meal = (typeof mealValues)[number];

export const mealLabels: Record<Meal, string> = {
  breakfast: "Desayuno",
  lunch: "Almuerzo",
  afternoon_snack: "Merienda",
  dinner: "Cena",
  snack: "Aperitivo",
};

/** Quantity unit of an entry: unit / millilitre / gram / the food's own serving. */
export const entryUnitValues = ["ud", "ml", "gr", "serving"] as const;
export type EntryUnit = (typeof entryUnitValues)[number];

export const entryUnitLabels: Record<EntryUnit, string> = {
  ud: "ud",
  ml: "ml",
  gr: "gr",
  serving: "ración",
};

/** Where an entry comes from. */
export const entrySourceValues = ["manual", "quick", "import_mfp"] as const;
export type EntrySource = (typeof entrySourceValues)[number];

/** Nutrition values copied into each entry when it is logged (never recalculated). */
export interface Nutrients {
  kcal: number;
  fat: number | null;
  satFat: number | null;
  carbs: number | null;
  sugar: number | null;
  fiber: number | null;
  protein: number | null;
  salt: number | null;
}

/**
 * A diary entry as stored locally (Dexie) and on the server. `updatedAt` is set
 * by the device and decides conflicts; `syncedAt` is the server's cursor
 * (null until the entry has come back from the server at least once). ADR-007.
 */
export interface DiaryEntry extends Nutrients {
  id: string;
  entryDate: string; // YYYY-MM-DD
  meal: Meal;
  foodId: string | null;
  recipeId: string | null;
  name: string | null;
  quantity: number | null;
  unit: EntryUnit | null;
  servings: number | null;
  entryTime: string | null; // HH:MM
  note: string | null;
  source: EntrySource;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  syncedAt: string | null;
}

/** One free-text note per day; an empty note means "no note". */
export interface DayNote {
  noteDate: string; // YYYY-MM-DD
  note: string;
  updatedAt: string;
  syncedAt: string | null;
}

/** Fields the user can set when creating an entry (the rest are generated). */
export type NewEntryInput = Omit<
  DiaryEntry,
  "id" | "createdAt" | "updatedAt" | "deletedAt" | "syncedAt"
>;

/** Fields that can change when editing an entry. */
export type EntryChanges = Partial<Omit<NewEntryInput, "source">>;

const requiredKcal = z
  .string()
  .transform(parseDecimal)
  .refine((value) => value !== null, "Las kcal son obligatorias")
  .refine(
    (value) => value === null || (Number.isFinite(value) && value >= 0 && value <= 20000),
    "Introduce unas kcal válidas (0 a 20.000)",
  )
  .transform((value) => value as number);

const optionalGrams = z
  .string()
  .transform(parseDecimal)
  .refine(
    (value) => value === null || (Number.isFinite(value) && value >= 0 && value <= 2000),
    "Introduce un valor válido (0 a 2.000 g)",
  );

const optionalQuantity = z
  .string()
  .transform(parseDecimal)
  .refine(
    (value) => value === null || (Number.isFinite(value) && value > 0),
    "Introduce una cantidad mayor que 0",
  );

/**
 * Quick log / edit form. Strings in (as typed, comma decimals allowed),
 * numbers out. "Guardar también como alimento" needs a name.
 */
export const entryFormSchema = z
  .object({
    meal: z.enum(mealValues, { message: "Elige una comida" }),
    kcal: requiredKcal,
    fat: optionalGrams,
    carbs: optionalGrams,
    protein: optionalGrams,
    quantity: optionalQuantity,
    name: z
      .string()
      .trim()
      .max(80, "Máximo 80 caracteres")
      .transform((value) => (value === "" ? null : value)),
    time: z
      .string()
      .trim()
      .refine((value) => value === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(value), "Hora no válida")
      .transform((value) => (value === "" ? null : value)),
    saveAsFood: z.boolean(),
  })
  .refine((value) => !value.saveAsFood || value.name !== null, {
    message: "Pon un nombre para guardarlo como alimento",
    path: ["name"],
  });

export type EntryFormValues = z.input<typeof entryFormSchema>;
export type EntryFormOutput = z.output<typeof entryFormSchema>;

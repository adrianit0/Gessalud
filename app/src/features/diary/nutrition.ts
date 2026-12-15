import { mealValues, type DiaryEntry, type Meal, type Nutrients } from "@/features/diary/schemas";

/** Day/meal totals: missing values count as 0. */
export interface Totals {
  kcal: number;
  fat: number;
  satFat: number;
  carbs: number;
  sugar: number;
  fiber: number;
  protein: number;
  salt: number;
}

export const ZERO_TOTALS: Totals = {
  kcal: 0,
  fat: 0,
  satFat: 0,
  carbs: 0,
  sugar: 0,
  fiber: 0,
  protein: 0,
  salt: 0,
};

/** Sums the nutrients of the given entries, ignoring soft-deleted ones. */
export function sumNutrients(entries: Pick<DiaryEntry, keyof Nutrients | "deletedAt">[]): Totals {
  const totals = { ...ZERO_TOTALS };
  for (const entry of entries) {
    if (entry.deletedAt) {
      continue;
    }
    totals.kcal += entry.kcal;
    totals.fat += entry.fat ?? 0;
    totals.satFat += entry.satFat ?? 0;
    totals.carbs += entry.carbs ?? 0;
    totals.sugar += entry.sugar ?? 0;
    totals.fiber += entry.fiber ?? 0;
    totals.protein += entry.protein ?? 0;
    totals.salt += entry.salt ?? 0;
  }
  return totals;
}

/** Live entries of one day grouped by meal (every meal present), sorted by time. */
export function groupByMeal(entries: DiaryEntry[]): Record<Meal, DiaryEntry[]> {
  const groups = Object.fromEntries(mealValues.map((meal) => [meal, [] as DiaryEntry[]])) as Record<
    Meal,
    DiaryEntry[]
  >;
  for (const entry of entries) {
    if (!entry.deletedAt) {
      groups[entry.meal].push(entry);
    }
  }
  for (const meal of mealValues) {
    groups[meal].sort(compareEntries);
  }
  return groups;
}

/** Entries with a time first (earliest first), then untimed by creation. */
function compareEntries(a: DiaryEntry, b: DiaryEntry): number {
  if (a.entryTime && b.entryTime && a.entryTime !== b.entryTime) {
    return a.entryTime < b.entryTime ? -1 : 1;
  }
  if (a.entryTime && !b.entryTime) {
    return -1;
  }
  if (!a.entryTime && b.entryTime) {
    return 1;
  }
  return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function scaleOptional(value: number | null, factor: number): number | null {
  return value === null ? null : round2(value * factor);
}

/**
 * Rescales the copied nutrients of an entry to a new quantity, in proportion
 * to its original quantity. Returns the values unchanged when the entry has no
 * quantity (quick logs) or the new quantity is not valid.
 */
export function scaleNutrients(
  base: Nutrients & { quantity: number | null },
  newQuantity: number,
): Nutrients {
  if (!base.quantity || !(newQuantity > 0)) {
    return {
      kcal: base.kcal,
      fat: base.fat,
      satFat: base.satFat,
      carbs: base.carbs,
      sugar: base.sugar,
      fiber: base.fiber,
      protein: base.protein,
      salt: base.salt,
    };
  }
  const factor = newQuantity / base.quantity;
  return {
    kcal: round2(base.kcal * factor),
    fat: scaleOptional(base.fat, factor),
    satFat: scaleOptional(base.satFat, factor),
    carbs: scaleOptional(base.carbs, factor),
    sugar: scaleOptional(base.sugar, factor),
    fiber: scaleOptional(base.fiber, factor),
    protein: scaleOptional(base.protein, factor),
    salt: scaleOptional(base.salt, factor),
  };
}

/**
 * Segments of a progress bar against a goal. Under the goal the bar fills
 * `fill` (0–1) of the track. Over the goal the whole track is used: `fill` is
 * the part up to the goal and `over` the excess (drawn striped), so both stay
 * visible at any overshoot. `excess` is the amount over the goal (0 if none).
 */
export function barSegments(
  value: number,
  goal: number,
): { fill: number; over: number; excess: number } {
  const safeValue = Math.max(0, value);
  if (!(goal > 0)) {
    return { fill: safeValue > 0 ? 1 : 0, over: 0, excess: 0 };
  }
  if (safeValue <= goal) {
    return { fill: safeValue / goal, over: 0, excess: 0 };
  }
  return { fill: goal / safeValue, over: (safeValue - goal) / safeValue, excess: safeValue - goal };
}

/** Kcal without decimals, Spanish locale, always grouped: 1650.4 → "1.650". */
export function formatKcalValue(value: number): string {
  // `useGrouping: "always"` (es-ES groups only from 5 digits by default).
  return Math.round(value).toLocaleString("es-ES", {
    useGrouping: "always",
  } as Intl.NumberFormatOptions);
}

/** Grams with one decimal, Spanish locale: 49 → "49,0". */
export function formatGramsValue(value: number): string {
  return value.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** Editable string for an optional number ("" when missing), comma decimals. */
export function toInputValue(value: number | null): string {
  if (value === null) {
    return "";
  }
  return String(round2(value)).replace(".", ",");
}

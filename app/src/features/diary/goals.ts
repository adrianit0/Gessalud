/**
 * Daily nutrition goals (It-12). The user sets a kcal goal and the macros in
 * grams or in % of the kcal, optionally a different goal per weekday, and the
 * share of exercise kcal added to the goal. Until they save their own, the
 * default is 2000 kcal split 50 % carbohydrates / 30 % fat / 20 % protein
 * (4 / 9 / 4 kcal per gram), shown as "objetivo por defecto"; not a
 * recommendation.
 */

/** Goals of one day, in grams (what the diary and the reports compare against). */
export interface DailyGoals {
  kcal: number;
  fat: number;
  carbs: number;
  protein: number;
}

export type MacroMode = "grams" | "percent";

/** A goal as the user sets it: macros in grams or in % of the kcal. */
export interface GoalTargets {
  kcal: number;
  macroMode: MacroMode;
  carbs: number;
  fat: number;
  protein: number;
}

/** ISO weekday as a string key: "1" = Monday … "7" = Sunday. */
export type IsoWeekday = "1" | "2" | "3" | "4" | "5" | "6" | "7";
export const isoWeekdays: IsoWeekday[] = ["1", "2", "3", "4", "5", "6", "7"];

/** Only record id: the goals are one record per user (synced, ADR-007). */
export const GOALS_ID = "goals";

export interface NutritionGoals extends GoalTargets {
  id: typeof GOALS_ID;
  /** Weekdays with their own goal; the rest use the general one. */
  weekdays: Partial<Record<IsoWeekday, GoalTargets>>;
  /** % (0–100) of the exercise kcal added to the day's goal. */
  exercisePercent: number;
  updatedAt: string;
  syncedAt: string | null;
}

export type NutritionGoalsInput = Omit<NutritionGoals, "id" | "updatedAt" | "syncedAt">;

export const DEFAULT_TARGETS: GoalTargets = {
  kcal: 2000,
  macroMode: "percent",
  carbs: 50,
  fat: 30,
  protein: 20,
};

/** Before It-12 every activity kcal was added; it stays the default. */
export const DEFAULT_EXERCISE_PERCENT = 100;

export const DEFAULT_NUTRITION_GOALS: NutritionGoalsInput = {
  ...DEFAULT_TARGETS,
  weekdays: {},
  exercisePercent: DEFAULT_EXERCISE_PERCENT,
};

const KCAL_PER_GRAM = { carbs: 4, fat: 9, protein: 4 } as const;
const round1 = (value: number) => Math.round(value * 10) / 10;

/** Grams per macro for a kcal goal and a percentage split (0–100 each). */
export function goalsFromPercentages(
  kcal: number,
  percentages: { carbs: number; fat: number; protein: number },
): DailyGoals {
  return {
    kcal,
    carbs: round1((kcal * percentages.carbs) / 100 / KCAL_PER_GRAM.carbs),
    fat: round1((kcal * percentages.fat) / 100 / KCAL_PER_GRAM.fat),
    protein: round1((kcal * percentages.protein) / 100 / KCAL_PER_GRAM.protein),
  };
}

export const DEFAULT_GOALS: DailyGoals = toDailyGoals(DEFAULT_TARGETS);

/** A goal in grams, whatever mode the user set it in. */
export function toDailyGoals(targets: GoalTargets): DailyGoals {
  if (targets.macroMode === "percent") {
    return goalsFromPercentages(targets.kcal, targets);
  }
  return {
    kcal: targets.kcal,
    carbs: targets.carbs,
    fat: targets.fat,
    protein: targets.protein,
  };
}

/** kcal of some macro grams (4 / 9 / 4). */
export function kcalOfMacros(grams: { carbs: number; fat: number; protein: number }): number {
  return (
    grams.carbs * KCAL_PER_GRAM.carbs +
    grams.fat * KCAL_PER_GRAM.fat +
    grams.protein * KCAL_PER_GRAM.protein
  );
}

/**
 * The same goal in the other mode, so switching g ↔ % keeps it: % → grams
 * with the kcal goal; grams → the share of kcal each macro brings.
 */
export function convertTargets(targets: GoalTargets, macroMode: MacroMode): GoalTargets {
  if (targets.macroMode === macroMode) {
    return targets;
  }
  if (macroMode === "grams") {
    return { ...toDailyGoals(targets), macroMode };
  }
  const total = kcalOfMacros(targets);
  if (!(total > 0)) {
    return { ...targets, macroMode, carbs: 0, fat: 0, protein: 0 };
  }
  return {
    kcal: targets.kcal,
    macroMode,
    carbs: round1((targets.carbs * KCAL_PER_GRAM.carbs * 100) / total),
    fat: round1((targets.fat * KCAL_PER_GRAM.fat * 100) / total),
    protein: round1((targets.protein * KCAL_PER_GRAM.protein * 100) / total),
  };
}

/** ISO weekday of a YYYY-MM-DD date (local calendar). */
export function isoWeekdayOf(isoDate: string): IsoWeekday {
  const [year, month, day] = isoDate.split("-").map(Number);
  const weekday = new Date(year, month - 1, day).getDay(); // 0 = Sunday
  return String(weekday === 0 ? 7 : weekday) as IsoWeekday;
}

/** The goal that applies to a date: its weekday's own goal, or the general one. */
export function targetsForDate(goals: NutritionGoalsInput | null, isoDate: string): GoalTargets {
  if (!goals) {
    return DEFAULT_TARGETS;
  }
  return goals.weekdays[isoWeekdayOf(isoDate)] ?? goals;
}

/** kcal of exercise added to the goal (the configured share of the burned kcal). */
export function addedExerciseKcal(goals: NutritionGoalsInput | null, burnedKcal: number): number {
  const percent = goals?.exercisePercent ?? DEFAULT_EXERCISE_PERCENT;
  return burnedKcal > 0 ? Math.round((burnedKcal * percent) / 100) : 0;
}

/**
 * Goals of a day with physical activity (It-9): the added kcal raise the kcal
 * goal, and the macro goals grow in the same proportion.
 */
export function goalsWithExercise(goals: DailyGoals, addedKcal: number): DailyGoals {
  if (!(addedKcal > 0) || !(goals.kcal > 0)) {
    return goals;
  }
  const factor = (goals.kcal + addedKcal) / goals.kcal;
  return {
    kcal: goals.kcal + addedKcal,
    fat: round1(goals.fat * factor),
    carbs: round1(goals.carbs * factor),
    protein: round1(goals.protein * factor),
  };
}

/** Goals of a date in grams, with its share of exercise kcal already added. */
export function dailyGoalsFor(
  goals: NutritionGoalsInput | null,
  isoDate: string,
  burnedKcal: number,
): DailyGoals {
  return goalsWithExercise(
    toDailyGoals(targetsForDate(goals, isoDate)),
    addedExerciseKcal(goals, burnedKcal),
  );
}

/** Short text of a goal, e.g. "2.000 kcal · 50 / 30 / 20 %" or "1.800 kcal · 200 / 60 / 120 g". */
export function targetsSummary(targets: GoalTargets): string {
  const kcal = Math.round(targets.kcal).toLocaleString("es-ES");
  const values = [targets.carbs, targets.fat, targets.protein]
    .map((value) => value.toLocaleString("es-ES", { maximumFractionDigits: 1 }))
    .join(" / ");
  return `${kcal} kcal · ${values} ${targets.macroMode === "percent" ? "%" : "g"}`;
}

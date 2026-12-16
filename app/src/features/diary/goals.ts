/**
 * Daily nutrition goals (It-12, redesigned in It-13). The kcal goal comes only
 * from the weight plan (questionnaire + safety limits, see weight-plan.ts);
 * the user sets the macro split in grams or in % of the kcal, and the share of
 * exercise kcal added to the goal. Until there is a plan, the default is
 * 2000 kcal split 50 % carbohydrates / 30 % fat / 20 % protein
 * (4 / 9 / 4 kcal per gram), shown as "objetivo por defecto"; not a
 * recommendation. The per-weekday goals of It-12 were removed: they could set
 * kcal outside the safety limits.
 */

import type { WeightPlan } from "@/features/diary/weight-plan";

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

/** Only record id: the goals are one record per user (synced, ADR-007). */
export const GOALS_ID = "goals";

export interface NutritionGoals extends GoalTargets {
  id: typeof GOALS_ID;
  /** % (0–100) of the exercise kcal added to the day's goal. */
  exercisePercent: number;
  /** The plan the kcal goal comes from; null until the user creates one. */
  plan: WeightPlan | null;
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
  exercisePercent: DEFAULT_EXERCISE_PERCENT,
  plan: null,
};

/** In grams mode the macros must add up to the kcal goal ± 5 %. */
export const GRAMS_KCAL_TOLERANCE = 0.05;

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

/** The kcal goal in force: the plan's, or the default one without a plan. */
export function goalKcal(goals: NutritionGoalsInput | null): number {
  return goals?.plan?.targetKcal ?? DEFAULT_TARGETS.kcal;
}

/** The goal in force: the plan's kcal with the user's macro split. */
export function currentTargets(goals: NutritionGoalsInput | null): GoalTargets {
  if (!goals) {
    return DEFAULT_TARGETS;
  }
  const { macroMode, carbs, fat, protein } = goals;
  return { kcal: goalKcal(goals), macroMode, carbs, fat, protein };
}

/**
 * Goals with a new plan (or none): the kcal goal changes and the macro split
 * keeps its shares, so grams are scaled to the new kcal.
 */
export function withPlan(goals: NutritionGoalsInput, plan: WeightPlan | null): NutritionGoalsInput {
  const kcal = plan?.targetKcal ?? DEFAULT_TARGETS.kcal;
  const shares = convertTargets(currentTargets(goals), "percent");
  const split = convertTargets({ ...shares, kcal }, goals.macroMode);
  return { ...goals, ...split, kcal, plan };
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

/** Goals of a day in grams, with its share of exercise kcal already added. */
export function dailyGoalsFor(goals: NutritionGoalsInput | null, burnedKcal: number): DailyGoals {
  return goalsWithExercise(
    toDailyGoals(currentTargets(goals)),
    addedExerciseKcal(goals, burnedKcal),
  );
}

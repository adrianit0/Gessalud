/**
 * Provisional daily goals until It-12 (configurable goals): 2000 kcal split
 * 50 % carbohydrates / 30 % fat / 20 % protein (4 / 9 / 4 kcal per gram).
 * Shown in the UI as "objetivo por defecto"; not a recommendation.
 */
export interface DailyGoals {
  kcal: number;
  fat: number;
  carbs: number;
  protein: number;
}

/** Grams per macro for a kcal goal and a percentage split (0–100 each). */
export function goalsFromPercentages(
  kcal: number,
  percentages: { carbs: number; fat: number; protein: number },
): DailyGoals {
  const round1 = (value: number) => Math.round(value * 10) / 10;
  return {
    kcal,
    carbs: round1((kcal * percentages.carbs) / 100 / 4),
    fat: round1((kcal * percentages.fat) / 100 / 9),
    protein: round1((kcal * percentages.protein) / 100 / 4),
  };
}

export const DEFAULT_GOALS: DailyGoals = goalsFromPercentages(2000, {
  carbs: 50,
  fat: 30,
  protein: 20,
});

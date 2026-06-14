/**
 * Number of glasses needed to reach the daily goal: goal ÷ glass size, rounded
 * up (never below 1). Pure helper so it can be unit-tested.
 */
export function glassesGoal(dailyGoalMl: number, glassSizeMl: number): number {
  if (glassSizeMl <= 0 || dailyGoalMl <= 0) {
    return 0;
  }
  return Math.max(1, Math.ceil(dailyGoalMl / glassSizeMl));
}

/** Litres for a number of glasses, in Spanish locale (e.g. "0,75 L"). */
export function litersLabel(glasses: number, glassSizeMl: number): string {
  const liters = (glasses * glassSizeMl) / 1000;
  return `${liters.toLocaleString("es-ES", { maximumFractionDigits: 2 })} L`;
}

import type { ActivityLog } from "@/features/activity/api";
import { burnedCalories, logsOfDay } from "@/features/activity/calories";
import { dailyGoalsFor, type DailyGoals, type NutritionGoalsInput } from "@/features/diary/goals";
import { sumNutrients, type Totals } from "@/features/diary/nutrition";
import { mealValues, type DiaryEntry, type Meal } from "@/features/diary/schemas";
import { weekDates } from "@/features/diary/week";
import { normalizeSearch } from "@/features/foods/nutrition";
import { addDays } from "@/lib/dates";

/**
 * Weekly and monthly reports (It-12), computed on the device from the local
 * database: kcal and macros per day, daily average, days over the goal, share
 * of kcal per meal and the foods that bring the most kcal.
 */

export type ReportPeriod = "week" | "month";

/** The dates of the week (Monday → Sunday) or month containing `anchor`. */
export function periodDates(period: ReportPeriod, anchor: string): string[] {
  if (period === "week") {
    return weekDates(anchor);
  }
  const [year, month] = anchor.split("-").map(Number);
  const days = new Date(year, month, 0).getDate();
  const first = `${anchor.slice(0, 7)}-01`;
  return Array.from({ length: days }, (_, index) => addDays(first, index));
}

/** An anchor date in the previous (-1) or next (+1) period. */
export function shiftPeriod(period: ReportPeriod, anchor: string, delta: number): string {
  if (period === "week") {
    return addDays(anchor, delta * 7);
  }
  const [year, month] = anchor.split("-").map(Number);
  const target = new Date(year, month - 1 + delta, 1);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}-01`;
}

function dateOf(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** "15 – 21 dic 2026" for a week; "Diciembre 2026" for a month. */
export function periodLabel(period: ReportPeriod, dates: string[]): string {
  const first = dateOf(dates[0]);
  const last = dateOf(dates[dates.length - 1]);
  if (period === "month") {
    const label = first.toLocaleDateString("es-ES", { month: "long", year: "numeric" });
    return label.charAt(0).toUpperCase() + label.slice(1);
  }
  const short = (date: Date) =>
    date.toLocaleDateString("es-ES", { day: "numeric", month: "short" }).replace(".", "");
  return `${short(first)} – ${short(last)} ${last.getFullYear()}`;
}

export interface DayReport {
  date: string;
  totals: Totals;
  /** Goal of the day in grams, exercise share included. */
  goals: DailyGoals;
  hasEntries: boolean;
  /** Counts for averages: has entries and is a closed day (before today). */
  counts: boolean;
  isOver: boolean;
}

export interface MealShare {
  meal: Meal;
  kcal: number;
  /** % of the period's kcal (0–100). */
  share: number;
}

export interface TopFood {
  key: string;
  name: string;
  kcal: number;
  /** Times it was logged. */
  count: number;
}

export interface PeriodReport {
  days: DayReport[];
  /** Days with entries before today (the base of the averages). */
  loggedDays: number;
  /** Daily average of the counted days (all 0 without any). */
  average: { kcal: number; fat: number; carbs: number; protein: number };
  averageGoalKcal: number;
  daysOver: number;
  meals: MealShare[];
  topFoods: TopFood[];
  /** kcal of imported meal totals, left out of the food list (they are not foods). */
  importedKcal: number;
}

const TOP_FOODS = 10;

function foodKey(entry: DiaryEntry): string {
  if (entry.foodId) {
    return `food:${entry.foodId}`;
  }
  if (entry.recipeId) {
    return `recipe:${entry.recipeId}`;
  }
  return `name:${normalizeSearch(entry.name ?? "")}`;
}

/**
 * Builds the report of some dates. Future days are listed but do not count
 * for anything (they are only planned). Today is listed and counts for meals
 * and foods, but not for the averages or the days over the goal (It-18): its
 * meals are not all logged yet, so it would lower the average.
 */
export function buildReport(
  entries: DiaryEntry[],
  activityLogs: ActivityLog[],
  goals: NutritionGoalsInput | null,
  dates: string[],
  today: string,
): PeriodReport {
  const live = entries.filter((entry) => !entry.deletedAt && dates.includes(entry.entryDate));
  const byDate = new Map<string, DiaryEntry[]>();
  for (const entry of live) {
    const list = byDate.get(entry.entryDate) ?? [];
    list.push(entry);
    byDate.set(entry.entryDate, list);
  }

  const days: DayReport[] = dates.map((date) => {
    const dayEntries = byDate.get(date) ?? [];
    const totals = sumNutrients(dayEntries);
    const dayGoals = dailyGoalsFor(goals, burnedCalories(logsOfDay(activityLogs, date)));
    const hasEntries = dayEntries.length > 0;
    const counts = hasEntries && date < today;
    return {
      date,
      totals,
      goals: dayGoals,
      hasEntries,
      counts,
      isOver: counts && Math.round(totals.kcal) > Math.round(dayGoals.kcal),
    };
  });

  const counted = days.filter((day) => day.counts);
  const loggedDays = counted.length;
  const mean = (pick: (day: DayReport) => number) =>
    loggedDays > 0 ? counted.reduce((sum, day) => sum + pick(day), 0) / loggedDays : 0;

  const countedEntries = live.filter((entry) => entry.entryDate <= today);
  const totalKcal = countedEntries.reduce((sum, entry) => sum + entry.kcal, 0);
  const meals: MealShare[] = mealValues.map((meal) => {
    const kcal = countedEntries
      .filter((entry) => entry.meal === meal)
      .reduce((sum, entry) => sum + entry.kcal, 0);
    return { meal, kcal, share: totalKcal > 0 ? (kcal / totalKcal) * 100 : 0 };
  });

  const foods = new Map<string, TopFood & { lastAt: string }>();
  let importedKcal = 0;
  for (const entry of countedEntries) {
    if (entry.source === "import_mfp") {
      importedKcal += entry.kcal;
      continue;
    }
    const key = foodKey(entry);
    const current = foods.get(key);
    const name = entry.name?.trim() || "Sin nombre";
    if (!current) {
      foods.set(key, { key, name, kcal: entry.kcal, count: 1, lastAt: entry.createdAt });
      continue;
    }
    current.kcal += entry.kcal;
    current.count += 1;
    // The latest name wins (a food may have been renamed).
    if (entry.createdAt > current.lastAt) {
      current.name = name;
      current.lastAt = entry.createdAt;
    }
  }
  const topFoods = [...foods.values()]
    .filter((food) => food.kcal > 0)
    .sort((a, b) => b.kcal - a.kcal || a.name.localeCompare(b.name, "es"))
    .slice(0, TOP_FOODS)
    .map(({ key, name, kcal, count }) => ({ key, name, kcal, count }));

  return {
    days,
    loggedDays,
    average: {
      kcal: mean((day) => day.totals.kcal),
      fat: mean((day) => day.totals.fat),
      carbs: mean((day) => day.totals.carbs),
      protein: mean((day) => day.totals.protein),
    },
    averageGoalKcal: mean((day) => day.goals.kcal),
    daysOver: counted.filter((day) => day.isOver).length,
    meals,
    topFoods,
    importedKcal,
  };
}

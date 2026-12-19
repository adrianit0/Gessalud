import type { ActivityLog } from "@/features/activity/api";
import { burnedCalories, logsOfDay } from "@/features/activity/calories";
import { dailyGoalsFor, goalKcal, type NutritionGoalsInput } from "@/features/diary/goals";
import type { DiaryEntry } from "@/features/diary/schemas";
import {
  KCAL_PER_KG,
  MAX_WEEKLY_SHARE,
  maximumDeficit,
  minimumKcal,
  totalDailyExpenditure,
  type WeightPlan,
} from "@/features/diary/weight-plan";
import type { WeightLog } from "@/features/weight/api";
import { addDays, daysBetween } from "@/lib/dates";

/**
 * Progress report (It-18): how the user is doing against the weight plan,
 * estimated from what they log in the diary.
 *
 * - Base: the consecutive logged days that end yesterday (today is left out,
 *   it is not over yet), at most the last 14. At least 7 are needed (a whole
 *   week, so working days and weekends are both in): with gaps the average
 *   would hide the forgotten days.
 * - Estimated deficit = expenditure today (TDEE of the plan recalculated with
 *   the latest weight, so the pace slows down as weight goes down) + the
 *   exercise kcal added to the goal − average intake.
 * - Health first, as in Objetivos: when the average is clearly under the goal
 *   and breaks a limit of the plan (minimum intake, maximum deficit, 1 %/week),
 *   or the weight logs drop faster than 1 %/week, there is no estimate.
 * - Otherwise the pace is compared with eating exactly the goal: ahead (with
 *   the days saved), on track (± 5 % of the goal), behind (with the extra
 *   days) or stalled (no estimated loss).
 *
 * Everything is an estimate (1 kg ≈ 7700 kcal, constitution §4).
 */

/** Consecutive logged days needed before estimating anything. */
export const PROGRESS_MIN_DAYS = 7;
/** Most recent days used for the averages. */
export const PROGRESS_MAX_DAYS = 14;
/** Average within ± 5 % of the goal = following the plan. */
export const ON_TRACK_TOLERANCE = 0.05;
/** Longer than this (2 years) is not given as an estimate. */
export const MAX_ESTIMATE_DAYS = 730;
/** Weight logs of the last 4 weeks, spanning at least 2, for the trend. */
export const WEIGHT_TREND_WINDOW_DAYS = 28;
export const WEIGHT_TREND_MIN_SPAN_DAYS = 14;

export type UnhealthyReason = "minKcal" | "deficit" | "speed" | "weightTrend";

export interface ProgressBase {
  /** Days the averages come from (consecutive, ending yesterday). */
  days: number;
  from: string;
  to: string;
  averageKcal: number;
  /** Average goal of those days (exercise included). */
  averageGoalKcal: number;
  /** averageKcal − averageGoalKcal (positive = over the goal). */
  differenceKcal: number;
  /** Latest weight logged since the plan was created, or the plan's start weight. */
  currentWeightKg: number;
  weightSource: "log" | "plan";
  /** kg down since the plan started (only with a logged weight, never negative). */
  lostKg: number | null;
  targetWeightKg: number;
}

export interface ProgressEstimate {
  /** Estimated daily deficit at the current pace. */
  dailyDeficit: number;
  weeklyLossKg: number;
  remainingKg: number;
  /** Days left to the target weight at the current pace. */
  daysLeft: number;
  /** Days left eating exactly the goal (null if the goal has no deficit now). */
  planDaysLeft: number | null;
  /** Approximate arrival (only the month is shown). */
  arrivalDate: string;
}

export type Progress =
  | { kind: "noPlan" }
  /** Fewer than PROGRESS_MIN_DAYS consecutive days logged up to yesterday. */
  | { kind: "needDays"; days: number; required: number }
  | (ProgressBase & {
      kind: "unhealthy";
      reasons: UnhealthyReason[];
      minKcal: number;
      maxDeficit: number;
      dailyDeficit: number;
    })
  | (ProgressBase & { kind: "reached" })
  | (ProgressBase & { kind: "maintenance"; band: "steady" | "above" | "below" })
  | (ProgressBase & ProgressEstimate & { kind: "ahead"; daysSaved: number })
  | (ProgressBase & ProgressEstimate & { kind: "onTrack" })
  | (ProgressBase & ProgressEstimate & { kind: "behind"; extraDays: number })
  | (ProgressBase & { kind: "stalled"; dailyDeficit: number });

export interface ProgressInput {
  /** Diary entries (any range: only the days before today are used). */
  entries: DiaryEntry[];
  activityLogs: ActivityLog[];
  goals: NutritionGoalsInput | null;
  /** null when the weight logs could not be loaded (offline). */
  weightLogs: WeightLog[] | null;
  today: string;
}

/** Consecutive logged days ending yesterday, newest first, at most `max`. */
export function consecutiveLoggedDays(
  entries: DiaryEntry[],
  today: string,
  max = PROGRESS_MAX_DAYS,
): string[] {
  const logged = new Set(
    entries.filter((entry) => !entry.deletedAt && entry.entryDate < today).map((e) => e.entryDate),
  );
  const days: string[] = [];
  let date = addDays(today, -1);
  while (days.length < max && logged.has(date)) {
    days.push(date);
    date = addDays(date, -1);
  }
  return days;
}

/** The latest weight logged on or after the plan's start, if any. */
function latestWeightSince(logs: WeightLog[] | null, since: string, today: string) {
  if (!logs) {
    return null;
  }
  return (
    logs
      .filter((log) => log.recordedAt >= since && log.recordedAt <= today)
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0] ?? null
  );
}

/**
 * kg lost per week from the weight logs of the last 4 weeks since the plan
 * (least squares), or null without at least 2 logs spanning 2 weeks.
 */
export function weeklyWeightTrend(
  logs: WeightLog[] | null,
  plan: WeightPlan,
  today: string,
): number | null {
  if (!logs) {
    return null;
  }
  const windowStart = addDays(today, -(WEIGHT_TREND_WINDOW_DAYS - 1));
  const from = windowStart > plan.createdOn ? windowStart : plan.createdOn;
  const points = logs
    .filter((log) => log.recordedAt >= from && log.recordedAt <= today)
    .map((log) => ({ x: daysBetween(from, log.recordedAt), y: log.weightKg }));
  if (points.length < 2) {
    return null;
  }
  const xs = points.map((point) => point.x);
  if (Math.max(...xs) - Math.min(...xs) < WEIGHT_TREND_MIN_SPAN_DAYS) {
    return null;
  }
  const meanX = xs.reduce((sum, x) => sum + x, 0) / points.length;
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / points.length;
  let numerator = 0;
  let denominator = 0;
  for (const point of points) {
    numerator += (point.x - meanX) * (point.y - meanY);
    denominator += (point.x - meanX) ** 2;
  }
  // Slope in kg/day; a loss is a negative slope.
  return (-numerator / denominator) * 7;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

export function buildProgress({
  entries,
  activityLogs,
  goals,
  weightLogs,
  today,
}: ProgressInput): Progress {
  const plan = goals?.plan ?? null;
  if (!plan) {
    return { kind: "noPlan" };
  }

  const days = consecutiveLoggedDays(entries, today);
  if (days.length < PROGRESS_MIN_DAYS) {
    return { kind: "needDays", days: days.length, required: PROGRESS_MIN_DAYS };
  }

  const daySet = new Set(days);
  const intakeByDay = new Map<string, number>();
  for (const entry of entries) {
    if (!entry.deletedAt && daySet.has(entry.entryDate)) {
      intakeByDay.set(entry.entryDate, (intakeByDay.get(entry.entryDate) ?? 0) + entry.kcal);
    }
  }
  const baseGoal = goalKcal(goals);
  let intakeSum = 0;
  let goalSum = 0;
  for (const date of days) {
    intakeSum += intakeByDay.get(date) ?? 0;
    goalSum += dailyGoalsFor(goals, burnedCalories(logsOfDay(activityLogs, date))).kcal;
  }
  const averageKcal = intakeSum / days.length;
  const averageGoalKcal = goalSum / days.length;
  // Exercise kcal added to the goal: counted as expenditure.
  const averageExercise = averageGoalKcal - baseGoal;

  const latest = latestWeightSince(weightLogs, plan.createdOn, today);
  const currentWeightKg = latest?.weightKg ?? plan.startWeightKg;
  const base: ProgressBase = {
    days: days.length,
    from: days[days.length - 1],
    to: days[0],
    averageKcal,
    averageGoalKcal,
    differenceKcal: averageKcal - averageGoalKcal,
    currentWeightKg,
    weightSource: latest ? "log" : "plan",
    lostKg: latest ? Math.max(0, round1(plan.startWeightKg - latest.weightKg)) : null,
    targetWeightKg: plan.targetWeightKg,
  };

  const tdee = totalDailyExpenditure({ ...plan, startWeightKg: currentWeightKg });
  const expenditure = tdee + averageExercise;
  const dailyDeficit = expenditure - averageKcal;
  const weeklyLossKg = (dailyDeficit * 7) / KCAL_PER_KG;
  const tolerance = averageGoalKcal * ON_TRACK_TOLERANCE;

  // Health first. Eating the goal (± 5 %) already passed the plan's limits;
  // clearly under it, the same limits apply again.
  const reasons: UnhealthyReason[] = [];
  const minKcal = minimumKcal(plan.sex);
  const maxDeficit = maximumDeficit(expenditure);
  if (base.differenceKcal < -tolerance) {
    if (averageKcal < minKcal) {
      reasons.push("minKcal");
    }
    if (dailyDeficit > maxDeficit) {
      reasons.push("deficit");
    }
    if (weeklyLossKg > currentWeightKg * MAX_WEEKLY_SHARE) {
      reasons.push("speed");
    }
  }
  const trend = weeklyWeightTrend(weightLogs, plan, today);
  if (trend !== null && trend > currentWeightKg * MAX_WEEKLY_SHARE) {
    reasons.push("weightTrend");
  }
  if (reasons.length > 0) {
    return { ...base, kind: "unhealthy", reasons, minKcal, maxDeficit, dailyDeficit };
  }

  if (plan.zone === "maintenance") {
    const band =
      Math.abs(base.differenceKcal) <= tolerance
        ? "steady"
        : base.differenceKcal > 0
          ? "above"
          : "below";
    return { ...base, kind: "maintenance", band };
  }

  const remainingKg = round1(currentWeightKg - plan.targetWeightKg);
  if (latest && remainingKg <= 0) {
    return { ...base, kind: "reached" };
  }

  const remainingKcal = Math.max(remainingKg, 0) * KCAL_PER_KG;
  const daysLeft = dailyDeficit > 0 ? Math.ceil(remainingKcal / dailyDeficit) : Infinity;
  if (!(dailyDeficit > 0) || daysLeft > MAX_ESTIMATE_DAYS) {
    return { ...base, kind: "stalled", dailyDeficit };
  }
  const planDeficit = tdee - baseGoal;
  const planDaysLeft = planDeficit > 0 ? Math.ceil(remainingKcal / planDeficit) : null;
  const estimate: ProgressEstimate = {
    dailyDeficit,
    weeklyLossKg,
    remainingKg,
    daysLeft,
    planDaysLeft,
    arrivalDate: addDays(today, daysLeft),
  };

  if (Math.abs(base.differenceKcal) <= tolerance) {
    return { ...base, ...estimate, kind: "onTrack" };
  }
  if (base.differenceKcal < 0) {
    const daysSaved = planDaysLeft === null ? 0 : Math.max(0, planDaysLeft - daysLeft);
    return { ...base, ...estimate, kind: "ahead", daysSaved };
  }
  const extraDays = planDaysLeft === null ? 0 : Math.max(0, daysLeft - planDaysLeft);
  return { ...base, ...estimate, kind: "behind", extraDays };
}

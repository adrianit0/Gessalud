/**
 * Weight plan (It-13): the daily kcal goal comes from a short questionnaire
 * (age, biological sex, height, current and target weight, weeks and daily
 * activity) and three independent safety limits. Health comes first: the
 * requested time frame never overrides a limit, and no confirmation can skip
 * one. When a time frame is not allowed, the plan proposes the shortest one
 * that passes every limit.
 *
 * 1. BMR (Mifflin-St Jeor): 10·kg + 6,25·cm − 5·years + 5 (male) / − 161 (female).
 * 2. TDEE = BMR × activity factor. The activity is the daily life and work
 *    only: sport is logged apart and added to the day's goal (It-9/It-12).
 * 3. Daily deficit = kg to lose × 7700 / days; goal = TDEE − deficit.
 * 4. Limits (all must pass):
 *    - speed: ≤ 0,5 % of the current weight a week, fine; 0,5–1 %, allowed
 *      with a warning; > 1 %, blocked;
 *    - minimum intake: 1500 kcal (male) / 1200 kcal (female), never < 800;
 *    - maximum deficit: min(750 kcal, 20 % of the TDEE).
 *
 * These are conservative design limits of the app, not medical thresholds;
 * the result is an estimate (constitution §4, ADR-008).
 */

export type BiologicalSex = "male" | "female";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "high" | "veryHigh";

export interface ActivityOption {
  value: ActivityLevel;
  label: string;
  factor: number;
  description: string;
}

/** Daily life and work, without sport (sport is logged in Actividad). */
export const ACTIVITY_OPTIONS: ActivityOption[] = [
  {
    value: "sedentary",
    label: "Sedentario",
    factor: 1.2,
    description: "Trabajo sentado y poco movimiento en el día a día.",
  },
  {
    value: "light",
    label: "Ligero",
    factor: 1.375,
    description: "Pasas parte del día de pie o caminando (recados, tareas de casa).",
  },
  {
    value: "moderate",
    label: "Moderado",
    factor: 1.55,
    description: "De pie y en movimiento casi toda la jornada (comercio, hostelería, sanidad).",
  },
  {
    value: "high",
    label: "Alto",
    factor: 1.725,
    description: "Trabajo físico: cargar peso, reparto a pie, obra.",
  },
  {
    value: "veryHigh",
    label: "Muy alto",
    factor: 1.9,
    description: "Trabajo físico muy duro durante toda la jornada.",
  },
];

export const KCAL_PER_KG = 7700;
export const MIN_KCAL: Record<BiologicalSex, number> = { male: 1500, female: 1200 };
export const ABSOLUTE_MIN_KCAL = 800;
export const MAX_DEFICIT_KCAL = 750;
export const MAX_DEFICIT_SHARE = 0.2;
/** Weekly loss as a share of the current weight. */
export const HEALTHY_WEEKLY_SHARE = 0.005;
export const MAX_WEEKLY_SHARE = 0.01;
export const MIN_TARGET_BMI = 18.5;

/** Accepted ranges of the questionnaire (adults only). */
export const PLAN_LIMITS = {
  age: { min: 18, max: 80 },
  heightCm: { min: 120, max: 230 },
  weightKg: { min: 35, max: 300 },
  weeks: { min: 1, max: 260 },
} as const;

/** Floating-point slack for limit comparisons. */
const EPSILON = 1e-9;

export interface WeightPlanInput {
  age: number;
  sex: BiologicalSex;
  heightCm: number;
  startWeightKg: number;
  targetWeightKg: number;
  weeks: number;
  activity: ActivityLevel;
}

/** "maintenance": same weight; "healthy": ≤ 0,5 %/week; "caution": 0,5–1 %/week. */
export type PlanZone = "maintenance" | "healthy" | "caution";

/** A saved plan: what the user answered and what was calculated that day. */
export interface WeightPlan extends WeightPlanInput {
  /** YYYY-MM-DD the plan was created. */
  createdOn: string;
  bmr: number;
  tdee: number;
  dailyDeficit: number;
  targetKcal: number;
  weeklyLossKg: number;
  /** % of the starting weight per week (0,47 = 0,47 %). */
  weeklyLossPercent: number;
  zone: PlanZone;
}

export interface PlanNumbers {
  bmr: number;
  tdee: number;
  lossKg: number;
  dailyDeficit: number;
  maxDeficit: number;
  /** TDEE − deficit, rounded to whole kcal. */
  targetKcal: number;
  minKcal: number;
  weeklyLossKg: number;
  weeklyLossPercent: number;
}

/** Which limit a time frame breaks. */
export type PlanLimit = "speed" | "deficit" | "minKcal";

export type PlanAssessment =
  /** Gaining weight is not offered. */
  | { status: "gain" }
  /** The target weight is under BMI 18,5 for that height. */
  | { status: "targetBmi"; minTargetWeightKg: number }
  /** Even maintenance (or any deficit) would go under the minimum intake. */
  | { status: "noRoom"; tdee: number; minKcal: number }
  /** The time frame breaks a limit: the shortest allowed one is proposed. */
  | {
      status: "blocked";
      numbers: PlanNumbers;
      limits: PlanLimit[];
      minWeeks: number;
      recommendedWeeks: number;
    }
  /** Allowed. `recommendedWeeks` is set in the caution zone. */
  | { status: "ok"; numbers: PlanNumbers; zone: PlanZone; recommendedWeeks: number | null };

export function activityFactor(activity: ActivityLevel): number {
  return ACTIVITY_OPTIONS.find((option) => option.value === activity)?.factor ?? 1.2;
}

/** Basal metabolic rate (Mifflin-St Jeor), kcal/day. */
export function basalMetabolicRate(
  input: Pick<WeightPlanInput, "sex" | "startWeightKg" | "heightCm" | "age">,
): number {
  const base = 10 * input.startWeightKg + 6.25 * input.heightCm - 5 * input.age;
  return base + (input.sex === "male" ? 5 : -161);
}

/** Total daily energy expenditure without sport, kcal/day. */
export function totalDailyExpenditure(input: WeightPlanInput): number {
  return basalMetabolicRate(input) * activityFactor(input.activity);
}

/** The configured minimum intake, never under the absolute floor. */
export function minimumKcal(sex: BiologicalSex): number {
  return Math.max(MIN_KCAL[sex], ABSOLUTE_MIN_KCAL);
}

/** Largest daily deficit allowed for a TDEE. */
export function maximumDeficit(tdee: number): number {
  return Math.min(MAX_DEFICIT_KCAL, tdee * MAX_DEFICIT_SHARE);
}

/** Lowest weight (1 decimal, rounded up) with a BMI of at least 18,5. */
export function minimumTargetWeight(heightCm: number): number {
  const meters = heightCm / 100;
  return Math.ceil(MIN_TARGET_BMI * meters * meters * 10 - EPSILON) / 10;
}

const ceilWeeks = (weeks: number) => Math.max(1, Math.ceil(weeks - EPSILON));

/**
 * Shortest whole number of weeks that passes every limit: the most
 * restrictive of speed (≤ 1 %/week), maximum deficit and minimum intake.
 * Null when no deficit is possible without going under the minimum.
 */
export function minimumWeeks(input: WeightPlanInput): number | null {
  const lossKg = input.startWeightKg - input.targetWeightKg;
  const tdee = totalDailyExpenditure(input);
  const room = Math.min(maximumDeficit(tdee), tdee - minimumKcal(input.sex));
  if (!(room > 0)) {
    return null;
  }
  const bySpeed = lossKg / (input.startWeightKg * MAX_WEEKLY_SHARE);
  const byDeficit = (lossKg * KCAL_PER_KG) / room / 7;
  return ceilWeeks(Math.max(bySpeed, byDeficit));
}

/** Weeks for the healthy zone (≤ 0,5 %/week), never shorter than the minimum. */
export function recommendedWeeks(input: WeightPlanInput, minWeeks: number): number {
  const lossKg = input.startWeightKg - input.targetWeightKg;
  return Math.max(minWeeks, ceilWeeks(lossKg / (input.startWeightKg * HEALTHY_WEEKLY_SHARE)));
}

/** Checks a questionnaire against every rule, in order. */
export function assessPlan(input: WeightPlanInput): PlanAssessment {
  const lossKg = Math.round((input.startWeightKg - input.targetWeightKg) * 10) / 10;
  if (lossKg < 0) {
    return { status: "gain" };
  }
  const minTargetWeightKg = minimumTargetWeight(input.heightCm);
  if (input.targetWeightKg < minTargetWeightKg - EPSILON) {
    return { status: "targetBmi", minTargetWeightKg };
  }

  const bmr = basalMetabolicRate(input);
  const tdee = totalDailyExpenditure(input);
  const minKcal = minimumKcal(input.sex);
  const maxDeficit = maximumDeficit(tdee);

  if (lossKg === 0) {
    if (Math.round(tdee) < minKcal) {
      return { status: "noRoom", tdee: Math.round(tdee), minKcal };
    }
    return {
      status: "ok",
      zone: "maintenance",
      recommendedWeeks: null,
      numbers: {
        bmr,
        tdee,
        lossKg: 0,
        dailyDeficit: 0,
        maxDeficit,
        targetKcal: Math.round(tdee),
        minKcal,
        weeklyLossKg: 0,
        weeklyLossPercent: 0,
      },
    };
  }

  const minWeeks = minimumWeeks(input);
  if (minWeeks === null) {
    return { status: "noRoom", tdee: Math.round(tdee), minKcal };
  }

  const days = input.weeks * 7;
  const dailyDeficit = (lossKg * KCAL_PER_KG) / days;
  const weeklyLossKg = lossKg / input.weeks;
  const weeklyShare = weeklyLossKg / input.startWeightKg;
  const numbers: PlanNumbers = {
    bmr,
    tdee,
    lossKg,
    dailyDeficit,
    maxDeficit,
    targetKcal: Math.round(tdee - dailyDeficit),
    minKcal,
    weeklyLossKg,
    weeklyLossPercent: weeklyShare * 100,
  };

  const limits: PlanLimit[] = [];
  if (weeklyShare > MAX_WEEKLY_SHARE + EPSILON) {
    limits.push("speed");
  }
  if (dailyDeficit > maxDeficit + EPSILON) {
    limits.push("deficit");
  }
  if (tdee - dailyDeficit < minKcal - EPSILON) {
    limits.push("minKcal");
  }
  const recommended = recommendedWeeks(input, minWeeks);
  if (limits.length > 0) {
    return { status: "blocked", numbers, limits, minWeeks, recommendedWeeks: recommended };
  }
  if (weeklyShare > HEALTHY_WEEKLY_SHARE + EPSILON) {
    return { status: "ok", numbers, zone: "caution", recommendedWeeks: recommended };
  }
  return { status: "ok", numbers, zone: "healthy", recommendedWeeks: null };
}

const round1 = (value: number) => Math.round(value * 10) / 10;
const round2 = (value: number) => Math.round(value * 100) / 100;

/** The plan to save, or null if the questionnaire does not pass every rule. */
export function buildPlan(input: WeightPlanInput, createdOn: string): WeightPlan | null {
  const assessment = assessPlan(input);
  if (assessment.status !== "ok") {
    return null;
  }
  const { numbers, zone } = assessment;
  return {
    ...input,
    createdOn,
    bmr: Math.round(numbers.bmr),
    tdee: Math.round(numbers.tdee),
    dailyDeficit: Math.round(numbers.dailyDeficit),
    targetKcal: numbers.targetKcal,
    weeklyLossKg: round2(numbers.weeklyLossKg),
    weeklyLossPercent: round2(numbers.weeklyLossPercent),
    zone,
    targetWeightKg: round1(input.targetWeightKg),
    startWeightKg: round1(input.startWeightKg),
  };
}

const sexes: BiologicalSex[] = ["male", "female"];
const activities = ACTIVITY_OPTIONS.map((option) => option.value);

/**
 * A saved plan read back from storage (jsonb synced from the server). It is
 * checked again against the rules: anything malformed or no longer allowed
 * is dropped (null), so the diary never uses an unsafe goal.
 */
export function parseWeightPlan(value: unknown): WeightPlan | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const raw = value as Record<string, unknown>;
  const sex = sexes.find((item) => item === raw.sex);
  const activity = activities.find((item) => item === raw.activity);
  const numbers = [raw.age, raw.heightCm, raw.startWeightKg, raw.targetWeightKg, raw.weeks].map(
    Number,
  );
  if (!sex || !activity || numbers.some((number) => !Number.isFinite(number))) {
    return null;
  }
  if (typeof raw.createdOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw.createdOn)) {
    return null;
  }
  const [age, heightCm, startWeightKg, targetWeightKg, weeks] = numbers;
  const input: WeightPlanInput = {
    age,
    sex,
    heightCm,
    startWeightKg,
    targetWeightKg,
    weeks,
    activity,
  };
  if (!isWithinLimits(input)) {
    return null;
  }
  return buildPlan(input, raw.createdOn);
}

/** True when every answer is inside the accepted ranges. */
export function isWithinLimits(input: WeightPlanInput): boolean {
  const within = (value: number, range: { min: number; max: number }) =>
    value >= range.min && value <= range.max;
  return (
    within(input.age, PLAN_LIMITS.age) &&
    Number.isInteger(input.age) &&
    within(input.heightCm, PLAN_LIMITS.heightCm) &&
    within(input.startWeightKg, PLAN_LIMITS.weightKg) &&
    within(input.targetWeightKg, PLAN_LIMITS.weightKg) &&
    within(input.weeks, PLAN_LIMITS.weeks) &&
    Number.isInteger(input.weeks)
  );
}

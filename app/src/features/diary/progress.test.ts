import { describe, expect, it } from "vitest";
import type { ActivityLog } from "@/features/activity/api";
import {
  DEFAULT_NUTRITION_GOALS,
  withPlan,
  type NutritionGoalsInput,
} from "@/features/diary/goals";
import { progressMessage, timeLeftText } from "@/features/diary/progress-messages";
import {
  buildProgress,
  consecutiveLoggedDays,
  weeklyWeightTrend,
  type Progress,
} from "@/features/diary/progress";
import type { DiaryEntry } from "@/features/diary/schemas";
import { buildPlan, type WeightPlan, type WeightPlanInput } from "@/features/diary/weight-plan";
import type { WeightLog } from "@/features/weight/api";
import { addDays } from "@/lib/dates";

const TODAY = "2026-12-19";

let counter = 0;
function entry(entryDate: string, kcal: number, extra: Partial<DiaryEntry> = {}): DiaryEntry {
  counter += 1;
  return {
    id: `e${counter}`,
    entryDate,
    meal: "lunch",
    foodId: null,
    recipeId: null,
    name: "Comida",
    quantity: null,
    unit: null,
    servings: null,
    kcal,
    fat: null,
    satFat: null,
    carbs: null,
    sugar: null,
    fiber: null,
    protein: null,
    salt: null,
    entryTime: null,
    note: null,
    source: "manual",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    deletedAt: null,
    syncedAt: null,
    ...extra,
  };
}

/** One entry of `kcal` on each of the `days` days before today. */
function daysOf(kcal: number, days = 14): DiaryEntry[] {
  return Array.from({ length: days }, (_, index) => entry(addDays(TODAY, -(index + 1)), kcal));
}

function weight(recordedAt: string, weightKg: number): WeightLog {
  return { id: `w-${recordedAt}`, recordedAt, weightKg, note: null };
}

// Fictitious example of the spec: 90 → 80 kg in 30 weeks, TDEE 2914, goal 2547.
const input: WeightPlanInput = {
  age: 30,
  sex: "male",
  heightCm: 180,
  startWeightKg: 90,
  targetWeightKg: 80,
  weeks: 30,
  activity: "moderate",
};
const plan = buildPlan(input, "2026-12-01") as WeightPlan;
const goals: NutritionGoalsInput = withPlan(DEFAULT_NUTRITION_GOALS, plan);

function progressOf(
  entries: DiaryEntry[],
  options: {
    weightLogs?: WeightLog[] | null;
    activityLogs?: ActivityLog[];
    g?: NutritionGoalsInput | null;
  } = {},
): Progress {
  return buildProgress({
    entries,
    activityLogs: options.activityLogs ?? [],
    goals: options.g === undefined ? goals : options.g,
    weightLogs: options.weightLogs === undefined ? [] : options.weightLogs,
    today: TODAY,
  });
}

describe("consecutiveLoggedDays", () => {
  it("counts back from yesterday, without today, deleted entries or gaps", () => {
    const entries = [
      entry(TODAY, 500),
      entry("2026-12-18", 500),
      entry("2026-12-17", 500),
      entry("2026-12-16", 500, { deletedAt: "2026-12-16T10:00:00.000Z" }),
      entry("2026-12-15", 500),
    ];
    expect(consecutiveLoggedDays(entries, TODAY)).toEqual(["2026-12-18", "2026-12-17"]);
  });

  it("is empty when yesterday is empty and stops at 14 days", () => {
    expect(consecutiveLoggedDays([entry("2026-12-17", 500)], TODAY)).toEqual([]);
    expect(consecutiveLoggedDays(daysOf(2000, 30), TODAY)).toHaveLength(14);
  });
});

describe("buildProgress", () => {
  it("asks for a plan first", () => {
    expect(progressOf(daysOf(2500), { g: null })).toEqual({ kind: "noPlan" });
    expect(progressOf(daysOf(2500), { g: DEFAULT_NUTRITION_GOALS })).toEqual({ kind: "noPlan" });
  });

  it("needs 7 consecutive days before today", () => {
    expect(progressOf(daysOf(2547, 6))).toEqual({ kind: "needDays", days: 6, required: 7 });
    // Today alone never counts.
    expect(progressOf([entry(TODAY, 2547)])).toMatchObject({ kind: "needDays", days: 0 });
    expect(progressOf(daysOf(2547, 7))).toMatchObject({ kind: "onTrack", days: 7 });
  });

  it("leaves today out of the average", () => {
    const progress = progressOf([...daysOf(2547), entry(TODAY, 300)]);
    expect(progress).toMatchObject({ kind: "onTrack", averageKcal: 2547, days: 14 });
  });

  it("is on track eating the goal (± 5 %)", () => {
    const progress = progressOf(daysOf(2600));
    expect(progress).toMatchObject({
      kind: "onTrack",
      from: "2026-12-05",
      to: "2026-12-18",
      averageGoalKcal: 2547,
      weightSource: "plan",
      lostKg: null,
      remainingKg: 10,
    });
    if (progress.kind === "onTrack") {
      // 10 kg × 7700 / (2914 − 2600)
      expect(progress.daysLeft).toBe(Math.ceil(77000 / (plan.tdee - 2600)));
      expect(progress.planDaysLeft).toBe(Math.ceil(77000 / (plan.tdee - 2547)));
    }
  });

  it("counts the days saved when it goes better than planned", () => {
    const progress = progressOf(daysOf(2347));
    expect(progress.kind).toBe("ahead");
    if (progress.kind === "ahead") {
      expect(progress.dailyDeficit).toBeCloseTo(plan.tdee - 2347, 0);
      expect(progress.daysLeft).toBe(136);
      expect(progress.planDaysLeft).toBe(210);
      expect(progress.daysSaved).toBe(74);
      expect(progress.arrivalDate).toBe(addDays(TODAY, 136));
    }
  });

  it("counts the extra days when it goes slower", () => {
    const progress = progressOf(daysOf(2747));
    expect(progress.kind).toBe("behind");
    if (progress.kind === "behind") {
      expect(progress.daysLeft).toBe(462);
      expect(progress.extraDays).toBe(462 - 210);
    }
  });

  it("is stalled when the intake leaves no deficit (or more than 2 years)", () => {
    expect(progressOf(daysOf(3000))).toMatchObject({ kind: "stalled", differenceKcal: 453 });
    expect(progressOf(daysOf(2820)).kind).toBe("stalled");
  });

  it("gives no estimate when the intake breaks a limit of the plan", () => {
    const deficit = progressOf(daysOf(2200));
    expect(deficit).toMatchObject({ kind: "unhealthy", reasons: ["deficit"] });
    const low = progressOf(daysOf(1400));
    expect(low).toMatchObject({ kind: "unhealthy", reasons: ["minKcal", "deficit", "speed"] });
    expect("daysLeft" in low).toBe(false);
  });

  it("warns when the weight logs drop faster than 1 % a week", () => {
    const weightLogs = [weight("2026-12-01", 90), weight("2026-12-10", 88.5), weight(TODAY, 87)];
    expect(progressOf(daysOf(2547), { weightLogs })).toMatchObject({
      kind: "unhealthy",
      reasons: ["weightTrend"],
    });
  });

  it("uses the latest weight since the plan: lower expenditure and kg lost", () => {
    const weightLogs = [
      weight("2026-11-20", 95),
      weight("2026-12-03", 89),
      weight("2026-12-17", 88),
    ];
    const progress = progressOf(daysOf(2547), { weightLogs });
    expect(progress).toMatchObject({
      kind: "onTrack",
      currentWeightKg: 88,
      weightSource: "log",
      lostKg: 2,
      remainingKg: 8,
    });
    if (progress.kind === "onTrack") {
      // TDEE with 88 kg: (880 + 1125 − 150 + 5) × 1,55 = 2883
      expect(progress.dailyDeficit).toBeCloseTo(2883 - 2547, 5);
    }
  });

  it("ignores weights older than the plan and works without them (offline)", () => {
    expect(progressOf(daysOf(2547), { weightLogs: [weight("2026-11-20", 95)] })).toMatchObject({
      currentWeightKg: 90,
      weightSource: "plan",
    });
    expect(progressOf(daysOf(2547), { weightLogs: null })).toMatchObject({
      kind: "onTrack",
      weightSource: "plan",
    });
  });

  it("celebrates reaching the target weight", () => {
    const weightLogs = [weight("2026-12-18", 79.9)];
    expect(progressOf(daysOf(2547), { weightLogs })).toMatchObject({ kind: "reached" });
  });

  it("adds the exercise kcal of the goal to the expenditure", () => {
    const activityLogs = daysOf(0).map(
      (day, index) =>
        ({
          id: `a${index}`,
          activityTypeId: "t1",
          performedAt: new Date(`${day.entryDate}T18:00:00`).toISOString(),
          calories: 300,
          deletedAt: null,
        }) as unknown as ActivityLog,
    );
    // 2847 eaten = goal 2547 + 300 of exercise: on track.
    const progress = progressOf(daysOf(2847), { activityLogs });
    expect(progress).toMatchObject({ kind: "onTrack", averageGoalKcal: 2847 });
  });

  it("reports maintenance plans without a countdown", () => {
    const maintenancePlan = buildPlan({ ...input, targetWeightKg: 90 }, "2026-12-01") as WeightPlan;
    const g = withPlan(DEFAULT_NUTRITION_GOALS, maintenancePlan);
    expect(progressOf(daysOf(maintenancePlan.targetKcal), { g })).toMatchObject({
      kind: "maintenance",
      band: "steady",
    });
    expect(progressOf(daysOf(maintenancePlan.targetKcal + 400), { g })).toMatchObject({
      kind: "maintenance",
      band: "above",
    });
  });
});

describe("weeklyWeightTrend", () => {
  it("needs two logs spanning two weeks", () => {
    expect(
      weeklyWeightTrend([weight("2026-12-10", 89), weight(TODAY, 88)], plan, TODAY),
    ).toBeNull();
    expect(weeklyWeightTrend(null, plan, TODAY)).toBeNull();
    const trend = weeklyWeightTrend([weight("2026-12-05", 89), weight(TODAY, 88)], plan, TODAY);
    expect(trend).toBeCloseTo(0.5, 5);
  });
});

describe("progressMessage", () => {
  it("congratulates and counts the days saved", () => {
    const message = progressMessage(progressOf(daysOf(2347)));
    expect(message.tone).toBe("success");
    expect(message.title).toBe("¡Enhorabuena! Vas mejor de lo previsto");
    expect(message.paragraphs.join(" ")).toContain(
      "74 días antes que siguiendo el plan al pie de la letra",
    );
    expect(message.note).toContain("peso de inicio del plan (90 kg)");
    expect(message.action).toEqual({ href: "/health", label: "Registrar mi peso" });
  });

  it("congratulates following the plan, with the kg already lost", () => {
    const message = progressMessage(
      progressOf(daysOf(2547), { weightLogs: [weight("2026-12-17", 86)] }),
    );
    expect(message.title).toBe("¡Vas según el plan!");
    expect(message.paragraphs[0]).toBe("Ya llevas 4 kg menos desde que empezaste el plan.");
    expect(message.action).toBeNull();
  });

  it("encourages lowering the kcal a little without blaming", () => {
    const behind = progressMessage(progressOf(daysOf(2747)));
    expect(behind.title).toBe("Vas por buen camino, aunque algo más despacio");
    expect(behind.paragraphs.join(" ")).toContain("Recortar unas 200 kcal al día");
    const stalled = progressMessage(progressOf(daysOf(3000)));
    expect(stalled.tone).toBe("warning");
    expect(stalled.paragraphs.join(" ")).toContain("unas 200 kcal al día");
    expect(stalled.paragraphs.join(" ")).toContain("un mal tramo no borra");
  });

  it("is direct about an unhealthy intake and gives no estimate", () => {
    const message = progressMessage(progressOf(daysOf(700)));
    expect(message.tone).toBe("danger");
    expect(message.title).toBe("Tu ingesta está muy por debajo de lo saludable");
    const text = message.paragraphs.join(" ");
    expect(text).toContain("falten comidas por registrar");
    expect(text).toContain("por debajo del mínimo saludable de 1.500 kcal");
    expect(text).toContain("no te damos estimaciones");
    expect(text).toContain("dietista-nutricionista");
    expect(text).not.toContain("semanas");
    expect(message.note).toBeNull();
  });

  it("asks for more days", () => {
    expect(progressMessage(progressOf(daysOf(2547, 5))).paragraphs[1]).toBe(
      "Llevas 5 días: te faltan 2 días. ¡Sigue registrando!",
    );
    expect(progressMessage(progressOf([])).paragraphs[1]).toContain("Ayer no tiene registros");
  });

  it("shows weeks and the month, never an exact date", () => {
    expect(timeLeftText({ daysLeft: 136, arrivalDate: "2027-05-04" })).toBe(
      "unas 19 semanas (hacia mayo de 2027)",
    );
    expect(timeLeftText({ daysLeft: 1, arrivalDate: "2026-12-20" })).toBe(
      "1 día (hacia diciembre de 2026)",
    );
  });
});

import { describe, expect, it } from "vitest";
import {
  assessPlan,
  basalMetabolicRate,
  buildPlan,
  minimumTargetWeight,
  minimumWeeks,
  parseWeightPlan,
  totalDailyExpenditure,
  type ActivityLevel,
  type BiologicalSex,
  type WeightPlanInput,
} from "@/features/diary/weight-plan";

/** Fictitious profile of the specification: male, 30 years, 180 cm, 90 kg, moderate. */
const base: WeightPlanInput = {
  age: 30,
  sex: "male",
  heightCm: 180,
  startWeightKg: 90,
  targetWeightKg: 80,
  weeks: 30,
  activity: "moderate",
};

describe("energy expenditure", () => {
  it("applies Mifflin-St Jeor and the activity factor", () => {
    expect(basalMetabolicRate(base)).toBe(1880);
    expect(basalMetabolicRate({ ...base, sex: "female" })).toBe(1714);
    expect(totalDailyExpenditure(base)).toBeCloseTo(2914, 6);
    expect(totalDailyExpenditure({ ...base, activity: "sedentary" })).toBeCloseTo(2256, 6);
  });
});

describe("assessPlan", () => {
  it("allows a gradual plan without warning (≤ 0,5 %/week)", () => {
    const result = assessPlan(base);
    expect(result).toMatchObject({ status: "ok", zone: "healthy", recommendedWeeks: null });
    if (result.status !== "ok") throw new Error();
    // 10 kg × 7700 / 210 days = 366,7 kcal; 2914 − 366,7 = 2547.
    expect(result.numbers.dailyDeficit).toBeCloseTo(366.67, 1);
    expect(result.numbers.targetKcal).toBe(2547);
    expect(result.numbers.weeklyLossPercent).toBeCloseTo(0.37, 2);
  });

  it("warns between 0,5 and 1 %/week and suggests the healthy time frame", () => {
    // ~150 days of the specification: 0,48 kg/week is 0,53 % of 90 kg.
    const result = assessPlan({ ...base, weeks: 21 });
    expect(result).toMatchObject({ status: "ok", zone: "caution", recommendedWeeks: 23 });
    if (result.status !== "ok") throw new Error();
    expect(result.numbers.targetKcal).toBe(2390);
  });

  it("blocks a time frame that breaks the limits and proposes the shortest allowed", () => {
    // Specification: 90 → 75 kg in ~60 days.
    const result = assessPlan({ ...base, targetWeightKg: 75, weeks: 9 });
    expect(result).toMatchObject({
      status: "blocked",
      limits: ["speed", "deficit", "minKcal"],
      // Deficit ≤ min(750, 20 % × 2914 = 582,8) → 15 × 7700 / 582,8 / 7 = 28,3 weeks.
      minWeeks: 29,
      // 0,5 % of 90 kg = 0,45 kg/week → 33,3 weeks.
      recommendedWeeks: 34,
    });
    expect(assessPlan({ ...base, targetWeightKg: 75, weeks: 29 }).status).toBe("ok");
  });

  it("blocks on the minimum intake alone", () => {
    // Female, sedentary: TDEE 1484; minimum 1200 → only 284 kcal of deficit.
    const input: WeightPlanInput = {
      age: 50,
      sex: "female",
      heightCm: 160,
      startWeightKg: 70,
      targetWeightKg: 65,
      weeks: 12,
      activity: "sedentary",
    };
    const result = assessPlan(input);
    expect(result).toMatchObject({ status: "blocked", limits: ["deficit", "minKcal"] });
    if (result.status !== "blocked") throw new Error();
    expect(result.minWeeks).toBe(minimumWeeks(input));
    const allowed = assessPlan({ ...input, weeks: result.minWeeks });
    expect(allowed.status).toBe("ok");
    if (allowed.status !== "ok") throw new Error();
    expect(allowed.numbers.targetKcal).toBeGreaterThanOrEqual(1200);
  });

  it("keeps the weight at the TDEE and refuses to gain", () => {
    expect(assessPlan({ ...base, targetWeightKg: 90 })).toMatchObject({
      status: "ok",
      zone: "maintenance",
      numbers: { targetKcal: 2914, dailyDeficit: 0 },
    });
    expect(assessPlan({ ...base, targetWeightKg: 95 })).toEqual({ status: "gain" });
  });

  it("refuses a target weight under BMI 18,5", () => {
    expect(minimumTargetWeight(180)).toBe(60);
    expect(assessPlan({ ...base, targetWeightKg: 59.9 })).toEqual({
      status: "targetBmi",
      minTargetWeightKg: 60,
    });
    expect(assessPlan({ ...base, targetWeightKg: 60, weeks: 260 }).status).not.toBe("targetBmi");
  });

  it("has no room when even maintenance is under the minimum", () => {
    const input: WeightPlanInput = {
      age: 80,
      sex: "female",
      heightCm: 150,
      startWeightKg: 45,
      targetWeightKg: 45,
      weeks: 10,
      activity: "sedentary",
    };
    expect(assessPlan(input)).toMatchObject({ status: "noRoom", minKcal: 1200 });
  });

  it("proposes a minimum that always passes every limit, and one week less never does", () => {
    const sexes: BiologicalSex[] = ["male", "female"];
    const activities: ActivityLevel[] = ["sedentary", "light", "moderate", "high", "veryHigh"];
    for (const sex of sexes) {
      for (const activity of activities) {
        for (const start of [55, 70, 90, 120, 160]) {
          for (const loss of [1, 4, 10, 25]) {
            for (const age of [20, 45, 70]) {
              const input: WeightPlanInput = {
                age,
                sex,
                heightCm: 170,
                startWeightKg: start,
                targetWeightKg: start - loss,
                weeks: 1,
                activity,
              };
              if (start - loss < minimumTargetWeight(170)) continue;
              const min = minimumWeeks(input);
              if (min === null) {
                expect(assessPlan(input).status).toBe("noRoom");
                continue;
              }
              const ok = assessPlan({ ...input, weeks: min });
              expect(ok.status).toBe("ok");
              if (ok.status === "ok") {
                expect(ok.numbers.targetKcal).toBeGreaterThanOrEqual(sex === "male" ? 1500 : 1200);
                expect(ok.numbers.dailyDeficit).toBeLessThanOrEqual(750 + 1e-6);
                expect(ok.numbers.dailyDeficit).toBeLessThanOrEqual(ok.numbers.tdee * 0.2 + 1e-6);
                expect(ok.numbers.weeklyLossPercent).toBeLessThanOrEqual(1 + 1e-6);
              }
              if (min > 1) {
                expect(assessPlan({ ...input, weeks: min - 1 }).status).toBe("blocked");
              }
            }
          }
        }
      }
    }
  });
});

describe("saved plan", () => {
  it("builds only allowed plans and reads them back", () => {
    expect(buildPlan({ ...base, weeks: 5 }, "2026-12-16")).toBeNull();
    const plan = buildPlan(base, "2026-12-16");
    expect(plan).toMatchObject({
      createdOn: "2026-12-16",
      bmr: 1880,
      tdee: 2914,
      dailyDeficit: 367,
      targetKcal: 2547,
      weeklyLossKg: 0.33,
      zone: "healthy",
    });
    expect(parseWeightPlan(JSON.parse(JSON.stringify(plan)))).toEqual(plan);
  });

  it("drops malformed or no longer allowed plans", () => {
    expect(parseWeightPlan(null)).toBeNull();
    expect(parseWeightPlan({ ...base, createdOn: "ayer" })).toBeNull();
    expect(parseWeightPlan({ ...base, sex: "x", createdOn: "2026-12-16" })).toBeNull();
    expect(parseWeightPlan({ ...base, age: 15, createdOn: "2026-12-16" })).toBeNull();
    // A tampered plan with a too short time frame is not trusted.
    expect(parseWeightPlan({ ...base, weeks: 3, createdOn: "2026-12-16" })).toBeNull();
  });
});

describe("plan questionnaire", () => {
  const valid = {
    age: "30",
    sex: "male",
    heightCm: "180",
    startWeightKg: "90,4",
    targetWeightKg: "80",
    weeks: "30",
    activity: "moderate",
    screening: true,
  };

  it("parses the answers with comma decimals", async () => {
    const { planFormSchema } = await import("@/features/diary/weight-plan-schemas");
    const parsed = planFormSchema.safeParse(valid);
    expect(parsed.success && parsed.data).toEqual({ ...base, startWeightKg: 90.4 });
  });

  it("is only for adults, and requires the screening", async () => {
    const { planFormSchema } = await import("@/features/diary/weight-plan-schemas");
    const parsed = planFormSchema.safeParse({
      ...valid,
      age: "17",
      sex: "",
      weeks: "2,5",
      activity: "",
      screening: false,
    });
    expect(parsed.error?.issues.map((issue) => issue.path[0])).toEqual([
      "age",
      "sex",
      "weeks",
      "activity",
      "screening",
    ]);
  });
});

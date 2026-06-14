import { describe, expect, it } from "vitest";
import { foodMealCalories, recipeMealCalories } from "./calories";

describe("foodMealCalories", () => {
  it("unidades: referencia × cantidad", () => {
    expect(foodMealCalories("ud", 80, 2)).toBe(160);
  });

  it("gr/ml: referencia × cantidad / 100, redondeado", () => {
    expect(foodMealCalories("gr", 250, 150)).toBe(375);
    expect(foodMealCalories("ml", 45, 330)).toBe(149); // 148,5 → 149
  });

  it("sin calorías de referencia → null", () => {
    expect(foodMealCalories("gr", null, 100)).toBeNull();
  });
});

describe("recipeMealCalories", () => {
  it("calorías por ración × raciones, redondeado", () => {
    expect(recipeMealCalories(240, 2)).toBe(480);
    expect(recipeMealCalories(133.3, 1.5)).toBe(200); // 199,95 → 200
  });

  it("por ración desconocida → null", () => {
    expect(recipeMealCalories(null, 2)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { bmiWhoRange, calculateBmi } from "./bmi";

describe("calculateBmi", () => {
  it("calcula el IMC con un decimal", () => {
    expect(calculateBmi(70, 175)).toBe(22.9);
  });

  it("redondea a un decimal", () => {
    // 72.5 / 1.8² = 22.376... → 22.4
    expect(calculateBmi(72.5, 180)).toBe(22.4);
  });

  it("devuelve null sin altura", () => {
    expect(calculateBmi(70, null)).toBeNull();
  });

  it("devuelve null con altura cero o negativa", () => {
    expect(calculateBmi(70, 0)).toBeNull();
    expect(calculateBmi(70, -170)).toBeNull();
  });

  it("acepta los valores límite del esquema", () => {
    expect(calculateBmi(20, 280)).toBe(2.6);
    expect(calculateBmi(500, 50)).toBe(2000);
  });
});

describe("bmiWhoRange", () => {
  it("clasifica en los rangos OMS por sus límites", () => {
    expect(bmiWhoRange(18.4)).toBe("rango OMS: bajo peso");
    expect(bmiWhoRange(18.5)).toBe("rango OMS: peso normal");
    expect(bmiWhoRange(24.9)).toBe("rango OMS: peso normal");
    expect(bmiWhoRange(25)).toBe("rango OMS: sobrepeso");
    expect(bmiWhoRange(29.9)).toBe("rango OMS: sobrepeso");
    expect(bmiWhoRange(30)).toBe("rango OMS: obesidad");
  });
});

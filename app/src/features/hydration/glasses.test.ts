import { describe, expect, it } from "vitest";
import { glassesGoal, litersLabel } from "./glasses";

describe("glassesGoal", () => {
  it("redondea al alza el objetivo entre el tamaño de vaso", () => {
    expect(glassesGoal(2000, 250)).toBe(8);
    expect(glassesGoal(2000, 330)).toBe(7); // 6,06 → 7
    expect(glassesGoal(2000, 500)).toBe(4);
    expect(glassesGoal(1500, 500)).toBe(3);
  });

  it("nunca baja de 1 vaso con objetivo positivo", () => {
    expect(glassesGoal(100, 500)).toBe(1);
  });

  it("devuelve 0 con valores no positivos", () => {
    expect(glassesGoal(0, 250)).toBe(0);
    expect(glassesGoal(2000, 0)).toBe(0);
  });
});

describe("litersLabel", () => {
  it("convierte vasos a litros en es-ES", () => {
    expect(litersLabel(3, 250)).toBe("0,75 L");
    expect(litersLabel(8, 250)).toBe("2 L");
  });
});

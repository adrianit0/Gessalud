import { describe, expect, it } from "vitest";
import { profileSettingsSchema } from "./schemas";

const validInput = {
  heightCm: "175",
  initialWeightKg: "72,5",
  goals: "  mantener un peso estable  ",
  unitSystem: "metric",
};

describe("profileSettingsSchema", () => {
  it("acepta valores válidos, coma decimal incluida", () => {
    const result = profileSettingsSchema.safeParse(validInput);
    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      heightCm: 175,
      initialWeightKg: 72.5,
      goals: "mantener un peso estable",
      unitSystem: "metric",
    });
  });

  it("convierte los campos vacíos en null", () => {
    const result = profileSettingsSchema.safeParse({
      heightCm: "",
      initialWeightKg: "",
      goals: "",
      unitSystem: "imperial",
    });
    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      heightCm: null,
      initialWeightKg: null,
      goals: null,
      unitSystem: "imperial",
    });
  });

  it("rechaza alturas fuera del rango 50–280", () => {
    for (const heightCm of ["49.9", "280.1", "abc"]) {
      const result = profileSettingsSchema.safeParse({ ...validInput, heightCm });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe("La altura debe estar entre 50 y 280 cm");
    }
  });

  it("rechaza pesos fuera del rango 20–500", () => {
    for (const initialWeightKg of ["19.9", "500.1"]) {
      const result = profileSettingsSchema.safeParse({ ...validInput, initialWeightKg });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe("El peso debe estar entre 20 y 500 kg");
    }
  });

  it("rechaza sistemas de unidades desconocidos", () => {
    const result = profileSettingsSchema.safeParse({ ...validInput, unitSystem: "stone" });
    expect(result.success).toBe(false);
  });
});

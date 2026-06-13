import { describe, expect, it } from "vitest";
import { activityLogSchema, activityTypeSchema } from "./schemas";

const valid = {
  activityTypeId: "11111111-1111-1111-1111-111111111111",
  performedAt: "2026-06-10T08:30",
  durationMinutes: "45",
  perceivedIntensity: "",
  fatigue: "",
  recovery: "",
  cardioProgress: "",
  note: "",
};

describe("activityLogSchema", () => {
  it("parsea un registro mínimo, convierte la duración y los opcionales vacíos en null", () => {
    const result = activityLogSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.durationMinutes).toBe(45);
      expect(result.data.perceivedIntensity).toBeNull();
      expect(result.data.fatigue).toBeNull();
      expect(result.data.note).toBeNull();
      // datetime-local se transforma a un timestamp absoluto ISO.
      expect(result.data.performedAt).toBe(new Date("2026-06-10T08:30").toISOString());
    }
  });

  it("convierte las valoraciones de texto a número", () => {
    const result = activityLogSchema.safeParse({
      ...valid,
      perceivedIntensity: "8",
      fatigue: "3",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.perceivedIntensity).toBe(8);
      expect(result.data.fatigue).toBe(3);
    }
  });

  it("exige un tipo de actividad", () => {
    expect(activityLogSchema.safeParse({ ...valid, activityTypeId: "" }).success).toBe(false);
  });

  it("rechaza duraciones no positivas o excesivas", () => {
    expect(activityLogSchema.safeParse({ ...valid, durationMinutes: "0" }).success).toBe(false);
    expect(activityLogSchema.safeParse({ ...valid, durationMinutes: "2000" }).success).toBe(false);
  });

  it("rechaza una intensidad fuera de rango (1–10)", () => {
    expect(activityLogSchema.safeParse({ ...valid, perceivedIntensity: "11" }).success).toBe(false);
  });
});

describe("activityTypeSchema", () => {
  it("acepta un nombre y lo recorta", () => {
    const result = activityTypeSchema.safeParse({ name: "  Natación  " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Natación");
    }
  });

  it("rechaza un nombre vacío", () => {
    expect(activityTypeSchema.safeParse({ name: "   " }).success).toBe(false);
  });
});

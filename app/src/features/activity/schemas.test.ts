import { describe, expect, it } from "vitest";
import { activityLogSchema, activityTypeSchema } from "./schemas";

const valid = {
  activityTypeId: "11111111-1111-1111-1111-111111111111",
  performedAt: "2026-06-10",
  completion: "complete",
  quality: "0",
  note: "",
};

describe("activityLogSchema", () => {
  it("parsea un registro mínimo, fija la hora al mediodía y los opcionales vacíos a null", () => {
    const result = activityLogSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.completion).toBe("complete");
      expect(result.data.quality).toBeNull();
      expect(result.data.note).toBeNull();
      expect(result.data.performedAt).toBe(new Date("2026-06-10T12:00:00").toISOString());
    }
  });

  it("convierte la valoración de estrellas a número", () => {
    const result = activityLogSchema.safeParse({ ...valid, quality: "4" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.quality).toBe(4);
    }
  });

  it("exige un tipo de actividad", () => {
    expect(activityLogSchema.safeParse({ ...valid, activityTypeId: "" }).success).toBe(false);
  });

  it("exige un estado de finalización válido", () => {
    expect(activityLogSchema.safeParse({ ...valid, completion: "" }).success).toBe(false);
    expect(activityLogSchema.safeParse({ ...valid, completion: "otro" }).success).toBe(false);
  });

  it("acepta los tres estados de finalización", () => {
    for (const completion of ["partial", "complete", "exceeded"]) {
      expect(activityLogSchema.safeParse({ ...valid, completion }).success).toBe(true);
    }
  });

  it("rechaza una fecha futura", () => {
    expect(activityLogSchema.safeParse({ ...valid, performedAt: "2999-12-31" }).success).toBe(
      false,
    );
  });

  it("rechaza una valoración fuera de rango (1–5)", () => {
    expect(activityLogSchema.safeParse({ ...valid, quality: "6" }).success).toBe(false);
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

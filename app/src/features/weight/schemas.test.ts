import { describe, expect, it } from "vitest";
import { todayIsoDate, weightLogSchema } from "./schemas";

function tomorrowIsoDate(): string {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const month = String(tomorrow.getMonth() + 1).padStart(2, "0");
  const day = String(tomorrow.getDate()).padStart(2, "0");
  return `${tomorrow.getFullYear()}-${month}-${day}`;
}

describe("weightLogSchema", () => {
  it("acepta un registro válido y convierte la nota vacía en null", () => {
    const result = weightLogSchema.safeParse({
      weightKg: "72.5",
      recordedAt: todayIsoDate(),
      note: "  ",
    });
    expect(result.success).toBe(true);
    expect(result.data).toEqual({ weightKg: 72.5, recordedAt: todayIsoDate(), note: null });
  });

  it("acepta la coma como separador decimal", () => {
    const result = weightLogSchema.safeParse({
      weightKg: "72,5",
      recordedAt: todayIsoDate(),
      note: "",
    });
    expect(result.success).toBe(true);
    expect(result.data?.weightKg).toBe(72.5);
  });

  it("exige el peso", () => {
    const result = weightLogSchema.safeParse({
      weightKg: "",
      recordedAt: todayIsoDate(),
      note: "",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("El peso es obligatorio");
  });

  it("rechaza pesos fuera del rango 20–500", () => {
    for (const weightKg of ["19.9", "500.1", "abc"]) {
      const result = weightLogSchema.safeParse({
        weightKg,
        recordedAt: todayIsoDate(),
        note: "",
      });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe("El peso debe estar entre 20 y 500 kg");
    }
  });

  it("acepta los valores límite 20 y 500", () => {
    for (const weightKg of ["20", "500"]) {
      const result = weightLogSchema.safeParse({
        weightKg,
        recordedAt: todayIsoDate(),
        note: "",
      });
      expect(result.success).toBe(true);
    }
  });

  it("rechaza fechas futuras", () => {
    const result = weightLogSchema.safeParse({
      weightKg: "72.5",
      recordedAt: tomorrowIsoDate(),
      note: "",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("La fecha no puede ser futura");
  });

  it("rechaza fechas mal formadas", () => {
    const result = weightLogSchema.safeParse({
      weightKg: "72.5",
      recordedAt: "12/06/2026",
      note: "",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Introduce una fecha válida");
  });
});

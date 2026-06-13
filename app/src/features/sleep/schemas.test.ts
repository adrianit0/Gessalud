import { describe, expect, it } from "vitest";
import { sleepLogSchema, sleepTagSchema } from "./schemas";

const valid = {
  sleepDate: "2026-06-10",
  bedtime: "23:30",
  wakeTime: "07:00",
  note: "",
};

describe("sleepLogSchema", () => {
  it("parsea un registro mínimo y convierte la nota vacía en null", () => {
    const result = sleepLogSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.bedtime).toBe("23:30");
      expect(result.data.wakeTime).toBe("07:00");
      expect(result.data.note).toBeNull();
    }
  });

  it("rechaza una hora malformada", () => {
    expect(sleepLogSchema.safeParse({ ...valid, bedtime: "25:00" }).success).toBe(false);
  });

  it("exige las dos horas", () => {
    expect(sleepLogSchema.safeParse({ ...valid, wakeTime: "" }).success).toBe(false);
  });

  it("rechaza una fecha futura", () => {
    expect(sleepLogSchema.safeParse({ ...valid, sleepDate: "2999-12-31" }).success).toBe(false);
  });
});

describe("sleepTagSchema", () => {
  it("acepta un nombre y lo recorta", () => {
    const result = sleepTagSchema.safeParse({ name: "  Pesadillas  " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Pesadillas");
    }
  });

  it("rechaza un nombre vacío", () => {
    expect(sleepTagSchema.safeParse({ name: "   " }).success).toBe(false);
  });
});

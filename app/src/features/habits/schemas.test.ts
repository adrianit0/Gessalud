import { describe, expect, it } from "vitest";
import { todayIsoDate } from "@/lib/dates";
import { habitEventSchema, habitSchema } from "./schemas";

const validInput = {
  name: "Sin bebidas energéticas",
  description: "",
  startedAt: "2026-06-01",
  motivation: "  dormir mejor  ",
  resetOnRelapse: true,
};

describe("habitSchema", () => {
  it("acepta un hábito válido y normaliza los opcionales", () => {
    const result = habitSchema.safeParse(validInput);
    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      name: "Sin bebidas energéticas",
      description: null,
      startedAt: "2026-06-01",
      motivation: "dormir mejor",
      resetOnRelapse: true,
    });
  });

  it("exige el nombre", () => {
    const result = habitSchema.safeParse({ ...validInput, name: "  " });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("El nombre es obligatorio");
  });

  it("rechaza fechas de inicio futuras", () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const month = String(tomorrow.getMonth() + 1).padStart(2, "0");
    const day = String(tomorrow.getDate()).padStart(2, "0");
    const result = habitSchema.safeParse({
      ...validInput,
      startedAt: `${tomorrow.getFullYear()}-${month}-${day}`,
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("La fecha no puede ser futura");
  });

  it("acepta la fecha de hoy", () => {
    const result = habitSchema.safeParse({ ...validInput, startedAt: todayIsoDate() });
    expect(result.success).toBe(true);
  });
});

describe("habitEventSchema", () => {
  it("acepta los tres tipos de evento y normaliza la nota", () => {
    for (const eventType of ["relapse", "risk", "note"]) {
      const result = habitEventSchema.safeParse({ eventType, note: "  " });
      expect(result.success).toBe(true);
      expect(result.data?.note).toBeNull();
    }
  });

  it("rechaza tipos de evento desconocidos", () => {
    const result = habitEventSchema.safeParse({ eventType: "milestone", note: "" });
    expect(result.success).toBe(false);
  });
});

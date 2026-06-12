import { describe, expect, it } from "vitest";
import { habitDays } from "./streak";

const TODAY = "2026-06-12";

function relapse(occurredAt: string) {
  return { eventType: "relapse", occurredAt };
}

describe("habitDays", () => {
  it("cuenta los días desde el inicio sin eventos", () => {
    expect(habitDays({ startedAt: "2026-06-01", resetOnRelapse: true }, [], TODAY)).toBe(11);
  });

  it("devuelve 0 para un hábito empezado hoy", () => {
    expect(habitDays({ startedAt: TODAY, resetOnRelapse: true }, [], TODAY)).toBe(0);
  });

  it("reinicia desde la última recaída cuando reset_on_relapse es true", () => {
    const events = [relapse("2026-06-05T10:30:00.000Z"), relapse("2026-06-02T08:00:00.000Z")];
    expect(habitDays({ startedAt: "2026-05-01", resetOnRelapse: true }, events, TODAY)).toBe(7);
  });

  it("ignora las recaídas cuando reset_on_relapse es false", () => {
    const events = [relapse("2026-06-05T10:30:00.000Z")];
    expect(habitDays({ startedAt: "2026-06-01", resetOnRelapse: false }, events, TODAY)).toBe(11);
  });

  it("ignora eventos que no son recaídas", () => {
    const events = [
      { eventType: "risk", occurredAt: "2026-06-10T10:00:00.000Z" },
      { eventType: "note", occurredAt: "2026-06-11T10:00:00.000Z" },
    ];
    expect(habitDays({ startedAt: "2026-06-01", resetOnRelapse: true }, events, TODAY)).toBe(11);
  });

  it("ignora recaídas anteriores a la fecha de inicio", () => {
    const events = [relapse("2026-05-20T10:00:00.000Z")];
    expect(habitDays({ startedAt: "2026-06-01", resetOnRelapse: true }, events, TODAY)).toBe(11);
  });

  it("nunca devuelve días negativos", () => {
    expect(habitDays({ startedAt: "2026-06-20", resetOnRelapse: true }, [], TODAY)).toBe(0);
  });
});

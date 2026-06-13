import { describe, expect, it } from "vitest";
import { defaultSleepDate, sleepPhase } from "./phase";

function at(hour: number): Date {
  return new Date(2026, 5, 13, hour, 0, 0); // local time
}

describe("sleepPhase", () => {
  it("es 'bedtime' por la noche (18:00–05:59)", () => {
    expect(sleepPhase(at(18))).toBe("bedtime");
    expect(sleepPhase(at(23))).toBe("bedtime");
    expect(sleepPhase(at(0))).toBe("bedtime");
    expect(sleepPhase(at(5))).toBe("bedtime");
  });

  it("es 'wake' durante el día (06:00–17:59)", () => {
    expect(sleepPhase(at(6))).toBe("wake");
    expect(sleepPhase(at(8))).toBe("wake");
    expect(sleepPhase(at(17))).toBe("wake");
  });
});

describe("defaultSleepDate", () => {
  it("al acostarse usa el día de hoy", () => {
    expect(defaultSleepDate("bedtime", "2026-06-13")).toBe("2026-06-13");
  });

  it("al despertar usa la noche anterior (ayer)", () => {
    expect(defaultSleepDate("wake", "2026-06-13")).toBe("2026-06-12");
  });

  it("cruza el cambio de mes hacia atrás", () => {
    expect(defaultSleepDate("wake", "2026-07-01")).toBe("2026-06-30");
  });
});

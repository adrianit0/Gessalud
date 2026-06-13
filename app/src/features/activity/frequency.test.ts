import { describe, expect, it } from "vitest";
import { weeklyActivity } from "./frequency";

/** A log performed at noon (UTC) on the given calendar day. */
function at(day: string) {
  return { performedAt: `${day}T12:00:00.000Z` };
}

describe("weeklyActivity", () => {
  it("cuenta las sesiones de las 4 semanas, más antigua primero", () => {
    const today = "2026-06-30";
    const logs = [
      at("2026-06-30"), // semana actual
      at("2026-06-30"), // semana actual
      at("2026-06-23"), // hace 1 semana
      at("2026-06-16"), // hace 2 semanas
      at("2026-06-09"), // hace 3 semanas
      at("2026-06-02"), // fuera de la ventana
    ];

    const weeks = weeklyActivity(logs, 4, today);

    expect(weeks).toHaveLength(4);
    expect(weeks[0].sessions).toBe(1);
    expect(weeks[1].sessions).toBe(1);
    expect(weeks[2].sessions).toBe(1);
    expect(weeks[3].sessions).toBe(2);
  });

  it("muestra semanas vacías con cero sesiones", () => {
    const weeks = weeklyActivity([at("2026-06-30")], 4, "2026-06-30");
    expect(weeks.map((week) => week.sessions)).toEqual([0, 0, 0, 1]);
  });

  it("agrupa correctamente cuando la ventana cruza el cambio de mes", () => {
    const today = "2026-07-01";
    // 2026-06-24 cae justo una semana antes que hoy (mismo día de la semana).
    const weeks = weeklyActivity([at("2026-06-24"), at("2026-07-01")], 4, today);
    expect(weeks[2].sessions).toBe(1);
    expect(weeks[3].sessions).toBe(1);
  });

  it("devuelve todas las semanas a cero sin registros", () => {
    const weeks = weeklyActivity([], 4, "2026-06-30");
    expect(weeks.every((week) => week.sessions === 0)).toBe(true);
  });

  it("ordena las semanas con weekStart creciente (lunes)", () => {
    const weeks = weeklyActivity([], 4, "2026-06-30");
    const starts = weeks.map((week) => week.weekStart);
    expect([...starts].sort()).toEqual(starts);
  });
});

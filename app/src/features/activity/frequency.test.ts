import { describe, expect, it } from "vitest";
import { weeklyActivity } from "./frequency";

/** A log performed at noon (UTC) on the given calendar day. */
function at(day: string, durationMinutes: number) {
  return { performedAt: `${day}T12:00:00.000Z`, durationMinutes };
}

describe("weeklyActivity", () => {
  it("agrupa sesiones y minutos en las 4 semanas, más antigua primero", () => {
    const today = "2026-06-30";
    const logs = [
      at("2026-06-30", 30), // semana actual
      at("2026-06-30", 20), // semana actual
      at("2026-06-23", 45), // hace 1 semana
      at("2026-06-16", 60), // hace 2 semanas
      at("2026-06-09", 15), // hace 3 semanas
      at("2026-06-02", 99), // fuera de la ventana
    ];

    const weeks = weeklyActivity(logs, 4, today);

    expect(weeks).toHaveLength(4);
    expect(weeks[0]).toMatchObject({ sessions: 1, minutes: 15 });
    expect(weeks[1]).toMatchObject({ sessions: 1, minutes: 60 });
    expect(weeks[2]).toMatchObject({ sessions: 1, minutes: 45 });
    expect(weeks[3]).toMatchObject({ sessions: 2, minutes: 50 });
  });

  it("muestra semanas vacías con ceros", () => {
    const today = "2026-06-30";
    const weeks = weeklyActivity([at("2026-06-30", 40)], 4, today);

    expect(weeks[0]).toMatchObject({ sessions: 0, minutes: 0 });
    expect(weeks[1]).toMatchObject({ sessions: 0, minutes: 0 });
    expect(weeks[2]).toMatchObject({ sessions: 0, minutes: 0 });
    expect(weeks[3]).toMatchObject({ sessions: 1, minutes: 40 });
  });

  it("agrupa correctamente cuando la ventana cruza el cambio de mes", () => {
    const today = "2026-07-01";
    // 2026-06-24 cae justo una semana antes que hoy (mismo día de la semana).
    const weeks = weeklyActivity([at("2026-06-24", 45), at("2026-07-01", 30)], 4, today);

    expect(weeks[2]).toMatchObject({ sessions: 1, minutes: 45 });
    expect(weeks[3]).toMatchObject({ sessions: 1, minutes: 30 });
  });

  it("devuelve todas las semanas a cero sin registros", () => {
    const weeks = weeklyActivity([], 4, "2026-06-30");
    expect(weeks.every((week) => week.sessions === 0 && week.minutes === 0)).toBe(true);
  });

  it("ordena las semanas con weekStart creciente (lunes)", () => {
    const weeks = weeklyActivity([], 4, "2026-06-30");
    const starts = weeks.map((week) => week.weekStart);
    expect([...starts].sort()).toEqual(starts);
  });
});

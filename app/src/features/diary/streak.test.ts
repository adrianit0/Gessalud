import { describe, expect, it } from "vitest";
import { celebrationMessage, diaryStreak, streakMessage } from "./streak";
import { addDays } from "@/lib/dates";

const TODAY = "2026-12-18"; // Friday

/** The `count` days ending on `end`, e.g. run("2026-12-18", 3) → 16, 17, 18. */
function run(end: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => addDays(end, -index));
}

describe("diaryStreak", () => {
  it("is empty without entries", () => {
    const streak = diaryStreak([], TODAY);
    expect(streak).toMatchObject({
      current: 0,
      best: 0,
      loggedToday: false,
      atRisk: false,
      recoverable: 0,
      totalDays: 0,
      nextMilestone: 3,
    });
  });

  it("counts consecutive days ending today", () => {
    const streak = diaryStreak(run(TODAY, 5), TODAY);
    expect(streak).toMatchObject({ current: 5, best: 5, loggedToday: true, atRisk: false });
    expect(streak.nextMilestone).toBe(7);
  });

  it("keeps the streak alive (at risk) while today has nothing yet", () => {
    const streak = diaryStreak(run("2026-12-17", 4), TODAY);
    expect(streak).toMatchObject({ current: 4, loggedToday: false, atRisk: true });
  });

  it("loses the streak when yesterday was skipped, but offers to recover it", () => {
    const streak = diaryStreak(run("2026-12-16", 6), TODAY);
    expect(streak).toMatchObject({ current: 0, best: 6, atRisk: false, recoverable: 6 });

    const loggedToday = diaryStreak([...run("2026-12-16", 6), TODAY], TODAY);
    expect(loggedToday).toMatchObject({ current: 1, recoverable: 6 });

    // Completing yesterday joins both runs.
    const completed = diaryStreak([...run("2026-12-16", 6), "2026-12-17", TODAY], TODAY);
    expect(completed).toMatchObject({ current: 8, best: 8, recoverable: 0 });
  });

  it("only recovers yesterday: two missed days start over", () => {
    const streak = diaryStreak(run("2026-12-15", 10), TODAY);
    expect(streak).toMatchObject({ current: 0, best: 10, recoverable: 0 });
  });

  it("keeps the best run even when it is in the past, across months and years", () => {
    const dates = [...run("2026-01-02", 12), ...run(TODAY, 2)];
    const streak = diaryStreak(dates, TODAY);
    expect(streak).toMatchObject({ current: 2, best: 12, totalDays: 14 });
  });

  it("ignores days after today and repeated dates", () => {
    const streak = diaryStreak([TODAY, TODAY, "2026-12-19", "2026-12-20"], TODAY);
    expect(streak).toMatchObject({ current: 1, best: 1, totalDays: 1 });
  });

  it("has no next milestone past the last one", () => {
    expect(diaryStreak(run(TODAY, 400), TODAY).nextMilestone).toBeNull();
  });

  it("builds a Monday-aligned calendar of 4 weeks ending with this week", () => {
    const { calendar } = diaryStreak(["2026-12-17", "2026-11-23"], TODAY);
    expect(calendar).toHaveLength(28);
    expect(calendar[0]).toEqual({ date: "2026-11-23", logged: true, isFuture: false });
    expect(calendar.at(-1)).toEqual({ date: "2026-12-20", logged: false, isFuture: true });
    expect(calendar.find((day) => day.date === "2026-12-17")?.logged).toBe(true);
    expect(calendar.find((day) => day.date === TODAY)?.isFuture).toBe(false);
  });
});

describe("streakMessage", () => {
  const message = (dates: string[]) => streakMessage(diaryStreak(dates, TODAY));

  it("invites to start when nothing is logged", () => {
    expect(message([])).toBe("Registra hoy lo que comas y empieza tu racha.");
  });

  it("warns that the streak is at risk today", () => {
    expect(message(run("2026-12-17", 4))).toBe(
      "Registra algo hoy para no perder tu racha de 4 días.",
    );
  });

  it("offers to complete yesterday", () => {
    expect(message(run("2026-12-16", 1))).toBe(
      "Ayer quedó sin registrar. Complétalo y recuperas tu racha de 1 día.",
    );
  });

  it("starts over and reminds the record after two missed days", () => {
    expect(message(run("2026-12-10", 9))).toBe(
      "Registra algo hoy y empieza otra racha. Tu récord: 9 días.",
    );
  });

  it("celebrates the best streak", () => {
    expect(message(run(TODAY, 8))).toBe("¡Tu mejor racha! Siguiente hito: 14 días.");
  });

  it("counts down to the next milestone", () => {
    const dates = [...run("2026-11-01", 20), ...run(TODAY, 5)];
    expect(message(dates)).toBe("Te faltan 2 días para el hito de 7 días.");
    expect(message([...run("2026-11-01", 20), ...run(TODAY, 2)])).toBe(
      "Te falta 1 día para el hito de 3 días.",
    );
  });
});

describe("celebrationMessage", () => {
  it("greets the first day, milestones and any other day", () => {
    expect(celebrationMessage(1)).toBe("¡Día 1 de tu racha! Vuelve mañana para sumar otro.");
    expect(celebrationMessage(7)).toBe("¡Hito conseguido: 7 días seguidos registrando tu diario!");
    expect(celebrationMessage(8)).toBe("¡Racha de 8 días! Sigue así.");
  });
});

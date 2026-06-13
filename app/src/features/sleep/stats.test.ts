import { describe, expect, it } from "vitest";
import type { SleepLog } from "./api";
import { averageQuality, averageSleepMinutes, sleepLogsInLastDays } from "./stats";

const TODAY = "2026-06-13";

function log(overrides: Partial<SleepLog>): SleepLog {
  return {
    id: "log",
    sleepDate: TODAY,
    bedtime: "23:00",
    estimatedSleepTime: null,
    wakeTime: "07:00",
    nightAwakenings: null,
    napMinutes: null,
    quality: null,
    daytimeSleepiness: null,
    snoring: null,
    note: null,
    ...overrides,
  };
}

describe("sleepLogsInLastDays", () => {
  it("incluye solo las noches dentro de la ventana (hoy incluido)", () => {
    const logs = [
      log({ sleepDate: "2026-06-13" }),
      log({ sleepDate: "2026-06-07" }), // límite inferior de los 7 días
      log({ sleepDate: "2026-06-06" }), // fuera
      log({ sleepDate: "2026-05-30" }), // fuera
    ];
    const result = sleepLogsInLastDays(logs, 7, TODAY);
    expect(result.map((entry) => entry.sleepDate)).toEqual(["2026-06-13", "2026-06-07"]);
  });

  it("devuelve vacío sin registros en el período", () => {
    expect(sleepLogsInLastDays([log({ sleepDate: "2026-01-01" })], 7, TODAY)).toEqual([]);
  });
});

describe("averageSleepMinutes", () => {
  it("promedia la duración estimada de las noches", () => {
    const logs = [
      log({ bedtime: "23:00", wakeTime: "07:00" }), // 480
      log({ bedtime: "22:30", wakeTime: "06:30" }), // 480
      log({ bedtime: "23:30", wakeTime: "06:00" }), // 390
    ];
    expect(averageSleepMinutes(logs)).toBe(450); // (480+480+390)/3
  });

  it("ignora noches sin ambas horas y devuelve null si no hay ninguna usable", () => {
    expect(averageSleepMinutes([log({ bedtime: null })])).toBeNull();
  });
});

describe("averageQuality", () => {
  it("promedia la calidad redondeada a un decimal", () => {
    const logs = [log({ quality: 4 }), log({ quality: 3 }), log({ quality: 5 })];
    expect(averageQuality(logs)).toBe(4); // 12/3
  });

  it("redondea a un decimal", () => {
    const logs = [log({ quality: 4 }), log({ quality: 3 })];
    expect(averageQuality(logs)).toBe(3.5);
  });

  it("devuelve null si ninguna noche tiene calidad", () => {
    expect(averageQuality([log({ quality: null })])).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { estimatedSleepMinutes, formatSleepDuration } from "./duration";

describe("estimatedSleepMinutes", () => {
  it("calcula una noche que cruza la medianoche", () => {
    expect(estimatedSleepMinutes("23:30", "07:00")).toBe(450); // 7 h 30 min
  });

  it("calcula otra noche típica que cruza la medianoche", () => {
    expect(estimatedSleepMinutes("22:00", "06:30")).toBe(510); // 8 h 30 min
  });

  it("calcula una siesta dentro del mismo día (sin cruce)", () => {
    expect(estimatedSleepMinutes("15:00", "16:30")).toBe(90);
  });

  it("trata horas iguales como un cruce completo de 24 h", () => {
    expect(estimatedSleepMinutes("23:00", "23:00")).toBe(1440);
  });

  it("cuenta justo un minuto antes de la medianoche hasta justo después", () => {
    expect(estimatedSleepMinutes("23:59", "00:00")).toBe(1);
  });

  it("devuelve null si falta alguna hora", () => {
    expect(estimatedSleepMinutes(null, "07:00")).toBeNull();
    expect(estimatedSleepMinutes("23:00", null)).toBeNull();
  });

  it("devuelve null con una hora malformada", () => {
    expect(estimatedSleepMinutes("25:00", "07:00")).toBeNull();
    expect(estimatedSleepMinutes("23:00", "7:00")).toBeNull();
  });
});

describe("formatSleepDuration", () => {
  it("formatea horas y minutos", () => {
    expect(formatSleepDuration(450)).toBe("7 h 30 min");
  });

  it("formatea horas exactas", () => {
    expect(formatSleepDuration(480)).toBe("8 h");
  });

  it("formatea menos de una hora", () => {
    expect(formatSleepDuration(45)).toBe("45 min");
  });
});

import { describe, expect, it } from "vitest";
import { sleepLogSchema } from "./schemas";

const valid = {
  sleepDate: "2026-06-10",
  bedtime: "23:30",
  wakeTime: "07:00",
  estimatedSleepTime: "",
  nightAwakenings: "",
  napMinutes: "",
  quality: "",
  daytimeSleepiness: "",
  snoring: false,
  note: "",
};

describe("sleepLogSchema", () => {
  it("parsea un registro mínimo y convierte los opcionales vacíos en null", () => {
    const result = sleepLogSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.estimatedSleepTime).toBeNull();
      expect(result.data.nightAwakenings).toBeNull();
      expect(result.data.quality).toBeNull();
      expect(result.data.note).toBeNull();
      expect(result.data.snoring).toBe(false);
    }
  });

  it("convierte las valoraciones y conteos de texto a número", () => {
    const result = sleepLogSchema.safeParse({
      ...valid,
      quality: "4",
      daytimeSleepiness: "2",
      nightAwakenings: "1",
      napMinutes: "20",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.quality).toBe(4);
      expect(result.data.daytimeSleepiness).toBe(2);
      expect(result.data.nightAwakenings).toBe(1);
      expect(result.data.napMinutes).toBe(20);
    }
  });

  it("rechaza una hora malformada", () => {
    expect(sleepLogSchema.safeParse({ ...valid, bedtime: "25:00" }).success).toBe(false);
  });

  it("rechaza una fecha futura", () => {
    expect(sleepLogSchema.safeParse({ ...valid, sleepDate: "2999-12-31" }).success).toBe(false);
  });

  it("rechaza una calidad fuera de rango", () => {
    expect(sleepLogSchema.safeParse({ ...valid, quality: "6" }).success).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { dayLabel } from "@/features/diary/day-label";
import { entryFormSchema, type EntryFormValues } from "@/features/diary/schemas";
import { addDays, currentTimeHhmm } from "@/lib/dates";

const base: EntryFormValues = {
  meal: "dinner",
  kcal: "1650",
  fat: "",
  carbs: "",
  protein: "",
  quantity: "",
  name: "",
  time: "",
  saveAsFood: false,
};

describe("entryFormSchema", () => {
  it("accepts a quick log with only kcal", () => {
    const parsed = entryFormSchema.safeParse(base);
    expect(parsed.success).toBe(true);
    expect(parsed.data).toMatchObject({
      kcal: 1650,
      fat: null,
      carbs: null,
      protein: null,
      name: null,
      time: null,
    });
  });

  it("requires kcal", () => {
    const parsed = entryFormSchema.safeParse({ ...base, kcal: "" });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]).toMatchObject({
      path: ["kcal"],
      message: "Las kcal son obligatorias",
    });
  });

  it("parses decimal commas in macros and rejects negative values", () => {
    const parsed = entryFormSchema.safeParse({ ...base, fat: "73,5", carbs: "196", protein: "49" });
    expect(parsed.data).toMatchObject({ fat: 73.5, carbs: 196, protein: 49 });
    expect(entryFormSchema.safeParse({ ...base, fat: "-1" }).success).toBe(false);
  });

  it("needs a name to save the entry as a food", () => {
    const parsed = entryFormSchema.safeParse({ ...base, saveAsFood: true });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0].path).toEqual(["name"]);
    expect(entryFormSchema.safeParse({ ...base, saveAsFood: true, name: "Tostada" }).success).toBe(
      true,
    );
  });

  it("validates the optional time", () => {
    expect(entryFormSchema.safeParse({ ...base, time: "08:30" }).data?.time).toBe("08:30");
    expect(entryFormSchema.safeParse({ ...base, time: "25:00" }).success).toBe(false);
  });
});

describe("dates for the diary", () => {
  it("moves across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("labels today, yesterday and tomorrow", () => {
    expect(dayLabel("2026-12-16", "2026-12-16")).toBe("Hoy");
    expect(dayLabel("2026-12-15", "2026-12-16")).toBe("Ayer");
    expect(dayLabel("2026-12-17", "2026-12-16")).toBe("Mañana");
    expect(dayLabel("2026-12-01", "2026-12-16")).toContain("2026");
  });

  it("formats the current time as HH:MM", () => {
    expect(currentTimeHhmm(new Date(2026, 11, 16, 7, 5))).toBe("07:05");
  });
});

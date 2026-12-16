// @vitest-environment node
import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createActivityType } from "@/features/activity/repository";
import { csvNumber, mapColumns, parseCsv, toCsv } from "@/features/diary/csv";
import {
  buildDetailedCsv,
  buildSummaryCsv,
  MFP_NUTRITION_HEADER,
} from "@/features/diary/csv-export";
import { LocalDb } from "@/features/diary/local-db";
import {
  applyImport,
  IMPORT_NAME,
  ImportFormatError,
  parseMfpCsv,
  prepareImport,
} from "@/features/diary/mfp-import";
import { sumNutrients } from "@/features/diary/nutrition";
import {
  createEntry,
  deterministicId,
  listDayEntries,
  moveEntry,
} from "@/features/diary/repository";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

// Invented data in the exact MyFitnessPal format (never real exports: public repo).
const NUTRITION_ES = [
  "﻿Fecha,Comida,Calorías,Grasa (g),Grasas saturadas,Grasas poliinsaturadas,Grasas monoinsaturadas,Grasas trans,Colesterol,Sodio (mg),Potasio,Carbohidratos (g),Fibra,Azúcar,Proteínas (g),Vitamina A,Vitamina C,Calcio,Hierro,export_headers.note",
  "2026-12-06,Cena,1650.0,73.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,196.0,0.0,0.0,49.0,0.0,0.0,0.0,0.0,",
  "2026-12-06,Desayuno,420.5,12.0,,,,,,,,60.0,,,18.0,,,,,",
  "2026-12-07,Aperitivos,150.0,,,,,,,,,20.0,,,,,,,,",
  '2026-12-07,Almuerzo,800.0,30.0,,,,,,,,90.0,,,40.0,,,,,"nota, con coma"',
  "2026-12-07,Cena,300.0,10.0,,,,,,,,30.0,,,20.0,,,,,",
  "2026-12-07,Cena,200.0,5.0,,,,,,,,10.0,,,10.0,,,,,",
  "2026-12-08,Brunch,500.0,,,,,,,,,,,,,,,,,",
  "fecha-rota,Cena,100.0,,,,,,,,,,,,,,,,,",
].join("\r\n");

const NUTRITION_EN = [
  "Date,Meal,Calories,Fat (g),Saturated Fat,Polyunsaturated Fat,Monounsaturated Fat,Trans Fat,Cholesterol,Sodium (mg),Potassium,Carbohydrates (g),Fiber,Sugar,Protein (g),Vitamin A,Vitamin C,Calcium,Iron,Note",
  "2026-11-30,Breakfast,350.0,10.0,0,0,0,0,0,0,0,40.0,0,0,20.0,0,0,0,0,",
  "2026-11-30,Snacks,120.0,,,,,,,,,15.0,,,3.0,,,,,",
].join("\n");

const EXERCISE_ES = [
  "Fecha,Ejercicio,Tipo,Calorías por ejercicio,Minutos de ejercicio,Series,Repeticiones por serie,Kilogramos,Pasos,export_headers.note",
  "2026-12-06,Pádel,Cardiovascular,600.0,90,0,0,0,0,",
  "2026-12-06,Caminar,Cardiovascular,150.0,30,0,0,0,4000,",
  "2026-12-06,Caminar,Cardiovascular,100.0,20,0,0,0,2500,",
  "2026-12-07,Press banca,Fuerza,0.0,0,4,10,60,0,",
].join("\n");

const dbs: LocalDb[] = [];
function freshDb(): LocalDb {
  const db = new LocalDb(`test-${Math.random().toString(36).slice(2)}`);
  dbs.push(db);
  return db;
}

afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()));
});

describe("csv", () => {
  it("reads quotes, escaped quotes, CRLF and the BOM", () => {
    expect(parseCsv('﻿a,b\r\n"1,5","dice ""hola"""\r\n\r\n3,\n')).toEqual([
      ["a", "b"],
      ["1,5", 'dice "hola"'],
      ["3", ""],
    ]);
  });

  it("writes and reads back the same cells", () => {
    const rows = [
      ["Nombre", "Nota"],
      ["Tostada, con aceite", 'Dijo "sí"'],
    ];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });

  it("finds columns by name, ignoring accents, case and order", () => {
    expect(
      mapColumns(["PROTEINAS (G)", "fecha", "Calorias"], {
        date: ["Fecha", "Date"],
        kcal: ["Calorías", "Calories"],
        protein: ["Proteínas (g)", "Protein (g)"],
        fat: ["Grasa (g)"],
      }),
    ).toEqual({ date: 1, kcal: 2, protein: 0, fat: -1 });
  });

  it("treats empty cells as 0", () => {
    expect(csvNumber("")).toBe(0);
    expect(csvNumber(undefined)).toBe(0);
    expect(csvNumber("73.5")).toBe(73.5);
  });
});

describe("parseMfpCsv", () => {
  it("reads the Spanish nutrition export: only kcal, fat, carbs and protein", () => {
    const parsed = parseMfpCsv(NUTRITION_ES);
    expect(parsed.kind).toBe("nutrition");
    if (parsed.kind !== "nutrition") return;
    expect(parsed.rows).toContainEqual({
      date: "2026-12-06",
      meal: "dinner",
      kcal: 1650,
      fat: 73,
      carbs: 196,
      protein: 49,
    });
    expect(parsed.rows).toContainEqual({
      date: "2026-12-07",
      meal: "snack",
      kcal: 150,
      fat: 0,
      carbs: 20,
      protein: 0,
    });
    // Two rows of the same day and meal are added up.
    expect(parsed.rows).toContainEqual({
      date: "2026-12-07",
      meal: "dinner",
      kcal: 500,
      fat: 15,
      carbs: 40,
      protein: 30,
    });
    expect(parsed.rows).toHaveLength(5);
    expect(parsed.skipped.map((item) => item.reason)).toEqual([
      "comida desconocida («Brunch»)",
      "fecha no válida («fecha-rota»)",
    ]);
  });

  it("reads the English headers too", () => {
    const parsed = parseMfpCsv(NUTRITION_EN);
    expect(parsed.kind).toBe("nutrition");
    if (parsed.kind !== "nutrition") return;
    expect(parsed.rows.map((row) => row.meal)).toEqual(["breakfast", "snack"]);
  });

  it("recognises the exercise export", () => {
    const parsed = parseMfpCsv(EXERCISE_ES);
    expect(parsed.kind).toBe("exercise");
    if (parsed.kind !== "exercise") return;
    expect(parsed.rows.map((row) => [row.exercise, row.occurrence])).toEqual([
      ["Pádel", 0],
      ["Caminar", 0],
      ["Caminar", 1],
      ["Press banca", 0],
    ]);
  });

  it("rejects unknown files", () => {
    expect(() => parseMfpCsv("Nombre,Edad\nAna,30")).toThrow(ImportFormatError);
    expect(() => parseMfpCsv("")).toThrow(ImportFormatError);
  });
});

describe("import", () => {
  it("previews and imports nutrition as 'Importado de MyFitnessPal' entries", async () => {
    const db = freshDb();
    const preview = await prepareImport(db, "user-1", parseMfpCsv(NUTRITION_ES));
    expect(preview).toMatchObject({
      kind: "nutrition",
      totalRows: 5,
      alreadyImported: 0,
      days: 2,
      from: "2026-12-06",
      to: "2026-12-07",
      totalKcal: 3520.5,
    });
    expect(await applyImport(db, preview)).toBe(5);

    const day = await listDayEntries(db, "2026-12-06");
    expect(day).toHaveLength(2);
    expect(day[0]).toMatchObject({ name: IMPORT_NAME, source: "import_mfp" });
    expect(sumNutrients(day).kcal).toBe(2070.5);
    expect(await db.syncQueue.count()).toBe(5);
  });

  it("importing the same file twice adds nothing the second time", async () => {
    const db = freshDb();
    await applyImport(db, await prepareImport(db, "user-1", parseMfpCsv(NUTRITION_ES)));
    const again = await prepareImport(db, "user-1", parseMfpCsv(NUTRITION_ES));
    expect(again).toMatchObject({ totalRows: 5, alreadyImported: 5, entries: [] });
    expect(await applyImport(db, again)).toBe(0);
    expect(await db.diaryEntries.count()).toBe(5);
  });

  it("uses ids that are the same on every device for the same user and row", async () => {
    const a = await deterministicId("user-1|import_mfp|nutrition|2026-12-06|dinner");
    const b = await deterministicId("user-1|import_mfp|nutrition|2026-12-06|dinner");
    const other = await deterministicId("user-2|import_mfp|nutrition|2026-12-06|dinner");
    expect(a).toBe(b);
    expect(a).not.toBe(other);
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("imports exercise as activity logs, reusing existing sports and creating the rest", async () => {
    const db = freshDb();
    const padel = await createActivityType(db, "user-1", {
      name: "padel",
      durationMinutes: 90,
      calories: 600,
    });
    const preview = await prepareImport(db, "user-1", parseMfpCsv(EXERCISE_ES));
    expect(preview).toMatchObject({ kind: "exercise", totalRows: 4, totalKcal: 850 });
    expect(preview.newActivityTypes).toEqual(["Caminar", "Press banca"]);
    await applyImport(db, preview);

    const logs = await db.activityLogs.toArray();
    expect(logs).toHaveLength(4);
    expect(logs.filter((log) => log.activityTypeId === padel.id)).toHaveLength(1);
    expect(logs.find((log) => log.calories === 600)).toMatchObject({
      completion: "complete",
      durationMinutes: 90,
      note: IMPORT_NAME,
    });
    // Strength rows without minutes keep the duration empty.
    expect(logs.find((log) => log.calories === 0)?.durationMinutes).toBeNull();

    const again = await prepareImport(db, "user-1", parseMfpCsv(EXERCISE_ES));
    expect(again).toMatchObject({ alreadyImported: 4, newActivityTypes: [] });
  });

  it("a moved imported entry becomes manual (never clashes with the import key)", async () => {
    const db = freshDb();
    await applyImport(db, await prepareImport(db, "user-1", parseMfpCsv(NUTRITION_ES)));
    const [entry] = await listDayEntries(db, "2026-12-06");
    const moved = await moveEntry(db, entry.id, "2026-12-09", "lunch");
    expect(moved).toMatchObject({ entryDate: "2026-12-09", source: "manual" });
  });
});

describe("export", () => {
  it("writes the summary with the exact MyFitnessPal header, one total per date and meal", async () => {
    const db = freshDb();
    const base = {
      foodId: null,
      recipeId: null,
      quantity: null,
      unit: null,
      servings: null,
      satFat: 2,
      sugar: 5,
      fiber: 1,
      salt: 0.5,
      entryTime: null,
      note: null,
      source: "manual" as const,
    };
    await createEntry(db, {
      ...base,
      entryDate: "2026-12-10",
      meal: "dinner",
      name: "Pasta",
      kcal: 600,
      fat: 20,
      carbs: 80,
      protein: 20,
    });
    await createEntry(db, {
      ...base,
      entryDate: "2026-12-10",
      meal: "dinner",
      name: "Yogur",
      kcal: 100.04,
      fat: 3,
      carbs: 10,
      protein: 6,
    });
    await createEntry(db, {
      ...base,
      entryDate: "2026-12-10",
      meal: "breakfast",
      name: "Tostada",
      kcal: 250,
      fat: 8,
      carbs: 30,
      protein: 9,
    });
    const entries = await db.diaryEntries.toArray();

    const summary = parseCsv(buildSummaryCsv(entries, "2026-12-01", "2026-12-31"));
    expect(summary[0]).toEqual(MFP_NUTRITION_HEADER);
    expect(summary.slice(1).map((row) => row.slice(0, 4))).toEqual([
      ["2026-12-10", "Desayuno", "250.0", "8.0"],
      ["2026-12-10", "Cena", "700.0", "23.0"],
    ]);
    // Sodium (mg) from salt: 2 × 0.5 g × 400.
    expect(summary[2][9]).toBe("400.0");

    // Round trip: the summary can be imported back.
    const back = parseMfpCsv(buildSummaryCsv(entries, "2026-12-01", "2026-12-31"));
    expect(back.kind).toBe("nutrition");
    expect(back.rows).toHaveLength(2);

    const detailed = parseCsv(buildDetailedCsv(entries, "2026-12-01", "2026-12-31"));
    expect(detailed).toHaveLength(4);
    expect(detailed[1].slice(0, 4)).toEqual(["2026-12-10", "Desayuno", "", "Tostada"]);
    expect(buildDetailedCsv(entries, "2027-01-01", "2027-01-31").split("\r\n")).toHaveLength(1);
  });
});

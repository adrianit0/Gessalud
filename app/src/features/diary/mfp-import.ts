import type { ActivityLog, ActivityType } from "@/features/activity/api";
import { csvNumber, mapColumns, normalizeHeader, parseCsv } from "@/features/diary/csv";
import { writeRecords, type LocalDb } from "@/features/diary/local-db";
import { deterministicId, nextTimestamp } from "@/features/diary/repository";
import type { DiaryEntry, Meal } from "@/features/diary/schemas";

/**
 * Importer of MyFitnessPal CSV exports (It-11). Two files:
 *   - nutrition: one row = the total of one meal on one day → one diary entry;
 *   - exercise: one row = one exercise on one day → one activity log.
 * Columns are found by name (Spanish or English). Every imported record gets a
 * deterministic id, so importing the same file twice adds nothing.
 */

export const IMPORT_NAME = "Importado de MyFitnessPal";

const NUTRITION_COLUMNS = {
  date: ["Fecha", "Date"],
  meal: ["Comida", "Meal"],
  kcal: ["Calorías", "Calories"],
  fat: ["Grasa (g)", "Grasas (g)", "Fat (g)", "Grasa", "Fat"],
  carbs: ["Carbohidratos (g)", "Carbohydrates (g)", "Carbohidratos", "Carbohydrates"],
  protein: ["Proteínas (g)", "Proteína (g)", "Protein (g)", "Proteínas", "Protein"],
};

const EXERCISE_COLUMNS = {
  date: ["Fecha", "Date"],
  exercise: ["Ejercicio", "Exercise"],
  kcal: ["Calorías por ejercicio", "Exercise Calories", "Calorías", "Calories"],
  minutes: ["Minutos de ejercicio", "Exercise Minutes", "Minutos", "Minutes"],
};

/** MyFitnessPal (and Gessalud export) meal names → diary meals. */
const MEAL_NAMES: Record<string, Meal> = {
  desayuno: "breakfast",
  breakfast: "breakfast",
  almuerzo: "lunch",
  comida: "lunch",
  lunch: "lunch",
  merienda: "afternoon_snack",
  cena: "dinner",
  dinner: "dinner",
  aperitivo: "snack",
  aperitivos: "snack",
  snack: "snack",
  snacks: "snack",
};

export interface NutritionRow {
  date: string;
  meal: Meal;
  kcal: number;
  fat: number;
  carbs: number;
  protein: number;
}

export interface ExerciseRow {
  date: string;
  exercise: string;
  kcal: number;
  minutes: number;
  /** 0, 1… for repeated exercises with the same name on the same day. */
  occurrence: number;
}

export interface SkippedRow {
  line: number;
  reason: string;
}

export type ParsedImport =
  | { kind: "nutrition"; rows: NutritionRow[]; skipped: SkippedRow[] }
  | { kind: "exercise"; rows: ExerciseRow[]; skipped: SkippedRow[] };

export class ImportFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportFormatError";
  }
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Reads a MyFitnessPal export and tells which file it is (by its columns). */
export function parseMfpCsv(text: string): ParsedImport {
  const [header, ...body] = parseCsv(text);
  if (!header) {
    throw new ImportFormatError("El archivo está vacío.");
  }
  const exercise = mapColumns(header, EXERCISE_COLUMNS);
  if (exercise.date >= 0 && exercise.exercise >= 0) {
    return parseExercise(body, exercise);
  }
  const nutrition = mapColumns(header, NUTRITION_COLUMNS);
  if (nutrition.date >= 0 && nutrition.meal >= 0 && nutrition.kcal >= 0) {
    return parseNutrition(body, nutrition);
  }
  throw new ImportFormatError(
    "No reconozco el archivo: necesita las columnas Fecha y Comida (nutrición) o Fecha y Ejercicio (ejercicio).",
  );
}

function parseNutrition(
  body: string[][],
  columns: Record<keyof typeof NUTRITION_COLUMNS, number>,
): ParsedImport {
  const merged = new Map<string, NutritionRow>();
  const skipped: SkippedRow[] = [];
  const cell = (row: string[], index: number) => (index >= 0 ? row[index] : undefined);
  body.forEach((row, index) => {
    const line = index + 2; // 1 = header
    const date = (cell(row, columns.date) ?? "").trim();
    if (!isIsoDate(date)) {
      skipped.push({ line, reason: `fecha no válida («${date}»)` });
      return;
    }
    const mealName = (cell(row, columns.meal) ?? "").trim();
    const meal = MEAL_NAMES[normalizeHeader(mealName)];
    if (!meal) {
      skipped.push({ line, reason: `comida desconocida («${mealName}»)` });
      return;
    }
    const values = {
      kcal: csvNumber(cell(row, columns.kcal)),
      fat: csvNumber(cell(row, columns.fat)),
      carbs: csvNumber(cell(row, columns.carbs)),
      protein: csvNumber(cell(row, columns.protein)),
    };
    const key = `${date}|${meal}`;
    const existing = merged.get(key);
    // Two rows of the same day and meal in one file are added together.
    merged.set(
      key,
      existing
        ? {
            ...existing,
            kcal: round2(existing.kcal + values.kcal),
            fat: round2(existing.fat + values.fat),
            carbs: round2(existing.carbs + values.carbs),
            protein: round2(existing.protein + values.protein),
          }
        : { date, meal, ...values },
    );
  });
  return { kind: "nutrition", rows: [...merged.values()], skipped };
}

function parseExercise(
  body: string[][],
  columns: Record<keyof typeof EXERCISE_COLUMNS, number>,
): ParsedImport {
  const rows: ExerciseRow[] = [];
  const skipped: SkippedRow[] = [];
  const seen = new Map<string, number>();
  const cell = (row: string[], index: number) => (index >= 0 ? row[index] : undefined);
  body.forEach((row, index) => {
    const line = index + 2;
    const date = (cell(row, columns.date) ?? "").trim();
    if (!isIsoDate(date)) {
      skipped.push({ line, reason: `fecha no válida («${date}»)` });
      return;
    }
    const exercise = (cell(row, columns.exercise) ?? "").trim();
    if (exercise === "") {
      skipped.push({ line, reason: "ejercicio sin nombre" });
      return;
    }
    const key = `${date}|${normalizeHeader(exercise)}`;
    const occurrence = seen.get(key) ?? 0;
    seen.set(key, occurrence + 1);
    rows.push({
      date,
      exercise,
      kcal: csvNumber(cell(row, columns.kcal)),
      minutes: csvNumber(cell(row, columns.minutes)),
      occurrence,
    });
  });
  return { kind: "exercise", rows, skipped };
}

/** What an import will do, shown before confirming. */
export interface ImportPreview {
  kind: ParsedImport["kind"];
  /** Valid rows in the file. */
  totalRows: number;
  /** Rows already imported before (skipped now). */
  alreadyImported: number;
  skipped: SkippedRow[];
  days: number;
  from: string | null;
  to: string | null;
  /** kcal eaten (nutrition) or burned (exercise) in the valid rows. */
  totalKcal: number;
  /** Sports that will be created (exercise). */
  newActivityTypes: string[];
  entries: DiaryEntry[];
  logs: ActivityLog[];
  types: ActivityType[];
}

function summary(dates: string[]) {
  const sorted = [...new Set(dates)].sort();
  return { days: sorted.length, from: sorted[0] ?? null, to: sorted[sorted.length - 1] ?? null };
}

/** Builds the records to write and counts what is new (needs the local database). */
export async function prepareImport(
  db: LocalDb,
  userId: string,
  parsed: ParsedImport,
): Promise<ImportPreview> {
  const base = {
    kind: parsed.kind,
    totalRows: parsed.rows.length,
    skipped: parsed.skipped,
    ...summary(parsed.rows.map((row) => row.date)),
    totalKcal: round2(parsed.rows.reduce((total, row) => total + row.kcal, 0)),
  };

  if (parsed.kind === "nutrition") {
    const candidates = await Promise.all(
      parsed.rows.map(async (row) => ({
        row,
        id: await deterministicId(`${userId}|import_mfp|nutrition|${row.date}|${row.meal}`),
      })),
    );
    const existing = await db.diaryEntries.bulkGet(candidates.map((item) => item.id));
    const entries: DiaryEntry[] = [];
    candidates.forEach(({ row, id }, index) => {
      if (existing[index]) {
        return; // imported before (even if deleted afterwards): never repeated
      }
      const now = nextTimestamp();
      entries.push({
        id,
        entryDate: row.date,
        meal: row.meal,
        foodId: null,
        recipeId: null,
        name: IMPORT_NAME,
        quantity: null,
        unit: null,
        servings: null,
        kcal: row.kcal,
        fat: row.fat,
        satFat: null,
        carbs: row.carbs,
        sugar: null,
        fiber: null,
        protein: row.protein,
        salt: null,
        entryTime: null,
        note: null,
        source: "import_mfp",
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        syncedAt: null,
      });
    });
    return {
      ...base,
      alreadyImported: parsed.rows.length - entries.length,
      newActivityTypes: [],
      entries,
      logs: [],
      types: [],
    };
  }

  // Exercise: find each sport by name, or create it as an own type.
  const allTypes = (await db.activityTypes.toArray()).filter((type) => type.deletedAt === null);
  const typeByName = new Map(allTypes.map((type) => [normalizeHeader(type.name), type]));
  const types: ActivityType[] = [];
  for (const row of parsed.rows) {
    const key = normalizeHeader(row.exercise);
    if (!typeByName.has(key)) {
      const id = await deterministicId(`${userId}|import_mfp|activity-type|${key}`);
      const stored = await db.activityTypes.get(id);
      const now = nextTimestamp();
      const type: ActivityType = stored ?? {
        id,
        userId,
        name: row.exercise,
        durationMinutes: null,
        calories: null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        syncedAt: null,
      };
      typeByName.set(key, type);
      if (!stored) {
        types.push(type);
      }
    }
  }

  const candidates = await Promise.all(
    parsed.rows.map(async (row) => ({
      row,
      id: await deterministicId(
        `${userId}|import_mfp|exercise|${row.date}|${normalizeHeader(row.exercise)}|${row.occurrence}`,
      ),
    })),
  );
  const existing = await db.activityLogs.bulkGet(candidates.map((item) => item.id));
  const logs: ActivityLog[] = [];
  candidates.forEach(({ row, id }, index) => {
    if (existing[index]) {
      return;
    }
    const now = nextTimestamp();
    const minutes = Math.round(row.minutes);
    logs.push({
      id,
      activityTypeId: typeByName.get(normalizeHeader(row.exercise))!.id,
      performedAt: new Date(`${row.date}T12:00:00`).toISOString(),
      completion: "complete",
      quality: null,
      note: IMPORT_NAME,
      durationMinutes: minutes >= 1 && minutes <= 1440 ? minutes : null,
      calories: row.kcal,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      syncedAt: null,
    });
  });
  // Only create the sports that new logs use.
  const usedTypes = new Set(logs.map((log) => log.activityTypeId));
  const newTypes = types.filter((type) => usedTypes.has(type.id));
  return {
    ...base,
    alreadyImported: parsed.rows.length - logs.length,
    newActivityTypes: newTypes.map((type) => type.name),
    entries: [],
    logs,
    types: newTypes,
  };
}

/** Writes the prepared records locally (the sync uploads them). */
export async function applyImport(db: LocalDb, preview: ImportPreview): Promise<number> {
  await writeRecords(db, "activityTypes", preview.types, (type) => type.id);
  await writeRecords(db, "activityLogs", preview.logs, (log) => log.id);
  await writeRecords(db, "diaryEntries", preview.entries, (entry) => entry.id);
  return preview.entries.length + preview.logs.length;
}

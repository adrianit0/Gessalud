import { DataGatewayError, invokeRest, type HttpMethod } from "@/lib/data-gateway";
import type { SavedMeal, SavedMealItem } from "@/features/diary/saved-meals";
import {
  GOALS_ID,
  isoWeekdays,
  type GoalTargets,
  type IsoWeekday,
  type MacroMode,
  type NutritionGoals,
} from "@/features/diary/goals";
import type { DayNote, DiaryEntry, EntrySource, EntryUnit, Meal } from "@/features/diary/schemas";

/**
 * Server side of the diary sync (ADR-007): `gessalud-diary-entries` and
 * `gessalud-day-notes`, each with `GET ?since=&limit=` (incremental download by
 * server cursor) and `PUT { items }` (idempotent batch upsert, newest wins).
 */

export class DiaryApiError extends Error {
  constructor(
    message: string,
    readonly isNetworkError = false,
  ) {
    super(message);
    this.name = "DiaryApiError";
  }
}

type NumericValue = number | string | null;

interface DiaryEntryRow {
  id: string;
  entry_date: string;
  meal: Meal;
  food_id: string | null;
  recipe_id: string | null;
  name: string | null;
  quantity: NumericValue;
  unit: EntryUnit | null;
  servings: NumericValue;
  kcal: NumericValue;
  fat: NumericValue;
  sat_fat: NumericValue;
  carbs: NumericValue;
  sugar: NumericValue;
  fiber: NumericValue;
  protein: NumericValue;
  salt: NumericValue;
  entry_time: string | null;
  note: string | null;
  source: EntrySource;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  synced_at: string;
}

interface DayNoteRow {
  note_date: string;
  note: string;
  updated_at: string;
  synced_at: string;
}

interface NutritionGoalsRow {
  kcal: NumericValue;
  macro_mode: MacroMode;
  carbs: NumericValue;
  fat: NumericValue;
  protein: NumericValue;
  weekdays: Record<string, unknown> | null;
  exercise_percent: NumericValue;
  updated_at: string;
  synced_at: string;
}

interface SavedMealRow {
  id: string;
  name: string;
  items: SavedMealItem[];
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  synced_at: string;
}

function toNumber(value: NumericValue): number | null {
  return value === null ? null : Number(value);
}

/** Server timestamps → the device's ISO format, so `updatedAt` values compare as strings. */
function normalizeTimestamp(value: string): string {
  return new Date(value).toISOString();
}

export function toDiaryEntry(row: DiaryEntryRow): DiaryEntry {
  return {
    id: row.id,
    entryDate: row.entry_date,
    meal: row.meal,
    foodId: row.food_id,
    recipeId: row.recipe_id,
    name: row.name,
    quantity: toNumber(row.quantity),
    unit: row.unit,
    servings: toNumber(row.servings),
    kcal: toNumber(row.kcal) ?? 0,
    fat: toNumber(row.fat),
    satFat: toNumber(row.sat_fat),
    carbs: toNumber(row.carbs),
    sugar: toNumber(row.sugar),
    fiber: toNumber(row.fiber),
    protein: toNumber(row.protein),
    salt: toNumber(row.salt),
    // Postgres `time` comes as HH:MM:SS.
    entryTime: row.entry_time ? row.entry_time.slice(0, 5) : null,
    note: row.note,
    source: row.source,
    createdAt: normalizeTimestamp(row.created_at),
    updatedAt: normalizeTimestamp(row.updated_at),
    deletedAt: row.deleted_at ? normalizeTimestamp(row.deleted_at) : null,
    // Kept verbatim: it is the server cursor (microsecond precision).
    syncedAt: row.synced_at,
  };
}

export function toSavedMeal(row: SavedMealRow): SavedMeal {
  return {
    id: row.id,
    name: row.name,
    items: Array.isArray(row.items) ? row.items : [],
    createdAt: normalizeTimestamp(row.created_at),
    updatedAt: normalizeTimestamp(row.updated_at),
    deletedAt: row.deleted_at ? normalizeTimestamp(row.deleted_at) : null,
    syncedAt: row.synced_at,
  };
}

export function toDayNote(row: DayNoteRow): DayNote {
  return {
    noteDate: row.note_date,
    note: row.note,
    updatedAt: normalizeTimestamp(row.updated_at),
    syncedAt: row.synced_at,
  };
}

/** A weekday goal from the jsonb column; anything malformed is dropped. */
function toGoalTargets(value: unknown): GoalTargets | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const raw = value as Record<string, unknown>;
  const numbers = [raw.kcal, raw.carbs, raw.fat, raw.protein].map(Number);
  if (numbers.some((number) => !Number.isFinite(number) || number < 0)) {
    return null;
  }
  const [kcal, carbs, fat, protein] = numbers;
  const macroMode: MacroMode = raw.macroMode === "grams" ? "grams" : "percent";
  return { kcal, macroMode, carbs, fat, protein };
}

export function toNutritionGoals(row: NutritionGoalsRow): NutritionGoals {
  const weekdays: Partial<Record<IsoWeekday, GoalTargets>> = {};
  for (const weekday of isoWeekdays) {
    const targets = toGoalTargets(row.weekdays?.[weekday]);
    if (targets) {
      weekdays[weekday] = targets;
    }
  }
  return {
    id: GOALS_ID,
    kcal: toNumber(row.kcal) ?? 0,
    macroMode: row.macro_mode === "grams" ? "grams" : "percent",
    carbs: toNumber(row.carbs) ?? 0,
    fat: toNumber(row.fat) ?? 0,
    protein: toNumber(row.protein) ?? 0,
    weekdays,
    exercisePercent: toNumber(row.exercise_percent) ?? 100,
    updatedAt: normalizeTimestamp(row.updated_at),
    syncedAt: row.synced_at,
  };
}

async function call<T>(
  functionName: string,
  method: HttpMethod,
  body?: Record<string, unknown>,
  query?: Record<string, string>,
): Promise<T> {
  try {
    return await invokeRest<T>(functionName, method, body, query);
  } catch (error) {
    if (error instanceof DataGatewayError) {
      throw new DiaryApiError(error.message, error.isNetworkError);
    }
    throw new DiaryApiError(error instanceof Error ? error.message : "Error inesperado");
  }
}

function pageQuery(since: string | null, limit: number): Record<string, string> {
  return since ? { since, limit: String(limit) } : { limit: String(limit) };
}

export async function pullDiaryEntries(since: string | null, limit: number): Promise<DiaryEntry[]> {
  const rows = await call<DiaryEntryRow[]>(
    "gessalud-diary-entries",
    "GET",
    undefined,
    pageQuery(since, limit),
  );
  return rows.map(toDiaryEntry);
}

/** Sends the current state of the given entries (the server keeps the newest). */
export async function pushDiaryEntries(entries: DiaryEntry[]): Promise<void> {
  // The server cursor is the server's own field: never sent.
  const items = entries.map((entry) => {
    const item: Partial<DiaryEntry> = { ...entry };
    delete item.syncedAt;
    return item;
  });
  await call<null>("gessalud-diary-entries", "PUT", { items });
}

export async function pullDayNotes(since: string | null, limit: number): Promise<DayNote[]> {
  const rows = await call<DayNoteRow[]>(
    "gessalud-day-notes",
    "GET",
    undefined,
    pageQuery(since, limit),
  );
  return rows.map(toDayNote);
}

export async function pushDayNotes(notes: DayNote[]): Promise<void> {
  const items = notes.map(({ noteDate, note, updatedAt }) => ({ noteDate, note, updatedAt }));
  await call<null>("gessalud-day-notes", "PUT", { items });
}

export async function pullSavedMeals(since: string | null, limit: number): Promise<SavedMeal[]> {
  const rows = await call<SavedMealRow[]>(
    "gessalud-saved-meals",
    "GET",
    undefined,
    pageQuery(since, limit),
  );
  return rows.map(toSavedMeal);
}

export async function pushSavedMeals(meals: SavedMeal[]): Promise<void> {
  const items = meals.map(({ id, name, items: mealItems, createdAt, updatedAt, deletedAt }) => ({
    id,
    name,
    items: mealItems,
    createdAt,
    updatedAt,
    deletedAt,
  }));
  await call<null>("gessalud-saved-meals", "PUT", { items });
}

export async function pullNutritionGoals(
  since: string | null,
  limit: number,
): Promise<NutritionGoals[]> {
  const rows = await call<NutritionGoalsRow[]>(
    "gessalud-nutrition-goals",
    "GET",
    undefined,
    pageQuery(since, limit),
  );
  return rows.map(toNutritionGoals);
}

export async function pushNutritionGoals(records: NutritionGoals[]): Promise<void> {
  // One record per user: the server keys it by user, so the local id stays here.
  const items = records.map((record) => {
    const item: Partial<NutritionGoals> = { ...record };
    delete item.id;
    delete item.syncedAt;
    return item;
  });
  await call<null>("gessalud-nutrition-goals", "PUT", { items });
}

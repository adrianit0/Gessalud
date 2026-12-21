import Dexie, { type Table } from "dexie";
import type { ActivityLog, ActivityType } from "@/features/activity/api";
import type { SavedMeal } from "@/features/diary/saved-meals";
import type { NutritionGoals } from "@/features/diary/goals";
import type { DayNote, DiaryEntry } from "@/features/diary/schemas";
import type { Food } from "@/features/foods/api";
import type { GymExercise, GymRoutine, GymWorkout } from "@/features/gym/api";
import type { ActiveWorkout } from "@/features/gym/active-workout";
import type { LocalRecipe, RecipeRating } from "@/features/recipes/api";
import type { ScanRecord } from "@/features/scanner/history";

/**
 * Record type of each synced table (ADR-007). Order of the keys is not the
 * sync order: see `SYNC_ORDER` in sync.ts.
 */
export interface SyncRecordMap {
  foods: Food;
  recipes: LocalRecipe;
  recipeRatings: RecipeRating;
  activityTypes: ActivityType;
  activityLogs: ActivityLog;
  gymExercises: GymExercise;
  gymRoutines: GymRoutine;
  gymWorkouts: GymWorkout;
  savedMeals: SavedMeal;
  diaryEntries: DiaryEntry;
  dayNotes: DayNote;
  nutritionGoals: NutritionGoals;
}

/** Local tables that sync with the server. */
export type SyncTable = keyof SyncRecordMap;

/**
 * Pending-change marker: which record changed and at what `updatedAt`. The
 * sync pushes the record's current state, so several edits upload as one; a
 * marker is cleared only if the record did not change again during the push.
 */
export interface SyncMarker {
  table: SyncTable;
  key: string;
  updatedAt: string;
}

/** Download cursor per resource: the server `synced_at` of the last row received. */
export interface SyncStateRow {
  resource: SyncTable;
  cursor: string | null;
}

/**
 * A recipe step photo taken without connection (It-10): kept on the device
 * under its final Storage path and uploaded before the recipe is pushed.
 */
export interface PendingUpload {
  path: string;
  blob: Blob;
  contentType: string;
  createdAt: string;
}

/**
 * A change the server refused for a reason other than the network (It-10).
 * It leaves the queue so it never blocks the rest; it is retried if the
 * record changes again. Shown by the sync indicator.
 */
export interface SyncIssue {
  table: SyncTable | "photos";
  key: string;
  message: string;
  at: string;
}

/**
 * Local database (Dexie over IndexedDB) of the offline-first domain: nutrition
 * diary, foods, recipes and physical activity. One per user so a shared device
 * never mixes accounts. The UI reads from here; the server stays the primary
 * copy and is reconciled by `sync.ts`.
 */
export class LocalDb extends Dexie {
  diaryEntries!: Table<DiaryEntry, string>;
  dayNotes!: Table<DayNote, string>;
  nutritionGoals!: Table<NutritionGoals, string>;
  savedMeals!: Table<SavedMeal, string>;
  foods!: Table<Food, string>;
  recipes!: Table<LocalRecipe, string>;
  recipeRatings!: Table<RecipeRating, string>;
  activityTypes!: Table<ActivityType, string>;
  activityLogs!: Table<ActivityLog, string>;
  pendingUploads!: Table<PendingUpload, string>;
  syncIssues!: Table<SyncIssue, [string, string]>;
  syncQueue!: Table<SyncMarker, [SyncTable, string]>;
  syncState!: Table<SyncStateRow, SyncTable>;
  /** Barcode scan history (It-16): device only, never synced (ADR-009). */
  scannedProducts!: Table<ScanRecord, string>;
  gymExercises!: Table<GymExercise, string>;
  gymRoutines!: Table<GymRoutine, string>;
  gymWorkouts!: Table<GymWorkout, string>;
  /** Gym workout in progress (It-19): device only, never synced (ADR-010, DG-2). */
  activeWorkout!: Table<ActiveWorkout, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      diaryEntries: "id, entryDate",
      dayNotes: "noteDate",
      syncQueue: "[table+key], table",
      syncState: "resource",
    });
    // It-9: saved meals (items embedded, synced as one record).
    this.version(2).stores({
      savedMeals: "id",
    });
    // It-10: foods, recipes, ratings and activity, plus pending photos and
    // changes the server refused.
    this.version(3).stores({
      foods: "id",
      recipes: "id",
      recipeRatings: "id, recipeId",
      activityTypes: "id",
      activityLogs: "id",
      pendingUploads: "path",
      syncIssues: "[table+key]",
    });
    // It-12: nutrition goals (one record per user).
    this.version(4).stores({
      nutritionGoals: "id",
    });
    // It-16: barcode scan history, kept only on the device (not a SyncTable).
    this.version(5).stores({
      scannedProducts: "barcode, lastScannedAt",
    });
    // It-19: gym exercises, routines and workouts (synced) and the workout in
    // progress, kept only on the device (not a SyncTable, ADR-010).
    this.version(6).stores({
      gymExercises: "id",
      gymRoutines: "id",
      gymWorkouts: "id",
      activeWorkout: "id",
    });
  }
}

export function localDbName(userId: string): string {
  return `gessalud-local-${userId}`;
}

const instances = new Map<string, LocalDb>();

/** Opens (once per session) the local database of a user. */
export function openLocalDb(userId: string): LocalDb {
  const name = localDbName(userId);
  let db = instances.get(name);
  if (!db) {
    db = new LocalDb(name);
    instances.set(name, db);
  }
  return db;
}

/**
 * Writes a record and marks it pending in one transaction (local-first,
 * ADR-007). Every repository goes through here.
 */
export async function writeRecord<K extends SyncTable>(
  db: LocalDb,
  table: K,
  key: string,
  record: SyncRecordMap[K],
): Promise<void> {
  const target = db.table<SyncRecordMap[K], string>(table);
  await db.transaction("rw", target, db.syncQueue, async () => {
    await target.put(record);
    await db.syncQueue.put({ table, key, updatedAt: record.updatedAt });
  });
}

/** Bulk version of `writeRecord` (imports): one transaction for all records. */
export async function writeRecords<K extends SyncTable>(
  db: LocalDb,
  table: K,
  records: SyncRecordMap[K][],
  keyOf: (record: SyncRecordMap[K]) => string,
): Promise<void> {
  if (records.length === 0) {
    return;
  }
  const target = db.table<SyncRecordMap[K], string>(table);
  await db.transaction("rw", target, db.syncQueue, async () => {
    await target.bulkPut(records);
    await db.syncQueue.bulkPut(
      records.map((record) => ({ table, key: keyOf(record), updatedAt: record.updatedAt })),
    );
  });
}

import Dexie, { type Table } from "dexie";
import type { SavedMeal } from "@/features/diary/saved-meals";
import type { DayNote, DiaryEntry } from "@/features/diary/schemas";

/** Local tables that sync with the server (ADR-007). */
export type SyncTable = "diaryEntries" | "dayNotes" | "savedMeals";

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
 * Local nutrition database (Dexie over IndexedDB), one per user so a shared
 * device never mixes accounts. The UI reads from here; the server stays the
 * primary copy and is reconciled by `sync.ts`.
 */
export class LocalDb extends Dexie {
  diaryEntries!: Table<DiaryEntry, string>;
  dayNotes!: Table<DayNote, string>;
  savedMeals!: Table<SavedMeal, string>;
  syncQueue!: Table<SyncMarker, [SyncTable, string]>;
  syncState!: Table<SyncStateRow, SyncTable>;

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

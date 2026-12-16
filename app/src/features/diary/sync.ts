import {
  pullDayNotes,
  pullDiaryEntries,
  pullSavedMeals,
  pushDayNotes,
  pushDiaryEntries,
  pushSavedMeals,
} from "@/features/diary/api";
import type { SavedMeal } from "@/features/diary/saved-meals";
import type { LocalDb, SyncMarker, SyncTable } from "@/features/diary/local-db";
import type { DayNote, DiaryEntry } from "@/features/diary/schemas";

/**
 * Sync engine (ADR-007). For each resource: push the pending markers (current
 * record state, in batches), then pull what changed on the server since the
 * last cursor, page by page. Conflicts: the newest `updatedAt` wins — on the
 * server (SQL upsert) and here (a pulled row never overwrites a newer pending
 * local change).
 */

export const PAGE_SIZE = 500;
export const BATCH_SIZE = 200;

export interface SyncApi {
  pullDiaryEntries: (since: string | null, limit: number) => Promise<DiaryEntry[]>;
  pushDiaryEntries: (entries: DiaryEntry[]) => Promise<void>;
  pullDayNotes: (since: string | null, limit: number) => Promise<DayNote[]>;
  pushDayNotes: (notes: DayNote[]) => Promise<void>;
  pullSavedMeals: (since: string | null, limit: number) => Promise<SavedMeal[]>;
  pushSavedMeals: (meals: SavedMeal[]) => Promise<void>;
}

export const serverSyncApi: SyncApi = {
  pullDiaryEntries,
  pushDiaryEntries,
  pullDayNotes,
  pushDayNotes,
  pullSavedMeals,
  pushSavedMeals,
};

interface Syncable {
  updatedAt: string;
  syncedAt: string | null;
}

interface ResourceSpec<T extends Syncable> {
  table: SyncTable;
  keyOf: (record: T) => string;
  pull: (api: SyncApi, since: string | null, limit: number) => Promise<T[]>;
  push: (api: SyncApi, records: T[]) => Promise<void>;
}

const diaryEntriesSpec: ResourceSpec<DiaryEntry> = {
  table: "diaryEntries",
  keyOf: (entry) => entry.id,
  pull: (api, since, limit) => api.pullDiaryEntries(since, limit),
  push: (api, records) => api.pushDiaryEntries(records),
};

const dayNotesSpec: ResourceSpec<DayNote> = {
  table: "dayNotes",
  keyOf: (note) => note.noteDate,
  pull: (api, since, limit) => api.pullDayNotes(since, limit),
  push: (api, records) => api.pushDayNotes(records),
};

const savedMealsSpec: ResourceSpec<SavedMeal> = {
  table: "savedMeals",
  keyOf: (meal) => meal.id,
  pull: (api, since, limit) => api.pullSavedMeals(since, limit),
  push: (api, records) => api.pushSavedMeals(records),
};

function tableOf<T>(db: LocalDb, table: SyncTable) {
  return db.table<T, string>(table);
}

async function pushResource<T extends Syncable>(
  db: LocalDb,
  api: SyncApi,
  spec: ResourceSpec<T>,
): Promise<number> {
  const markers = await db.syncQueue.where("table").equals(spec.table).toArray();
  if (markers.length === 0) {
    return 0;
  }
  const table = tableOf<T>(db, spec.table);
  const records = (await table.bulkGet(markers.map((marker) => marker.key))).filter(
    (record): record is T => record !== undefined,
  );

  for (let start = 0; start < records.length; start += BATCH_SIZE) {
    await spec.push(api, records.slice(start, start + BATCH_SIZE));
  }

  // Clear only the markers whose record did not change again meanwhile.
  await db.transaction("rw", db.syncQueue, async () => {
    for (const marker of markers) {
      const current = await db.syncQueue.get([marker.table, marker.key]);
      if (current && current.updatedAt === marker.updatedAt) {
        await db.syncQueue.delete([marker.table, marker.key]);
      }
    }
  });
  return records.length;
}

/** Applies pulled rows locally unless a newer change is still pending here. */
export async function applyRemote<T extends Syncable>(
  db: LocalDb,
  spec: Pick<ResourceSpec<T>, "table" | "keyOf">,
  rows: T[],
): Promise<void> {
  const table = tableOf<T>(db, spec.table);
  await db.transaction("rw", table, db.syncQueue, async () => {
    for (const row of rows) {
      const key = spec.keyOf(row);
      const pending: SyncMarker | undefined = await db.syncQueue.get([spec.table, key]);
      if (pending && pending.updatedAt > row.updatedAt) {
        continue; // local change is newer: it will be pushed and win on the server
      }
      await table.put(row);
      if (pending) {
        // The server already has this version (or a newer one): nothing left to push.
        await db.syncQueue.delete([spec.table, key]);
      }
    }
  });
}

async function pullResource<T extends Syncable>(
  db: LocalDb,
  api: SyncApi,
  spec: ResourceSpec<T>,
): Promise<number> {
  let cursor = (await db.syncState.get(spec.table))?.cursor ?? null;
  let received = 0;
  for (;;) {
    const page = await spec.pull(api, cursor, PAGE_SIZE);
    if (page.length > 0) {
      await applyRemote(db, spec, page);
      cursor = page[page.length - 1].syncedAt ?? cursor;
      await db.syncState.put({ resource: spec.table, cursor });
      received += page.length;
    }
    if (page.length < PAGE_SIZE) {
      return received;
    }
  }
}

export interface SyncResult {
  pushed: number;
  pulled: number;
}

/** One full sync pass: push pending changes, then pull server changes. */
export async function syncAll(db: LocalDb, api: SyncApi = serverSyncApi): Promise<SyncResult> {
  const pushedEntries = await pushResource(db, api, diaryEntriesSpec);
  const pulledEntries = await pullResource(db, api, diaryEntriesSpec);
  const pushedNotes = await pushResource(db, api, dayNotesSpec);
  const pulledNotes = await pullResource(db, api, dayNotesSpec);
  const pushedMeals = await pushResource(db, api, savedMealsSpec);
  const pulledMeals = await pullResource(db, api, savedMealsSpec);
  return {
    pushed: pushedEntries + pushedNotes + pushedMeals,
    pulled: pulledEntries + pulledNotes + pulledMeals,
  };
}

/** Number of records waiting to be uploaded. */
export function pendingChanges(db: LocalDb): Promise<number> {
  return db.syncQueue.count();
}

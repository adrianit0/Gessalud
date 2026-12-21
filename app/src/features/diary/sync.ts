import {
  pullActivityLogs,
  pullActivityTypes,
  pushActivityLogs,
  pushActivityTypes,
} from "@/features/activity/api";
import {
  pullDayNotes,
  pullDiaryEntries,
  pullNutritionGoals,
  pullSavedMeals,
  pushDayNotes,
  pushDiaryEntries,
  pushNutritionGoals,
  pushSavedMeals,
} from "@/features/diary/api";
import type {
  LocalDb,
  PendingUpload,
  SyncMarker,
  SyncRecordMap,
  SyncTable,
} from "@/features/diary/local-db";
import { pullFoods, pushFoods } from "@/features/foods/api";
import {
  pullGymExercises,
  pullGymRoutines,
  pullGymWorkouts,
  pushGymExercises,
  pushGymRoutines,
  pushGymWorkouts,
} from "@/features/gym/api";
import {
  pullRecipeRatings,
  pullRecipes,
  pushRecipeRatings,
  pushRecipes,
  uploadPendingPhoto,
} from "@/features/recipes/api";

/**
 * Sync engine (ADR-007, extended in It-10). One pass:
 *   1. uploads, in dependency order (foods before recipes, recipes before the
 *      diary…), the current state of every pending record, in batches; step
 *      photos taken offline go up right before the recipes;
 *   2. downloads, per resource, what changed on the server since its cursor.
 * Conflicts: the newest `updatedAt` wins — on the server (SQL upsert) and here
 * (a pulled row never overwrites a newer pending local change).
 * A batch the server refuses for a reason other than the network is retried
 * record by record; records that still fail become sync issues instead of
 * blocking the queue.
 */

export const PAGE_SIZE = 500;
export const BATCH_SIZE = 200;

/** Upload/download order: every table only references the ones before it. */
export const SYNC_ORDER: SyncTable[] = [
  "foods",
  "recipes",
  "recipeRatings",
  "activityTypes",
  "activityLogs",
  // It-19: workouts point to the activity log created on finishing (pushed
  // just before in the same pass); routines and workouts to exercises.
  "gymExercises",
  "gymRoutines",
  "gymWorkouts",
  "savedMeals",
  "diaryEntries",
  "dayNotes",
  "nutritionGoals",
];

export interface ResourceApi<T> {
  pull: (since: string | null, limit: number) => Promise<T[]>;
  push: (records: T[]) => Promise<void>;
}

export type SyncApi = { [K in SyncTable]: ResourceApi<SyncRecordMap[K]> } & {
  uploadPhoto: (upload: PendingUpload) => Promise<void>;
};

export const serverSyncApi: SyncApi = {
  foods: { pull: pullFoods, push: pushFoods },
  recipes: { pull: pullRecipes, push: pushRecipes },
  recipeRatings: { pull: pullRecipeRatings, push: pushRecipeRatings },
  activityTypes: { pull: pullActivityTypes, push: pushActivityTypes },
  activityLogs: { pull: pullActivityLogs, push: pushActivityLogs },
  gymExercises: { pull: pullGymExercises, push: pushGymExercises },
  gymRoutines: { pull: pullGymRoutines, push: pushGymRoutines },
  gymWorkouts: { pull: pullGymWorkouts, push: pushGymWorkouts },
  savedMeals: { pull: pullSavedMeals, push: pushSavedMeals },
  diaryEntries: { pull: pullDiaryEntries, push: pushDiaryEntries },
  dayNotes: { pull: pullDayNotes, push: pushDayNotes },
  nutritionGoals: { pull: pullNutritionGoals, push: pushNutritionGoals },
  uploadPhoto: uploadPendingPhoto,
};

interface Syncable {
  updatedAt: string;
  syncedAt: string | null;
}

/** Key of a record in its table (day notes are keyed by date). */
export function keyOf(table: SyncTable, record: object): string {
  if (table === "dayNotes") {
    return (record as { noteDate: string }).noteDate;
  }
  return (record as { id: string }).id;
}

export function isNetworkError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "isNetworkError" in error &&
    Boolean((error as { isNetworkError: unknown }).isNetworkError)
  );
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Error desconocido";
}

function tableOf<T>(db: LocalDb, table: SyncTable) {
  return db.table<T, string>(table);
}

/**
 * Pushes records; on a non-network failure retries them one by one and
 * returns the ones the server keeps refusing (with the reason).
 */
async function pushIsolating<T>(
  push: (records: T[]) => Promise<void>,
  records: T[],
): Promise<{ record: T; message: string }[]> {
  try {
    await push(records);
    return [];
  } catch (error) {
    if (isNetworkError(error)) {
      throw error;
    }
    if (records.length === 1) {
      return [{ record: records[0], message: messageOf(error) }];
    }
    const refused: { record: T; message: string }[] = [];
    for (const record of records) {
      refused.push(...(await pushIsolating(push, [record])));
    }
    return refused;
  }
}

async function pushResource<K extends SyncTable>(
  db: LocalDb,
  api: SyncApi,
  table: K,
): Promise<number> {
  const markers = await db.syncQueue.where("table").equals(table).toArray();
  if (markers.length === 0) {
    return 0;
  }
  const records = (
    await tableOf<SyncRecordMap[K]>(db, table).bulkGet(markers.map((marker) => marker.key))
  ).filter((record): record is SyncRecordMap[K] => record !== undefined);
  const resource = api[table] as unknown as ResourceApi<SyncRecordMap[K]>;

  const refused = new Map<string, string>();
  for (let start = 0; start < records.length; start += BATCH_SIZE) {
    const batch = records.slice(start, start + BATCH_SIZE);
    for (const { record, message } of await pushIsolating(resource.push, batch)) {
      refused.set(keyOf(table, record), message);
    }
  }

  // Clear the markers whose record did not change again meanwhile; refused
  // records become issues, accepted ones clear any previous issue.
  const now = new Date().toISOString();
  await db.transaction("rw", db.syncQueue, db.syncIssues, async () => {
    for (const marker of markers) {
      const current = await db.syncQueue.get([marker.table, marker.key]);
      if (current && current.updatedAt === marker.updatedAt) {
        await db.syncQueue.delete([marker.table, marker.key]);
      }
      const message = refused.get(marker.key);
      if (message) {
        await db.syncIssues.put({ table, key: marker.key, message, at: now });
      } else {
        await db.syncIssues.delete([table, marker.key]);
      }
    }
  });
  return records.length - refused.size;
}

/** Uploads the step photos taken offline (before the recipes that use them). */
async function uploadPhotos(db: LocalDb, api: SyncApi): Promise<number> {
  const uploads = await db.pendingUploads.toArray();
  let uploaded = 0;
  for (const upload of uploads) {
    try {
      await api.uploadPhoto(upload);
      await db.pendingUploads.delete(upload.path);
      await db.syncIssues.delete(["photos", upload.path]);
      uploaded += 1;
    } catch (error) {
      if (isNetworkError(error)) {
        throw error;
      }
      await db.syncIssues.put({
        table: "photos",
        key: upload.path,
        message: messageOf(error),
        at: new Date().toISOString(),
      });
    }
  }
  return uploaded;
}

/** Applies pulled rows locally unless a newer change is still pending here. */
export async function applyRemote<T extends Syncable>(
  db: LocalDb,
  table: SyncTable,
  rows: T[],
): Promise<void> {
  const target = tableOf<T>(db, table);
  await db.transaction("rw", target, db.syncQueue, async () => {
    for (const row of rows) {
      const key = keyOf(table, row);
      const pending: SyncMarker | undefined = await db.syncQueue.get([table, key]);
      if (pending && pending.updatedAt > row.updatedAt) {
        continue; // local change is newer: it will be pushed and win on the server
      }
      await target.put(row);
      if (pending) {
        // The server already has this version (or a newer one): nothing left to push.
        await db.syncQueue.delete([table, key]);
      }
    }
  });
}

async function pullResource<K extends SyncTable>(
  db: LocalDb,
  api: SyncApi,
  table: K,
): Promise<number> {
  const resource = api[table] as unknown as ResourceApi<SyncRecordMap[K]>;
  let cursor = (await db.syncState.get(table))?.cursor ?? null;
  let received = 0;
  for (;;) {
    const page = await resource.pull(cursor, PAGE_SIZE);
    if (page.length > 0) {
      await applyRemote(db, table, page);
      cursor = page[page.length - 1].syncedAt ?? cursor;
      await db.syncState.put({ resource: table, cursor });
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
  photos: number;
}

/**
 * Uploads everything pending, in order. Only the resources with changes are
 * called, so with nothing pending it makes no request at all.
 */
export async function pushAll(
  db: LocalDb,
  api: SyncApi = serverSyncApi,
): Promise<Omit<SyncResult, "pulled">> {
  let pushed = 0;
  let photos = 0;
  for (const table of SYNC_ORDER) {
    if (table === "recipes") {
      photos = await uploadPhotos(db, api);
    }
    pushed += await pushResource(db, api, table);
  }
  return { pushed, photos };
}

/**
 * One full sync pass: push everything pending (in order), then pull every
 * resource (one request each). Reserved for opening the app and the
 * "Actualizar" button, to save Edge Function invocations.
 */
export async function syncAll(db: LocalDb, api: SyncApi = serverSyncApi): Promise<SyncResult> {
  const { pushed, photos } = await pushAll(db, api);
  let pulled = 0;
  for (const table of SYNC_ORDER) {
    pulled += await pullResource(db, api, table);
  }
  return { pushed, pulled, photos };
}

/** Number of records (and photos) waiting to be uploaded. */
export async function pendingChanges(db: LocalDb): Promise<number> {
  return (await db.syncQueue.count()) + (await db.pendingUploads.count());
}

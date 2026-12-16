// @vitest-environment node
import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createActivityLog, createActivityType } from "@/features/activity/repository";
import { LocalDb, type PendingUpload, type SyncTable } from "@/features/diary/local-db";
import {
  createEntry,
  deleteEntry,
  listDayEntries,
  restoreEntry,
  saveDayNote,
  saveNutritionGoals,
  updateEntry,
} from "@/features/diary/repository";
import { DEFAULT_NUTRITION_GOALS, GOALS_ID } from "@/features/diary/goals";
import type { NewEntryInput } from "@/features/diary/schemas";
import {
  applyRemote,
  hasPulledAll,
  keyOf,
  PAGE_SIZE,
  pushAll,
  SYNC_ORDER,
  syncAll,
  type ResourceApi,
  type SyncApi,
} from "@/features/diary/sync";
import { createFood, DuplicateNameError } from "@/features/foods/repository";
import { addRecipeRating, createRecipe, stageStepPhoto } from "@/features/recipes/repository";

// The engine runs against an in-memory server; no Supabase client needed.
vi.mock("@/lib/supabase", () => ({ supabase: {} }));

const input: NewEntryInput = {
  entryDate: "2026-12-16",
  meal: "breakfast",
  foodId: null,
  recipeId: null,
  name: "Tostadas",
  quantity: null,
  unit: null,
  servings: null,
  kcal: 320,
  fat: 9,
  satFat: null,
  carbs: 45,
  sugar: null,
  fiber: null,
  protein: 11,
  salt: null,
  entryTime: "08:15",
  note: null,
  source: "quick",
};

type Row = { updatedAt: string; syncedAt: string | null } & Record<string, unknown>;

/**
 * In-memory stand-in for the sync Edge Functions, with the SQL rules: newest
 * updatedAt wins, every accepted write gets a fresh server cursor, and the
 * calls are logged so tests can check the upload order.
 */
class FakeServer {
  stores = new Map<SyncTable, Map<string, Row>>();
  photos = new Map<string, Blob>();
  calls: string[] = [];
  /** Downloads requested, by resource (one Edge Function call each). */
  pulls: string[] = [];
  offline = false;
  /** Records a resource refuses (e.g. a constraint), by key. */
  refuse = new Set<string>();
  onPush: (() => Promise<void>) | null = null;
  private clock = 0;

  store(table: SyncTable): Map<string, Row> {
    let store = this.stores.get(table);
    if (!store) {
      store = new Map();
      this.stores.set(table, store);
    }
    return store;
  }

  private nextCursor(): string {
    this.clock += 1;
    return `2026-12-16T00:00:00.${String(this.clock).padStart(6, "0")}+00:00`;
  }

  write(table: SyncTable, row: Row) {
    const store = this.store(table);
    const key = keyOf(table, row);
    const existing = store.get(key);
    if (!existing || existing.updatedAt < row.updatedAt) {
      store.set(key, { ...row, syncedAt: this.nextCursor() });
    }
  }

  private networkError() {
    return Object.assign(new Error("Failed to fetch"), { isNetworkError: true });
  }

  resource(table: SyncTable): ResourceApi<Row> {
    return {
      pull: async (since, limit) => {
        if (this.offline) {
          throw this.networkError();
        }
        this.pulls.push(table);
        return [...this.store(table).values()]
          .filter((row) => since === null || (row.syncedAt ?? "") > since)
          .sort((a, b) => ((a.syncedAt ?? "") < (b.syncedAt ?? "") ? -1 : 1))
          .slice(0, limit);
      },
      push: async (records) => {
        if (this.offline) {
          throw this.networkError();
        }
        this.calls.push(table);
        await this.onPush?.();
        if (records.some((record) => this.refuse.has(keyOf(table, record)))) {
          throw new Error("violates check constraint");
        }
        records.forEach((record) => this.write(table, { ...record }));
      },
    };
  }

  api(): SyncApi {
    const api = Object.fromEntries(SYNC_ORDER.map((table) => [table, this.resource(table)]));
    return {
      ...api,
      uploadPhoto: async (upload: PendingUpload) => {
        if (this.offline) {
          throw this.networkError();
        }
        this.calls.push("photo");
        this.photos.set(upload.path, upload.blob);
      },
    } as unknown as SyncApi;
  }
}

const dbs: LocalDb[] = [];
function freshDb(): LocalDb {
  const db = new LocalDb(`test-${Math.random().toString(36).slice(2)}`);
  dbs.push(db);
  return db;
}

afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()));
});

describe("local-first writes", () => {
  it("stores the entry locally and marks it as pending", async () => {
    const db = freshDb();
    const entry = await createEntry(db, input);
    expect(entry.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(await db.diaryEntries.get(entry.id)).toMatchObject({ kcal: 320, deletedAt: null });
    expect(await db.syncQueue.count()).toBe(1);
  });

  it("soft-deletes and restores (undo) without losing the entry", async () => {
    const db = freshDb();
    const entry = await createEntry(db, input);
    await deleteEntry(db, entry.id);
    expect(await listDayEntries(db, "2026-12-16")).toHaveLength(0);
    await restoreEntry(db, entry.id);
    expect(await listDayEntries(db, "2026-12-16")).toHaveLength(1);
  });

  it("gives every change a strictly newer updatedAt", async () => {
    const db = freshDb();
    const created = await createEntry(db, input);
    const edited = await updateEntry(db, created.id, { kcal: 300 });
    expect(edited.updatedAt > created.updatedAt).toBe(true);
  });

  it("refuses a repeated food name on the device", async () => {
    const db = freshDb();
    const base = { unit: "gr" as const, caloriesReference: 350, caloriesPending: false };
    await createFood(db, { ...base, name: "Arroz" });
    await expect(createFood(db, { ...base, name: "  ARROZ " })).rejects.toBeInstanceOf(
      DuplicateNameError,
    );
  });
});

describe("syncAll", () => {
  it("airplane mode: 3 meals offline, reopen, reconnect → all on the server, no duplicates", async () => {
    const server = new FakeServer();
    server.offline = true;
    const db = freshDb();
    await createEntry(db, input);
    await createEntry(db, { ...input, meal: "lunch", kcal: 700 });
    await createEntry(db, { ...input, meal: "dinner", kcal: 1650 });
    await expect(syncAll(db, server.api())).rejects.toThrow("Failed to fetch");
    expect(await db.syncQueue.count()).toBe(3);

    // "Close and reopen the app": a new handle on the same local database.
    const name = db.name;
    db.close();
    const reopened = new LocalDb(name);
    dbs.push(reopened);
    expect(await listDayEntries(reopened, "2026-12-16")).toHaveLength(3);

    server.offline = false;
    await syncAll(reopened, server.api());
    await syncAll(reopened, server.api()); // a second pass changes nothing
    expect(server.store("diaryEntries").size).toBe(3);
    expect(await reopened.syncQueue.count()).toBe(0);
    expect(await reopened.diaryEntries.count()).toBe(3);
  });

  it("uploads in dependency order: foods, photos, recipes, ratings, activity, diary", async () => {
    const server = new FakeServer();
    const db = freshDb();
    const food = await createFood(db, {
      name: "Avena",
      unit: "gr",
      caloriesReference: 375,
      caloriesPending: false,
    });
    const photo = new File(["jpeg-bytes"], "plato.jpg", { type: "image/jpeg" });
    const path = await stageStepPhoto(db, "user-1", photo);
    const recipe = await createRecipe(
      db,
      { name: "Gachas", description: null, servings: 2, prepMinutes: 10 },
      false,
      [{ foodId: food.id, quantity: 80 }],
      [{ instruction: "Hervir", imagePath: path }],
    );
    await addRecipeRating(db, recipe.id, 5, null);
    const type = await createActivityType(db, "user-1", {
      name: "Pádel",
      durationMinutes: 90,
      calories: 600,
    });
    await createActivityLog(db, {
      activityTypeId: type.id,
      performedAt: new Date("2026-12-16T12:00:00").toISOString(),
      completion: "complete",
      quality: 4,
      note: null,
      durationMinutes: 90,
      calories: 600,
    });
    await createEntry(db, { ...input, foodId: food.id, recipeId: null });
    await saveDayNote(db, "2026-12-16", "Nota");

    const result = await syncAll(db, server.api());
    expect(server.calls).toEqual([
      "foods",
      "photo",
      "recipes",
      "recipeRatings",
      "activityTypes",
      "activityLogs",
      "diaryEntries",
      "dayNotes",
    ]);
    expect(result).toMatchObject({ pushed: 7, photos: 1 });
    expect(server.photos.has(path)).toBe(true);
    expect(await db.pendingUploads.count()).toBe(0);
    expect(server.store("recipes").get(recipe.id)).toMatchObject({
      steps: [expect.objectContaining({ imagePath: path })],
    });
  });

  it("keeps changes pending while offline and sends them later", async () => {
    const server = new FakeServer();
    const db = freshDb();
    await createEntry(db, input);
    server.offline = true;
    await expect(syncAll(db, server.api())).rejects.toThrow();
    expect(await db.syncQueue.count()).toBe(1);
    server.offline = false;
    await syncAll(db, server.api());
    expect(server.store("diaryEntries").size).toBe(1);
    expect(await db.syncQueue.count()).toBe(0);
  });

  it("sets aside a record the server refuses, without blocking the rest", async () => {
    const server = new FakeServer();
    const db = freshDb();
    const bad = await createEntry(db, { ...input, name: "Mala" });
    await createEntry(db, { ...input, name: "Buena 1" });
    await createEntry(db, { ...input, name: "Buena 2" });
    server.refuse.add(bad.id);

    await syncAll(db, server.api());
    expect(server.store("diaryEntries").size).toBe(2);
    expect(await db.syncQueue.count()).toBe(0);
    expect(await db.syncIssues.get(["diaryEntries", bad.id])).toMatchObject({
      message: "violates check constraint",
    });
    // Still on the device.
    expect(await db.diaryEntries.get(bad.id)).toBeDefined();

    // Editing it again retries it; once accepted the issue disappears.
    server.refuse.clear();
    await updateEntry(db, bad.id, { name: "Arreglada" });
    await syncAll(db, server.api());
    expect(server.store("diaryEntries").size).toBe(3);
    expect(await db.syncIssues.count()).toBe(0);
  });

  it("downloads changes from another device, including foods and activity", async () => {
    const server = new FakeServer();
    const other = freshDb();
    const food = await createFood(other, {
      name: "Pan",
      unit: "gr",
      caloriesReference: 250,
      caloriesPending: false,
    });
    await syncAll(other, server.api());

    const db = freshDb();
    await syncAll(db, server.api());
    expect((await db.foods.get(food.id))?.name).toBe("Pan");
  });

  it("never lets an older server row overwrite a newer pending local change", async () => {
    const server = new FakeServer();
    const db = freshDb();
    const entry = await createEntry(db, input);
    await syncAll(db, server.api());

    const local = await updateEntry(db, entry.id, { kcal: 280 });
    const older = { ...entry, kcal: 111, updatedAt: "2000-01-01T00:00:00.000Z", syncedAt: "x" };
    await applyRemote(db, "diaryEntries", [older]);
    expect((await db.diaryEntries.get(entry.id))?.kcal).toBe(280);
    expect(await db.syncQueue.count()).toBe(1);

    await syncAll(db, server.api());
    server.write("diaryEntries", { ...local, kcal: 111, updatedAt: "2000-01-01T00:00:00.000Z" });
    expect(server.store("diaryEntries").get(entry.id)?.kcal).toBe(280);
  });

  it("does not clear a marker whose record changed again during the upload", async () => {
    const server = new FakeServer();
    const db = freshDb();
    const entry = await createEntry(db, input);
    server.onPush = async () => {
      server.onPush = null;
      await updateEntry(db, entry.id, { kcal: 500 }); // edited mid-upload
    };
    await syncAll(db, server.api());
    expect(await db.syncQueue.count()).toBe(1);
    await syncAll(db, server.api());
    expect(server.store("diaryEntries").get(entry.id)?.kcal).toBe(500);
    expect(await db.syncQueue.count()).toBe(0);
  });

  it("downloads in pages until the last partial page", async () => {
    const server = new FakeServer();
    const other = freshDb();
    for (let index = 0; index < PAGE_SIZE + 3; index += 1) {
      server.write("diaryEntries", {
        ...(await createEntry(other, { ...input, kcal: index })),
      } as unknown as Row);
    }
    const db = freshDb();
    const result = await syncAll(db, server.api());
    expect(result.pulled).toBe(PAGE_SIZE + 3);
    expect(await db.diaryEntries.count()).toBe(PAGE_SIZE + 3);
  });
});

describe("nutrition goals sync (It-12)", () => {
  it("saves goals offline, uploads them later and the newest edit wins", async () => {
    const server = new FakeServer();
    const db = freshDb();
    server.offline = true;
    await saveNutritionGoals(db, { ...DEFAULT_NUTRITION_GOALS, kcal: 1800 });
    await syncAll(db, server.api()).catch(() => undefined);
    expect(await db.syncQueue.count()).toBe(1);

    server.offline = false;
    await syncAll(db, server.api());
    expect(server.store("nutritionGoals").get(GOALS_ID)).toMatchObject({ kcal: 1800 });
    expect(await db.syncQueue.count()).toBe(0);

    // Another device saved older goals: they do not overwrite the newer ones.
    server.write("nutritionGoals", {
      ...DEFAULT_NUTRITION_GOALS,
      id: GOALS_ID,
      kcal: 2500,
      updatedAt: "2000-01-01T00:00:00.000Z",
      syncedAt: null,
    });
    await syncAll(db, server.api());
    expect((await db.nutritionGoals.get(GOALS_ID))?.kcal).toBe(1800);
  });
});

describe("economical sync (fewer Edge Function calls)", () => {
  it("pushAll calls nothing when there is nothing pending", async () => {
    const server = new FakeServer();
    const db = freshDb();
    await pushAll(db, server.api());
    expect(server.calls).toEqual([]);
    expect(server.pulls).toEqual([]);
  });

  it("pushAll uploads only the resources with changes and downloads nothing", async () => {
    const server = new FakeServer();
    const db = freshDb();
    await createEntry(db, input);
    await pushAll(db, server.api());
    expect(server.calls).toEqual(["diaryEntries"]);
    expect(server.pulls).toEqual([]);
    expect(await db.syncQueue.count()).toBe(0);
  });

  it("remembers the first full download, even of empty resources", async () => {
    const server = new FakeServer();
    const db = freshDb();
    expect(await hasPulledAll(db)).toBe(false);
    await syncAll(db, server.api());
    expect(server.pulls).toEqual(SYNC_ORDER);
    expect(await hasPulledAll(db)).toBe(true);
  });
});

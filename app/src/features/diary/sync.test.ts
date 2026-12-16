// @vitest-environment node
import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocalDb } from "@/features/diary/local-db";
import {
  createEntry,
  deleteEntry,
  listDayEntries,
  restoreEntry,
  saveDayNote,
  updateEntry,
} from "@/features/diary/repository";
import type { SavedMeal } from "@/features/diary/saved-meals";
import type { DayNote, DiaryEntry, NewEntryInput } from "@/features/diary/schemas";
import { applyRemote, PAGE_SIZE, syncAll, type SyncApi } from "@/features/diary/sync";

// The engine is exercised against an in-memory server; no Supabase client needed.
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

/**
 * In-memory stand-in for the two Edge Functions, with the same rules as the
 * SQL upsert: newest updatedAt wins, and every accepted write gets a fresh
 * server cursor (synced_at).
 */
class FakeServer implements SyncApi {
  entries = new Map<string, DiaryEntry>();
  notes = new Map<string, DayNote>();
  savedMeals = new Map<string, SavedMeal>();
  pushCalls = 0;
  private clock = 0;
  onPush: (() => Promise<void>) | null = null;

  private nextCursor(): string {
    this.clock += 1;
    return `2026-12-16T00:00:00.${String(this.clock).padStart(6, "0")}+00:00`;
  }

  private upsert<T extends { updatedAt: string; syncedAt: string | null }>(
    store: Map<string, T>,
    key: string,
    record: T,
  ) {
    const existing = store.get(key);
    if (!existing || existing.updatedAt < record.updatedAt) {
      store.set(key, { ...record, syncedAt: this.nextCursor() });
    }
  }

  private page<T extends { syncedAt: string | null }>(
    store: Map<string, T>,
    since: string | null,
    limit: number,
  ): T[] {
    return [...store.values()]
      .filter((row) => since === null || (row.syncedAt ?? "") > since)
      .sort((a, b) => ((a.syncedAt ?? "") < (b.syncedAt ?? "") ? -1 : 1))
      .slice(0, limit);
  }

  async pushDiaryEntries(entries: DiaryEntry[]) {
    this.pushCalls += 1;
    await this.onPush?.();
    entries.forEach((entry) => this.upsert(this.entries, entry.id, { ...entry }));
  }

  async pullDiaryEntries(since: string | null, limit: number) {
    return this.page(this.entries, since, limit);
  }

  async pushDayNotes(notes: DayNote[]) {
    notes.forEach((note) => this.upsert(this.notes, note.noteDate, { ...note }));
  }

  async pullDayNotes(since: string | null, limit: number) {
    return this.page(this.notes, since, limit);
  }

  async pushSavedMeals(meals: SavedMeal[]) {
    meals.forEach((meal) => this.upsert(this.savedMeals, meal.id, { ...meal }));
  }

  async pullSavedMeals(since: string | null, limit: number) {
    return this.page(this.savedMeals, since, limit);
  }

  /** A change made on another device. */
  remoteWrite(entry: DiaryEntry) {
    this.upsert(this.entries, entry.id, entry);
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
    expect((await db.diaryEntries.get(entry.id))?.deletedAt).not.toBeNull();
    await restoreEntry(db, entry.id);
    expect(await listDayEntries(db, "2026-12-16")).toHaveLength(1);
  });

  it("gives every change a strictly newer updatedAt", async () => {
    const db = freshDb();
    const created = await createEntry(db, input);
    const edited = await updateEntry(db, created.id, { kcal: 300 });
    expect(edited.updatedAt > created.updatedAt).toBe(true);
  });
});

describe("syncAll", () => {
  it("uploads pending changes once, clears the queue and stores the server cursor", async () => {
    const db = freshDb();
    const server = new FakeServer();
    await createEntry(db, input);
    await createEntry(db, { ...input, meal: "dinner", kcal: 1650 });
    await createEntry(db, { ...input, meal: "lunch", kcal: 700 });
    await saveDayNote(db, "2026-12-16", "Antojo de dulce por la tarde");

    const first = await syncAll(db, server);
    expect(first.pushed).toBe(4);
    expect(server.entries.size).toBe(3);
    expect(server.notes.get("2026-12-16")?.note).toBe("Antojo de dulce por la tarde");
    expect(await db.syncQueue.count()).toBe(0);
    expect((await db.syncState.get("diaryEntries"))?.cursor).not.toBeNull();

    // Nothing pending: a second pass uploads nothing and duplicates nothing.
    const second = await syncAll(db, server);
    expect(second.pushed).toBe(0);
    expect(server.entries.size).toBe(3);
    expect(await db.diaryEntries.count()).toBe(3);
  });

  it("keeps changes pending when the network fails, and sends them later", async () => {
    const db = freshDb();
    const server = new FakeServer();
    const offline: SyncApi = {
      ...server,
      pushDiaryEntries: () =>
        Promise.reject(Object.assign(new Error("offline"), { isNetworkError: true })),
      pullDiaryEntries: server.pullDiaryEntries.bind(server),
      pushDayNotes: server.pushDayNotes.bind(server),
      pullDayNotes: server.pullDayNotes.bind(server),
      pushSavedMeals: server.pushSavedMeals.bind(server),
      pullSavedMeals: server.pullSavedMeals.bind(server),
    };
    await createEntry(db, input);
    await expect(syncAll(db, offline)).rejects.toThrow("offline");
    expect(await db.syncQueue.count()).toBe(1);

    await syncAll(db, server);
    expect(server.entries.size).toBe(1);
    expect(await db.syncQueue.count()).toBe(0);
  });

  it("downloads changes from another device", async () => {
    const db = freshDb();
    const server = new FakeServer();
    const other = freshDb();
    const remote = await createEntry(other, { ...input, name: "Desde otro móvil" });
    server.remoteWrite(remote);

    await syncAll(db, server);
    expect((await db.diaryEntries.get(remote.id))?.name).toBe("Desde otro móvil");
  });

  it("never lets an older server row overwrite a newer pending local change", async () => {
    const db = freshDb();
    const server = new FakeServer();
    const entry = await createEntry(db, input);
    await syncAll(db, server);

    // Newer edit here is still pending when an older version arrives from the server.
    const local = await updateEntry(db, entry.id, { kcal: 280 });
    const older = { ...entry, kcal: 111, updatedAt: "2000-01-01T00:00:00.000Z", syncedAt: "x" };
    await applyRemote(db, { table: "diaryEntries", keyOf: (row: DiaryEntry) => row.id }, [older]);
    expect((await db.diaryEntries.get(entry.id))?.kcal).toBe(280);
    expect(await db.syncQueue.count()).toBe(1);

    // The server also refuses an older write and keeps the newest.
    await syncAll(db, server);
    server.remoteWrite({ ...local, kcal: 111, updatedAt: "2000-01-01T00:00:00.000Z" });
    expect(server.entries.get(entry.id)?.kcal).toBe(280);
    expect((await db.diaryEntries.get(entry.id))?.kcal).toBe(280);
  });

  it("does not clear a marker whose record changed again during the upload", async () => {
    const db = freshDb();
    const server = new FakeServer();
    const entry = await createEntry(db, input);
    server.onPush = async () => {
      server.onPush = null;
      await updateEntry(db, entry.id, { kcal: 500 }); // edited mid-upload
    };

    await syncAll(db, server);
    expect(await db.syncQueue.count()).toBe(1);
    await syncAll(db, server);
    expect(server.entries.get(entry.id)?.kcal).toBe(500);
    expect(await db.syncQueue.count()).toBe(0);
  });

  it("downloads in pages until the last partial page", async () => {
    const db = freshDb();
    const server = new FakeServer();
    const other = freshDb();
    for (let index = 0; index < PAGE_SIZE + 3; index += 1) {
      const remote = await createEntry(other, { ...input, kcal: index });
      server.remoteWrite(remote);
    }
    const result = await syncAll(db, server);
    expect(result.pulled).toBe(PAGE_SIZE + 3);
    expect(await db.diaryEntries.count()).toBe(PAGE_SIZE + 3);
  });

  it("keeps the logged values when nothing else changes them (snapshot)", async () => {
    const db = freshDb();
    const server = new FakeServer();
    const entry = await createEntry(db, { ...input, foodId: "food-1", quantity: 1, unit: "ud" });
    await syncAll(db, server);
    // The food could be edited afterwards; the entry keeps its own copy.
    expect((await db.diaryEntries.get(entry.id))?.kcal).toBe(320);
    expect(server.entries.get(entry.id)?.kcal).toBe(320);
  });
});

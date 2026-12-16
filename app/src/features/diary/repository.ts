import type { LocalDb } from "@/features/diary/local-db";
import type { DayNote, DiaryEntry, EntryChanges, NewEntryInput } from "@/features/diary/schemas";

/**
 * Local-first writes (ADR-007): every change goes to Dexie and marks the record
 * in the sync queue inside one transaction. Nothing here touches the network;
 * the caller requests a sync afterwards.
 */

let lastTimestamp = 0;

/**
 * Current time as ISO, strictly increasing within this session, so two quick
 * changes to the same record never share an `updatedAt` (the newest wins).
 */
export function nextTimestamp(): string {
  const now = Math.max(Date.now(), lastTimestamp + 1);
  lastTimestamp = now;
  return new Date(now).toISOString();
}

/** Device-generated UUID v4 (crypto.randomUUID with a fallback for old WebViews). */
export function newId(): string {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function putEntry(db: LocalDb, entry: DiaryEntry): Promise<void> {
  await db.transaction("rw", db.diaryEntries, db.syncQueue, async () => {
    await db.diaryEntries.put(entry);
    await db.syncQueue.put({ table: "diaryEntries", key: entry.id, updatedAt: entry.updatedAt });
  });
}

export async function createEntry(db: LocalDb, input: NewEntryInput): Promise<DiaryEntry> {
  const now = nextTimestamp();
  const entry: DiaryEntry = {
    ...input,
    id: newId(),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncedAt: null,
  };
  await putEntry(db, entry);
  return entry;
}

async function changeEntry(
  db: LocalDb,
  id: string,
  patch: Partial<DiaryEntry>,
): Promise<DiaryEntry> {
  const current = await db.diaryEntries.get(id);
  if (!current) {
    throw new Error("La entrada ya no existe");
  }
  const entry: DiaryEntry = { ...current, ...patch, id, updatedAt: nextTimestamp() };
  await putEntry(db, entry);
  return entry;
}

/** Creates several entries in one transaction (saved meal, copies). */
export async function createEntries(db: LocalDb, inputs: NewEntryInput[]): Promise<DiaryEntry[]> {
  const entries = inputs.map((input) => {
    const now = nextTimestamp();
    return {
      ...input,
      id: newId(),
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      syncedAt: null,
    } satisfies DiaryEntry;
  });
  await db.transaction("rw", db.diaryEntries, db.syncQueue, async () => {
    await db.diaryEntries.bulkPut(entries);
    await db.syncQueue.bulkPut(
      entries.map((entry) => ({
        table: "diaryEntries" as const,
        key: entry.id,
        updatedAt: entry.updatedAt,
      })),
    );
  });
  return entries;
}

export function updateEntry(db: LocalDb, id: string, changes: EntryChanges): Promise<DiaryEntry> {
  return changeEntry(db, id, changes);
}

/** Soft delete (deleted_at), so "Deshacer" and other devices can follow it. */
export function deleteEntry(db: LocalDb, id: string): Promise<DiaryEntry> {
  return changeEntry(db, id, { deletedAt: nextTimestamp() });
}

export function restoreEntry(db: LocalDb, id: string): Promise<DiaryEntry> {
  return changeEntry(db, id, { deletedAt: null });
}

/** Saves the note of a day (empty text = no note). */
export async function saveDayNote(db: LocalDb, noteDate: string, note: string): Promise<DayNote> {
  const current = await db.dayNotes.get(noteDate);
  const dayNote: DayNote = {
    noteDate,
    note: note.trim(),
    updatedAt: nextTimestamp(),
    syncedAt: current?.syncedAt ?? null,
  };
  await db.transaction("rw", db.dayNotes, db.syncQueue, async () => {
    await db.dayNotes.put(dayNote);
    await db.syncQueue.put({ table: "dayNotes", key: noteDate, updatedAt: dayNote.updatedAt });
  });
  return dayNote;
}

/** Live (not deleted) entries of one day. */
export async function listDayEntries(db: LocalDb, entryDate: string): Promise<DiaryEntry[]> {
  const entries = await db.diaryEntries.where("entryDate").equals(entryDate).toArray();
  return entries.filter((entry) => !entry.deletedAt);
}

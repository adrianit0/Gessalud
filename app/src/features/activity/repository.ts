import type { ActivityLog, ActivityType } from "@/features/activity/api";
import type { ActivityLogInput, ActivityTypeInput } from "@/features/activity/schemas";
import { writeRecord, type LocalDb } from "@/features/diary/local-db";
import { newId, nextTimestamp } from "@/features/diary/repository";
import { normalizeSearch } from "@/features/foods/nutrition";

/**
 * Physical activity writes, local-first (It-10, ADR-007). Types and logs are
 * soft-deleted. Global types (seed) are read-only.
 */

export class DuplicateActivityTypeError extends Error {
  constructor(name: string) {
    super(`Ya existe un deporte llamado «${name}».`);
    this.name = "DuplicateActivityTypeError";
  }
}

async function assertUniqueName(db: LocalDb, name: string, exceptId?: string): Promise<void> {
  const wanted = normalizeSearch(name);
  const clash = await db.activityTypes
    .filter(
      (type) =>
        type.deletedAt === null &&
        type.id !== exceptId &&
        type.userId !== null &&
        normalizeSearch(type.name) === wanted,
    )
    .first();
  if (clash) {
    throw new DuplicateActivityTypeError(name.trim());
  }
}

export async function createActivityType(
  db: LocalDb,
  userId: string,
  input: ActivityTypeInput,
): Promise<ActivityType> {
  await assertUniqueName(db, input.name);
  const now = nextTimestamp();
  const type: ActivityType = {
    id: newId(),
    userId,
    name: input.name.trim(),
    durationMinutes: input.durationMinutes,
    calories: input.calories,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncedAt: null,
  };
  await writeRecord(db, "activityTypes", type.id, type);
  return type;
}

async function changeType(db: LocalDb, id: string, patch: Partial<ActivityType>) {
  const current = await db.activityTypes.get(id);
  if (!current || current.userId === null) {
    throw new Error("Solo se pueden modificar tus deportes propios");
  }
  const type: ActivityType = { ...current, ...patch, id, updatedAt: nextTimestamp() };
  await writeRecord(db, "activityTypes", id, type);
  return type;
}

export async function updateActivityType(
  db: LocalDb,
  id: string,
  input: ActivityTypeInput,
): Promise<ActivityType> {
  await assertUniqueName(db, input.name, id);
  return changeType(db, id, { ...input, name: input.name.trim() });
}

/** Soft delete; past activities keep showing its name. */
export function deleteActivityType(db: LocalDb, id: string): Promise<ActivityType> {
  return changeType(db, id, { deletedAt: nextTimestamp() });
}

export async function createActivityLog(
  db: LocalDb,
  input: ActivityLogInput,
): Promise<ActivityLog> {
  const now = nextTimestamp();
  const log: ActivityLog = {
    id: newId(),
    ...input,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncedAt: null,
  };
  await writeRecord(db, "activityLogs", log.id, log);
  return log;
}

async function changeLog(db: LocalDb, id: string, patch: Partial<ActivityLog>) {
  const current = await db.activityLogs.get(id);
  if (!current) {
    throw new Error("La actividad ya no existe");
  }
  const log: ActivityLog = { ...current, ...patch, id, updatedAt: nextTimestamp() };
  await writeRecord(db, "activityLogs", id, log);
  return log;
}

export function updateActivityLog(
  db: LocalDb,
  id: string,
  input: ActivityLogInput,
): Promise<ActivityLog> {
  return changeLog(db, id, input);
}

export function deleteActivityLog(db: LocalDb, id: string): Promise<ActivityLog> {
  return changeLog(db, id, { deletedAt: nextTimestamp() });
}

/** Undo of a deletion. */
export function restoreActivityLog(db: LocalDb, id: string): Promise<ActivityLog> {
  return changeLog(db, id, { deletedAt: null });
}

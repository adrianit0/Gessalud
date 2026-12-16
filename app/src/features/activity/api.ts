import { pullSince, pushItems } from "@/lib/data-gateway";
import { toIsoTimestamp } from "@/lib/dates";
import type { Completion } from "@/features/activity/schemas";

/**
 * Activity types and logs, offline-first since It-10 (ADR-007): stored on the
 * device (Dexie), synced with `gessalud-activity-types` / `gessalud-activity-logs`.
 */

export interface ActivityType {
  id: string;
  /** null = global (seed, read-only), otherwise the owner of a custom type. */
  userId: string | null;
  name: string;
  /** Approximate duration of a session, in minutes (own types; It-9). */
  durationMinutes: number | null;
  /** kcal burned in that duration (own types; It-9). */
  calories: number | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  syncedAt: string | null;
}

export interface ActivityLog {
  id: string;
  activityTypeId: string;
  /** timestamptz ISO string (stored at local noon of the chosen day). */
  performedAt: string;
  completion: Completion | null;
  quality: number | null;
  note: string | null;
  durationMinutes: number | null;
  /** kcal burned (added to the diary's goal for that day; It-9). */
  calories: number | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  syncedAt: string | null;
}

type NumericValue = number | string | null | undefined;

function optionalNumber(value: NumericValue): number | null {
  return value === null || value === undefined ? null : Number(value);
}

interface ActivityTypeRow {
  id: string;
  user_id: string | null;
  name: string;
  duration_minutes: NumericValue;
  calories: NumericValue;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  synced_at: string;
}

interface ActivityLogRow {
  id: string;
  activity_type_id: string;
  performed_at: string;
  completion: Completion | null;
  quality: number | null;
  note: string | null;
  duration_minutes: NumericValue;
  calories: NumericValue;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  synced_at: string;
}

function toActivityType(row: ActivityTypeRow): ActivityType {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    durationMinutes: optionalNumber(row.duration_minutes),
    calories: optionalNumber(row.calories),
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
    deletedAt: row.deleted_at ? toIsoTimestamp(row.deleted_at) : null,
    syncedAt: row.synced_at,
  };
}

function toActivityLog(row: ActivityLogRow): ActivityLog {
  return {
    id: row.id,
    activityTypeId: row.activity_type_id,
    performedAt: toIsoTimestamp(row.performed_at),
    completion: row.completion,
    quality: row.quality,
    note: row.note,
    durationMinutes: optionalNumber(row.duration_minutes),
    calories: optionalNumber(row.calories),
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
    deletedAt: row.deleted_at ? toIsoTimestamp(row.deleted_at) : null,
    syncedAt: row.synced_at,
  };
}

/** Sync download: global and own types changed after the cursor. */
export async function pullActivityTypes(
  since: string | null,
  limit: number,
): Promise<ActivityType[]> {
  return (await pullSince<ActivityTypeRow>("gessalud-activity-types", since, limit)).map(
    toActivityType,
  );
}

/** Sync upload: own types only (global ones never change on the device). */
export async function pushActivityTypes(types: ActivityType[]): Promise<void> {
  const own = types.filter((type) => type.userId !== null);
  if (own.length === 0) {
    return; // the server refuses empty batches
  }
  await pushItems(
    "gessalud-activity-types",
    own.map(({ id, name, durationMinutes, calories, createdAt, updatedAt, deletedAt }) => ({
      id,
      name,
      durationMinutes,
      calories,
      createdAt,
      updatedAt,
      deletedAt,
    })),
  );
}

export async function pullActivityLogs(
  since: string | null,
  limit: number,
): Promise<ActivityLog[]> {
  return (await pullSince<ActivityLogRow>("gessalud-activity-logs", since, limit)).map(
    toActivityLog,
  );
}

export async function pushActivityLogs(logs: ActivityLog[]): Promise<void> {
  await pushItems(
    "gessalud-activity-logs",
    logs.map((log) => {
      const item: Partial<ActivityLog> = { ...log };
      delete item.syncedAt;
      return item;
    }),
  );
}

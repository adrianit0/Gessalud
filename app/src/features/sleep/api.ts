import { DataGatewayError, invokeRest, type HttpMethod } from "@/lib/data-gateway";
import type { SleepLogInput } from "@/features/sleep/schemas";

export interface SleepTag {
  id: string;
  /** null = global (seed), otherwise the owner of a custom tag. */
  userId: string | null;
  name: string;
}

export interface SleepLog {
  id: string;
  /** Plain date (YYYY-MM-DD): the night the log refers to. */
  sleepDate: string;
  /** "HH:MM" times, or null. */
  bedtime: string | null;
  wakeTime: string | null;
  /** false = registered at bedtime, pending the morning's quality tags. */
  isComplete: boolean;
  note: string | null;
  /** Ids of the selected quality tags. */
  tagIds: string[];
}

export class SleepApiError extends Error {
  constructor(
    message: string,
    readonly isNetworkError = false,
  ) {
    super(message);
    this.name = "SleepApiError";
  }
}

interface SleepTagRow {
  id: string;
  user_id: string | null;
  name: string;
}

interface SleepLogRow {
  id: string;
  sleep_date: string;
  bedtime: string | null;
  wake_time: string | null;
  is_complete: boolean;
  note: string | null;
  gessalud_sleep_log_tags: { sleep_tag_id: string }[] | null;
}

/** Postgres `time` comes back as "HH:MM:SS"; the UI works with "HH:MM". */
function toShortTime(time: string | null): string | null {
  return time ? time.slice(0, 5) : null;
}

function toSleepTag(row: SleepTagRow): SleepTag {
  return { id: row.id, userId: row.user_id, name: row.name };
}

function toSleepLog(row: SleepLogRow): SleepLog {
  return {
    id: row.id,
    sleepDate: row.sleep_date,
    bedtime: toShortTime(row.bedtime),
    wakeTime: toShortTime(row.wake_time),
    isComplete: row.is_complete,
    note: row.note,
    tagIds: (row.gessalud_sleep_log_tags ?? []).map((tag) => tag.sleep_tag_id),
  };
}

/** Sleep logs and tags are separate resources (separate functions). */
async function call<T>(
  functionName: "gessalud-sleep-logs" | "gessalud-sleep-tags",
  method: HttpMethod,
  body?: Record<string, unknown>,
): Promise<T> {
  try {
    return await invokeRest<T>(functionName, method, body);
  } catch (error) {
    if (error instanceof DataGatewayError) {
      throw new SleepApiError(error.message, error.isNetworkError);
    }
    throw new SleepApiError(error instanceof Error ? error.message : "Error inesperado");
  }
}

/** Returns the sleep tags visible to the user (global + own), by name. */
export async function listSleepTags(): Promise<SleepTag[]> {
  const rows = await call<SleepTagRow[]>("gessalud-sleep-tags", "GET");
  return rows.map(toSleepTag);
}

/** Creates a custom sleep tag owned by the current user. */
export async function addSleepTag(name: string): Promise<SleepTag> {
  return toSleepTag(await call<SleepTagRow>("gessalud-sleep-tags", "POST", { name }));
}

/** Returns the user's sleep logs (with their tag ids), newest night first. */
export async function listSleepLogs(): Promise<SleepLog[]> {
  const rows = await call<SleepLogRow[]>("gessalud-sleep-logs", "GET");
  return rows.map(toSleepLog);
}

export async function addSleepLog(
  input: SleepLogInput,
  isComplete: boolean,
  tagIds: string[],
): Promise<SleepLog> {
  return toSleepLog(
    await call<SleepLogRow>("gessalud-sleep-logs", "POST", { input, isComplete, tagIds }),
  );
}

export async function updateSleepLog(
  id: string,
  input: SleepLogInput,
  isComplete: boolean,
  tagIds: string[],
): Promise<SleepLog> {
  return toSleepLog(
    await call<SleepLogRow>("gessalud-sleep-logs", "PUT", { id, input, isComplete, tagIds }),
  );
}

export async function deleteSleepLog(id: string): Promise<void> {
  await call<null>("gessalud-sleep-logs", "DELETE", { id });
}

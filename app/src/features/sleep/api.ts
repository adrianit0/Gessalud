import { supabase } from "@/lib/supabase";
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

const TAG_COLUMNS = "id, user_id, name";
const LOG_COLUMNS =
  "id, sleep_date, bedtime, wake_time, is_complete, note, gessalud_sleep_log_tags(sleep_tag_id)";

function toApiError(error: { message: string }): SleepApiError {
  // PostgREST requests that never reach the server surface as fetch errors.
  const isNetwork = error.message.toLowerCase().includes("fetch");
  return new SleepApiError(error.message, isNetwork);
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

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw new SleepApiError(error.message);
  }
  if (!data.session) {
    throw new SleepApiError("No hay sesión activa");
  }
  return data.session.user.id;
}

/** Replaces the N:M tag rows of a sleep log with the given selection. */
async function replaceTags(sleepLogId: string, tagIds: string[]): Promise<void> {
  const { error: deleteError } = await supabase
    .from("gessalud_sleep_log_tags")
    .delete()
    .eq("sleep_log_id", sleepLogId);
  if (deleteError) {
    throw toApiError(deleteError);
  }
  if (tagIds.length > 0) {
    const { error: insertError } = await supabase
      .from("gessalud_sleep_log_tags")
      .insert(tagIds.map((sleep_tag_id) => ({ sleep_log_id: sleepLogId, sleep_tag_id })));
    if (insertError) {
      throw toApiError(insertError);
    }
  }
}

/** Returns the sleep tags visible to the user (global + own), by name. */
export async function listSleepTags(): Promise<SleepTag[]> {
  const { data, error } = await supabase
    .from("gessalud_sleep_tags")
    .select(TAG_COLUMNS)
    .order("name", { ascending: true });

  if (error) {
    throw toApiError(error);
  }
  return ((data ?? []) as SleepTagRow[]).map(toSleepTag);
}

/** Creates a custom sleep tag owned by the current user. */
export async function addSleepTag(name: string): Promise<SleepTag> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("gessalud_sleep_tags")
    .insert({ user_id: userId, name })
    .select(TAG_COLUMNS)
    .single<SleepTagRow>();

  if (error) {
    throw toApiError(error);
  }
  return toSleepTag(data);
}

/** Returns the user's sleep logs (with their tag ids), newest night first. */
export async function listSleepLogs(): Promise<SleepLog[]> {
  const { data, error } = await supabase
    .from("gessalud_sleep_logs")
    .select(LOG_COLUMNS)
    .order("sleep_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw toApiError(error);
  }
  return ((data ?? []) as SleepLogRow[]).map(toSleepLog);
}

export async function addSleepLog(
  input: SleepLogInput,
  isComplete: boolean,
  tagIds: string[],
): Promise<SleepLog> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("gessalud_sleep_logs")
    .insert({
      user_id: userId,
      sleep_date: input.sleepDate,
      bedtime: input.bedtime,
      wake_time: input.wakeTime,
      is_complete: isComplete,
      note: input.note,
    })
    .select(LOG_COLUMNS)
    .single<SleepLogRow>();

  if (error) {
    throw toApiError(error);
  }
  await replaceTags(data.id, tagIds);
  return { ...toSleepLog(data), isComplete, tagIds: [...tagIds] };
}

export async function updateSleepLog(
  id: string,
  input: SleepLogInput,
  isComplete: boolean,
  tagIds: string[],
): Promise<SleepLog> {
  const { data, error } = await supabase
    .from("gessalud_sleep_logs")
    .update({
      sleep_date: input.sleepDate,
      bedtime: input.bedtime,
      wake_time: input.wakeTime,
      is_complete: isComplete,
      note: input.note,
    })
    .eq("id", id)
    .select(LOG_COLUMNS)
    .single<SleepLogRow>();

  if (error) {
    throw toApiError(error);
  }
  await replaceTags(id, tagIds);
  return { ...toSleepLog(data), isComplete, tagIds: [...tagIds] };
}

export async function deleteSleepLog(id: string): Promise<void> {
  const { error } = await supabase.from("gessalud_sleep_logs").delete().eq("id", id);

  if (error) {
    throw toApiError(error);
  }
}

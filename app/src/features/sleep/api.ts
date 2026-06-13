import { supabase } from "@/lib/supabase";
import type { SleepLogInput } from "@/features/sleep/schemas";

export interface SleepLog {
  id: string;
  /** Plain date (YYYY-MM-DD): the night the log refers to. */
  sleepDate: string;
  /** "HH:MM" times, or null. */
  bedtime: string | null;
  estimatedSleepTime: string | null;
  wakeTime: string | null;
  nightAwakenings: number | null;
  napMinutes: number | null;
  quality: number | null;
  daytimeSleepiness: number | null;
  snoring: boolean | null;
  note: string | null;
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

interface SleepLogRow {
  id: string;
  sleep_date: string;
  bedtime: string | null;
  estimated_sleep_time: string | null;
  wake_time: string | null;
  night_awakenings: number | null;
  nap_minutes: number | null;
  quality: number | null;
  daytime_sleepiness: number | null;
  snoring: boolean | null;
  note: string | null;
}

const COLUMNS =
  "id, sleep_date, bedtime, estimated_sleep_time, wake_time, night_awakenings, nap_minutes, quality, daytime_sleepiness, snoring, note";

function toApiError(error: { message: string }): SleepApiError {
  // PostgREST requests that never reach the server surface as fetch errors.
  const isNetwork = error.message.toLowerCase().includes("fetch");
  return new SleepApiError(error.message, isNetwork);
}

/** Postgres `time` comes back as "HH:MM:SS"; the UI works with "HH:MM". */
function toShortTime(time: string | null): string | null {
  return time ? time.slice(0, 5) : null;
}

function toSleepLog(row: SleepLogRow): SleepLog {
  return {
    id: row.id,
    sleepDate: row.sleep_date,
    bedtime: toShortTime(row.bedtime),
    estimatedSleepTime: toShortTime(row.estimated_sleep_time),
    wakeTime: toShortTime(row.wake_time),
    nightAwakenings: row.night_awakenings,
    napMinutes: row.nap_minutes,
    quality: row.quality,
    daytimeSleepiness: row.daytime_sleepiness,
    snoring: row.snoring,
    note: row.note,
  };
}

function toRow(input: SleepLogInput) {
  return {
    sleep_date: input.sleepDate,
    bedtime: input.bedtime,
    estimated_sleep_time: input.estimatedSleepTime,
    wake_time: input.wakeTime,
    night_awakenings: input.nightAwakenings,
    nap_minutes: input.napMinutes,
    quality: input.quality,
    daytime_sleepiness: input.daytimeSleepiness,
    snoring: input.snoring,
    note: input.note,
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

/** Returns the user's sleep logs, newest night first. */
export async function listSleepLogs(): Promise<SleepLog[]> {
  const { data, error } = await supabase
    .from("gessalud_sleep_logs")
    .select(COLUMNS)
    .order("sleep_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw toApiError(error);
  }
  return ((data ?? []) as SleepLogRow[]).map(toSleepLog);
}

export async function addSleepLog(input: SleepLogInput): Promise<SleepLog> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("gessalud_sleep_logs")
    .insert({ user_id: userId, ...toRow(input) })
    .select(COLUMNS)
    .single<SleepLogRow>();

  if (error) {
    throw toApiError(error);
  }
  return toSleepLog(data);
}

export async function updateSleepLog(id: string, input: SleepLogInput): Promise<SleepLog> {
  const { data, error } = await supabase
    .from("gessalud_sleep_logs")
    .update(toRow(input))
    .eq("id", id)
    .select(COLUMNS)
    .single<SleepLogRow>();

  if (error) {
    throw toApiError(error);
  }
  return toSleepLog(data);
}

export async function deleteSleepLog(id: string): Promise<void> {
  const { error } = await supabase.from("gessalud_sleep_logs").delete().eq("id", id);

  if (error) {
    throw toApiError(error);
  }
}

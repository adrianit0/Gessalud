import { supabase } from "@/lib/supabase";
import type { ActivityLogInput } from "@/features/activity/schemas";

export interface ActivityType {
  id: string;
  /** null = global (seed), otherwise the owner of a custom type. */
  userId: string | null;
  name: string;
}

export interface ActivityLog {
  id: string;
  activityTypeId: string;
  /** timestamptz ISO string. */
  performedAt: string;
  durationMinutes: number;
  perceivedIntensity: number | null;
  fatigue: number | null;
  recovery: number | null;
  cardioProgress: number | null;
  note: string | null;
}

export class ActivityApiError extends Error {
  constructor(
    message: string,
    readonly isNetworkError = false,
  ) {
    super(message);
    this.name = "ActivityApiError";
  }
}

interface ActivityTypeRow {
  id: string;
  user_id: string | null;
  name: string;
}

interface ActivityLogRow {
  id: string;
  activity_type_id: string;
  performed_at: string;
  duration_minutes: number;
  perceived_intensity: number | null;
  fatigue: number | null;
  recovery: number | null;
  cardio_progress: number | null;
  note: string | null;
}

const TYPE_COLUMNS = "id, user_id, name";
const LOG_COLUMNS =
  "id, activity_type_id, performed_at, duration_minutes, perceived_intensity, fatigue, recovery, cardio_progress, note";

function toApiError(error: { message: string }): ActivityApiError {
  // PostgREST requests that never reach the server surface as fetch errors.
  const isNetwork = error.message.toLowerCase().includes("fetch");
  return new ActivityApiError(error.message, isNetwork);
}

function toActivityType(row: ActivityTypeRow): ActivityType {
  return { id: row.id, userId: row.user_id, name: row.name };
}

function toActivityLog(row: ActivityLogRow): ActivityLog {
  return {
    id: row.id,
    activityTypeId: row.activity_type_id,
    performedAt: row.performed_at,
    durationMinutes: row.duration_minutes,
    perceivedIntensity: row.perceived_intensity,
    fatigue: row.fatigue,
    recovery: row.recovery,
    cardioProgress: row.cardio_progress,
    note: row.note,
  };
}

function toRow(input: ActivityLogInput) {
  return {
    activity_type_id: input.activityTypeId,
    performed_at: input.performedAt,
    duration_minutes: input.durationMinutes,
    perceived_intensity: input.perceivedIntensity,
    fatigue: input.fatigue,
    recovery: input.recovery,
    cardio_progress: input.cardioProgress,
    note: input.note,
  };
}

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw new ActivityApiError(error.message);
  }
  if (!data.session) {
    throw new ActivityApiError("No hay sesión activa");
  }
  return data.session.user.id;
}

/** Returns the activity types visible to the user (global + own), by name. */
export async function listActivityTypes(): Promise<ActivityType[]> {
  const { data, error } = await supabase
    .from("gessalud_activity_types")
    .select(TYPE_COLUMNS)
    .order("name", { ascending: true });

  if (error) {
    throw toApiError(error);
  }
  return ((data ?? []) as ActivityTypeRow[]).map(toActivityType);
}

/** Creates a custom activity type owned by the current user. */
export async function addActivityType(name: string): Promise<ActivityType> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("gessalud_activity_types")
    .insert({ user_id: userId, name })
    .select(TYPE_COLUMNS)
    .single<ActivityTypeRow>();

  if (error) {
    throw toApiError(error);
  }
  return toActivityType(data);
}

/** Returns the user's activity logs, newest first. */
export async function listActivityLogs(): Promise<ActivityLog[]> {
  const { data, error } = await supabase
    .from("gessalud_activity_logs")
    .select(LOG_COLUMNS)
    .order("performed_at", { ascending: false });

  if (error) {
    throw toApiError(error);
  }
  return ((data ?? []) as ActivityLogRow[]).map(toActivityLog);
}

export async function addActivityLog(input: ActivityLogInput): Promise<ActivityLog> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("gessalud_activity_logs")
    .insert({ user_id: userId, ...toRow(input) })
    .select(LOG_COLUMNS)
    .single<ActivityLogRow>();

  if (error) {
    throw toApiError(error);
  }
  return toActivityLog(data);
}

export async function updateActivityLog(id: string, input: ActivityLogInput): Promise<ActivityLog> {
  const { data, error } = await supabase
    .from("gessalud_activity_logs")
    .update(toRow(input))
    .eq("id", id)
    .select(LOG_COLUMNS)
    .single<ActivityLogRow>();

  if (error) {
    throw toApiError(error);
  }
  return toActivityLog(data);
}

export async function deleteActivityLog(id: string): Promise<void> {
  const { error } = await supabase.from("gessalud_activity_logs").delete().eq("id", id);

  if (error) {
    throw toApiError(error);
  }
}

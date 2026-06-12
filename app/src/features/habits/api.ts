import { supabase } from "@/lib/supabase";
import type { HabitEventType, HabitInput } from "@/features/habits/schemas";

export interface Habit {
  id: string;
  name: string;
  description: string | null;
  /** Plain date (YYYY-MM-DD). */
  startedAt: string;
  motivation: string | null;
  resetOnRelapse: boolean;
  isActive: boolean;
}

export interface HabitEvent {
  id: string;
  habitTrackerId: string;
  eventType: HabitEventType;
  /** timestamptz ISO string. */
  occurredAt: string;
  note: string | null;
}

export class HabitApiError extends Error {
  constructor(
    message: string,
    readonly isNetworkError = false,
  ) {
    super(message);
    this.name = "HabitApiError";
  }
}

interface HabitRow {
  id: string;
  name: string;
  description: string | null;
  started_at: string;
  motivation: string | null;
  reset_on_relapse: boolean;
  is_active: boolean;
}

interface HabitEventRow {
  id: string;
  habit_tracker_id: string;
  event_type: HabitEventType;
  occurred_at: string;
  note: string | null;
}

const HABIT_COLUMNS = "id, name, description, started_at, motivation, reset_on_relapse, is_active";
const EVENT_COLUMNS = "id, habit_tracker_id, event_type, occurred_at, note";

function toApiError(error: { message: string }): HabitApiError {
  // PostgREST requests that never reach the server surface as fetch errors.
  const isNetwork = error.message.toLowerCase().includes("fetch");
  return new HabitApiError(error.message, isNetwork);
}

function toHabit(row: HabitRow): Habit {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    startedAt: row.started_at,
    motivation: row.motivation,
    resetOnRelapse: row.reset_on_relapse,
    isActive: row.is_active,
  };
}

function toHabitEvent(row: HabitEventRow): HabitEvent {
  return {
    id: row.id,
    habitTrackerId: row.habit_tracker_id,
    eventType: row.event_type,
    occurredAt: row.occurred_at,
    note: row.note,
  };
}

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw new HabitApiError(error.message);
  }
  if (!data.session) {
    throw new HabitApiError("No hay sesión activa");
  }
  return data.session.user.id;
}

/** Returns every habit (active and archived), oldest start first. */
export async function listHabits(): Promise<Habit[]> {
  const { data, error } = await supabase
    .from("gessalud_habit_trackers")
    .select(HABIT_COLUMNS)
    .order("started_at", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    throw toApiError(error);
  }
  return ((data ?? []) as HabitRow[]).map(toHabit);
}

/** Returns every habit event of the user, newest first (grouped client-side). */
export async function listHabitEvents(): Promise<HabitEvent[]> {
  const { data, error } = await supabase
    .from("gessalud_habit_events")
    .select(EVENT_COLUMNS)
    .order("occurred_at", { ascending: false });

  if (error) {
    throw toApiError(error);
  }
  return ((data ?? []) as HabitEventRow[]).map(toHabitEvent);
}

export async function addHabit(input: HabitInput): Promise<Habit> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("gessalud_habit_trackers")
    .insert({
      user_id: userId,
      name: input.name,
      description: input.description,
      started_at: input.startedAt,
      motivation: input.motivation,
      reset_on_relapse: input.resetOnRelapse,
    })
    .select(HABIT_COLUMNS)
    .single<HabitRow>();

  if (error) {
    throw toApiError(error);
  }
  return toHabit(data);
}

export async function updateHabit(id: string, input: HabitInput): Promise<Habit> {
  const { data, error } = await supabase
    .from("gessalud_habit_trackers")
    .update({
      name: input.name,
      description: input.description,
      started_at: input.startedAt,
      motivation: input.motivation,
      reset_on_relapse: input.resetOnRelapse,
    })
    .eq("id", id)
    .select(HABIT_COLUMNS)
    .single<HabitRow>();

  if (error) {
    throw toApiError(error);
  }
  return toHabit(data);
}

/** Archives (or reactivates) a habit instead of deleting it when it has history. */
export async function setHabitActive(id: string, isActive: boolean): Promise<Habit> {
  const { data, error } = await supabase
    .from("gessalud_habit_trackers")
    .update({ is_active: isActive })
    .eq("id", id)
    .select(HABIT_COLUMNS)
    .single<HabitRow>();

  if (error) {
    throw toApiError(error);
  }
  return toHabit(data);
}

/** Hard delete; the UI only offers it for habits without events. */
export async function deleteHabit(id: string): Promise<void> {
  const { error } = await supabase.from("gessalud_habit_trackers").delete().eq("id", id);

  if (error) {
    throw toApiError(error);
  }
}

export async function addHabitEvent(
  habitTrackerId: string,
  input: { eventType: HabitEventType; note: string | null },
): Promise<HabitEvent> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("gessalud_habit_events")
    .insert({
      user_id: userId,
      habit_tracker_id: habitTrackerId,
      event_type: input.eventType,
      note: input.note,
    })
    .select(EVENT_COLUMNS)
    .single<HabitEventRow>();

  if (error) {
    throw toApiError(error);
  }
  return toHabitEvent(data);
}

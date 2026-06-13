import { DataGatewayError, invokeRest, type HttpMethod } from "@/lib/data-gateway";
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

/** Habits and habit events are separate resources (separate functions). */
async function call<T>(
  functionName: "gessalud-habits" | "gessalud-habit-events",
  method: HttpMethod,
  body?: Record<string, unknown>,
): Promise<T> {
  try {
    return await invokeRest<T>(functionName, method, body);
  } catch (error) {
    if (error instanceof DataGatewayError) {
      throw new HabitApiError(error.message, error.isNetworkError);
    }
    throw new HabitApiError(error instanceof Error ? error.message : "Error inesperado");
  }
}

/** Returns every habit (active and archived), oldest start first. */
export async function listHabits(): Promise<Habit[]> {
  const rows = await call<HabitRow[]>("gessalud-habits", "GET");
  return rows.map(toHabit);
}

/** Returns every habit event of the user, newest first (grouped client-side). */
export async function listHabitEvents(): Promise<HabitEvent[]> {
  const rows = await call<HabitEventRow[]>("gessalud-habit-events", "GET");
  return rows.map(toHabitEvent);
}

export async function addHabit(input: HabitInput): Promise<Habit> {
  return toHabit(await call<HabitRow>("gessalud-habits", "POST", { input }));
}

export async function updateHabit(id: string, input: HabitInput): Promise<Habit> {
  return toHabit(await call<HabitRow>("gessalud-habits", "PUT", { id, input }));
}

/** Archives (or reactivates) a habit instead of deleting it when it has history. */
export async function setHabitActive(id: string, isActive: boolean): Promise<Habit> {
  return toHabit(await call<HabitRow>("gessalud-habits", "PATCH", { id, isActive }));
}

/** Hard delete; the UI only offers it for habits without events. */
export async function deleteHabit(id: string): Promise<void> {
  await call<null>("gessalud-habits", "DELETE", { id });
}

export async function addHabitEvent(
  habitTrackerId: string,
  input: { eventType: HabitEventType; note: string | null },
): Promise<HabitEvent> {
  return toHabitEvent(
    await call<HabitEventRow>("gessalud-habit-events", "POST", { habitTrackerId, input }),
  );
}

import { supabase } from "@/lib/supabase";
import type { WeightLogInput } from "@/features/weight/schemas";

export interface WeightLog {
  id: string;
  weightKg: number;
  /** Plain date (YYYY-MM-DD). */
  recordedAt: string;
  note: string | null;
}

export class WeightApiError extends Error {
  constructor(
    message: string,
    readonly isNetworkError = false,
  ) {
    super(message);
    this.name = "WeightApiError";
  }
}

interface WeightLogRow {
  id: string;
  weight_kg: number | string;
  recorded_at: string;
  note: string | null;
}

const COLUMNS = "id, weight_kg, recorded_at, note";

function toApiError(error: { message: string }): WeightApiError {
  // PostgREST requests that never reach the server surface as fetch errors.
  const isNetwork = error.message.toLowerCase().includes("fetch");
  return new WeightApiError(error.message, isNetwork);
}

function toWeightLog(row: WeightLogRow): WeightLog {
  return {
    id: row.id,
    weightKg: Number(row.weight_kg),
    recordedAt: row.recorded_at,
    note: row.note,
  };
}

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw new WeightApiError(error.message);
  }
  if (!data.session) {
    throw new WeightApiError("No hay sesión activa");
  }
  return data.session.user.id;
}

/** Returns the user's weight logs, newest first. */
export async function listWeightLogs(): Promise<WeightLog[]> {
  const { data, error } = await supabase
    .from("gessalud_weight_logs")
    .select(COLUMNS)
    .order("recorded_at", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw toApiError(error);
  }
  return ((data ?? []) as WeightLogRow[]).map(toWeightLog);
}

export async function addWeightLog(input: WeightLogInput): Promise<WeightLog> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("gessalud_weight_logs")
    .insert({
      user_id: userId,
      weight_kg: input.weightKg,
      recorded_at: input.recordedAt,
      note: input.note,
    })
    .select(COLUMNS)
    .single<WeightLogRow>();

  if (error) {
    throw toApiError(error);
  }
  return toWeightLog(data);
}

export async function updateWeightLog(id: string, input: WeightLogInput): Promise<WeightLog> {
  const { data, error } = await supabase
    .from("gessalud_weight_logs")
    .update({
      weight_kg: input.weightKg,
      recorded_at: input.recordedAt,
      note: input.note,
    })
    .eq("id", id)
    .select(COLUMNS)
    .single<WeightLogRow>();

  if (error) {
    throw toApiError(error);
  }
  return toWeightLog(data);
}

export async function deleteWeightLog(id: string): Promise<void> {
  const { error } = await supabase.from("gessalud_weight_logs").delete().eq("id", id);

  if (error) {
    throw toApiError(error);
  }
}

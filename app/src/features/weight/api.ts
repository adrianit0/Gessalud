import { DataGatewayError, invokeRest, type HttpMethod } from "@/lib/data-gateway";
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

function toWeightLog(row: WeightLogRow): WeightLog {
  return {
    id: row.id,
    weightKg: Number(row.weight_kg),
    recordedAt: row.recorded_at,
    note: row.note,
  };
}

/** Calls the weight edge function, mapping its errors to WeightApiError. */
async function call<T>(method: HttpMethod, body?: Record<string, unknown>): Promise<T> {
  try {
    return await invokeRest<T>("gessalud-weight", method, body);
  } catch (error) {
    if (error instanceof DataGatewayError) {
      throw new WeightApiError(error.message, error.isNetworkError);
    }
    throw new WeightApiError(error instanceof Error ? error.message : "Error inesperado");
  }
}

/** Returns the user's weight logs, newest first. */
export async function listWeightLogs(): Promise<WeightLog[]> {
  const rows = await call<WeightLogRow[]>("GET");
  return rows.map(toWeightLog);
}

export async function addWeightLog(input: WeightLogInput): Promise<WeightLog> {
  return toWeightLog(await call<WeightLogRow>("POST", { input }));
}

export async function updateWeightLog(id: string, input: WeightLogInput): Promise<WeightLog> {
  return toWeightLog(await call<WeightLogRow>("PUT", { id, input }));
}

export async function deleteWeightLog(id: string): Promise<void> {
  await call<null>("DELETE", { id });
}

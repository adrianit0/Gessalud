import { DataGatewayError, invokeRest, type HttpMethod } from "@/lib/data-gateway";
import type { HydrationSettingsInput } from "@/features/hydration/schemas";

export interface HydrationSettings {
  dailyGoalMl: number;
  glassSizeMl: number;
}

export interface HydrationLog {
  /** Local calendar date YYYY-MM-DD. */
  day: string;
  glasses: number;
}

export class HydrationApiError extends Error {
  constructor(
    message: string,
    readonly isNetworkError = false,
  ) {
    super(message);
    this.name = "HydrationApiError";
  }
}

interface HydrationSettingsRow {
  daily_goal_ml: number | string;
  glass_size_ml: number | string;
}

interface HydrationLogRow {
  day: string;
  glasses: number | string;
}

async function call<T>(
  functionName: "gessalud-hydration-settings" | "gessalud-hydration-logs",
  method: HttpMethod,
  body?: Record<string, unknown>,
): Promise<T> {
  try {
    return await invokeRest<T>(functionName, method, body);
  } catch (error) {
    if (error instanceof DataGatewayError) {
      throw new HydrationApiError(error.message, error.isNetworkError);
    }
    throw new HydrationApiError(error instanceof Error ? error.message : "Error inesperado");
  }
}

/** The user's hydration config, or null if not set yet (defaults apply). */
export async function getHydrationSettings(): Promise<HydrationSettings | null> {
  const row = await call<HydrationSettingsRow | null>("gessalud-hydration-settings", "GET");
  if (!row) {
    return null;
  }
  return { dailyGoalMl: Number(row.daily_goal_ml), glassSizeMl: Number(row.glass_size_ml) };
}

export async function upsertHydrationSettings(input: HydrationSettingsInput): Promise<void> {
  await call<null>("gessalud-hydration-settings", "PUT", { input });
}

/** All daily counters (one row per day), newest first. */
export async function listHydrationLogs(): Promise<HydrationLog[]> {
  const rows = await call<HydrationLogRow[]>("gessalud-hydration-logs", "GET");
  return rows.map((row) => ({ day: row.day, glasses: Number(row.glasses) }));
}

/** Sets the glass count for a day (upsert). */
export async function setHydrationGlasses(day: string, glasses: number): Promise<void> {
  await call<null>("gessalud-hydration-logs", "PUT", { day, glasses });
}

import { DataGatewayError, invokeRest, type HttpMethod } from "@/lib/data-gateway";

export interface ProfileSettings {
  heightCm: number | null;
  initialWeightKg: number | null;
  goals: string | null;
  unitSystem: "metric" | "imperial";
}

export class ProfileApiError extends Error {
  constructor(
    message: string,
    readonly isNetworkError = false,
  ) {
    super(message);
    this.name = "ProfileApiError";
  }
}

interface ProfileSettingsRow {
  height_cm: number | string | null;
  initial_weight_kg: number | string | null;
  goals: string | null;
  unit_system: "metric" | "imperial";
}

function toNullableNumber(value: number | string | null): number | null {
  return value === null ? null : Number(value);
}

async function call<T>(method: HttpMethod, body?: Record<string, unknown>): Promise<T> {
  try {
    return await invokeRest<T>("gessalud-profile", method, body);
  } catch (error) {
    if (error instanceof DataGatewayError) {
      throw new ProfileApiError(error.message, error.isNetworkError);
    }
    throw new ProfileApiError(error instanceof Error ? error.message : "Error inesperado");
  }
}

/** Returns the user's 1:1 settings row, or null if it does not exist yet. */
export async function getProfileSettings(): Promise<ProfileSettings | null> {
  const row = await call<ProfileSettingsRow | null>("GET");
  if (!row) {
    return null;
  }
  return {
    heightCm: toNullableNumber(row.height_cm),
    initialWeightKg: toNullableNumber(row.initial_weight_kg),
    goals: row.goals,
    unitSystem: row.unit_system,
  };
}

export async function upsertProfileSettings(input: ProfileSettings): Promise<void> {
  await call<null>("PUT", { input });
}

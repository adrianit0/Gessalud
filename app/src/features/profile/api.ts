import { supabase } from "@/lib/supabase";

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

function toApiError(error: { message: string }): ProfileApiError {
  // PostgREST requests that never reach the server surface as fetch errors.
  const isNetwork = error.message.toLowerCase().includes("fetch");
  return new ProfileApiError(error.message, isNetwork);
}

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw new ProfileApiError(error.message);
  }
  if (!data.session) {
    throw new ProfileApiError("No hay sesión activa");
  }
  return data.session.user.id;
}

function toNullableNumber(value: number | string | null): number | null {
  return value === null ? null : Number(value);
}

/** Returns the user's 1:1 settings row, or null if it does not exist yet. */
export async function getProfileSettings(): Promise<ProfileSettings | null> {
  const { data, error } = await supabase
    .from("gessalud_profile_settings")
    .select("height_cm, initial_weight_kg, goals, unit_system")
    .maybeSingle<ProfileSettingsRow>();

  if (error) {
    throw toApiError(error);
  }
  if (!data) {
    return null;
  }
  return {
    heightCm: toNullableNumber(data.height_cm),
    initialWeightKg: toNullableNumber(data.initial_weight_kg),
    goals: data.goals,
    unitSystem: data.unit_system,
  };
}

export async function upsertProfileSettings(input: ProfileSettings): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase.from("gessalud_profile_settings").upsert(
    {
      user_id: userId,
      height_cm: input.heightCm,
      initial_weight_kg: input.initialWeightKg,
      goals: input.goals,
      unit_system: input.unitSystem,
    },
    { onConflict: "user_id" },
  );

  if (error) {
    throw toApiError(error);
  }
}

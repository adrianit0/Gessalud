// Shared Supabase client helpers for Gessalud edge functions (T-09).

import { createClient } from "npm:@supabase/supabase-js@2";

export function getRequiredEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) {
    throw new Error(`${name} is not configured.`);
  }
  return value;
}

/** Client bound to the anon key: used for auth operations on behalf of the user. */
export function getAnonClient() {
  return createClient(getRequiredEnv("SUPABASE_URL"), getRequiredEnv("SUPABASE_ANON_KEY"));
}

/**
 * Client bound to the service role key: bypasses RLS. Only for privileged
 * server-side steps (profile upsert, role assignment); never expose its output
 * without filtering.
 */
export function getAdminClient() {
  return createClient(
    getRequiredEnv("SUPABASE_URL"),
    getRequiredEnv("SUPABASE_SERVICE_ROLE_KEY"),
  );
}

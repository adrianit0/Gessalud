import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export class AuthApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly isNetworkError = false,
  ) {
    super(message);
    this.name = "AuthApiError";
  }
}

interface EdgeFunctionError {
  error?: string;
}

async function callAuthFunction<TBody extends object>(
  name: "auth-login" | "auth-register",
  body: TBody,
): Promise<{ session: Session | null }> {
  const { data, error } = await supabase.functions.invoke(name, { body });

  if (error) {
    // FunctionsHttpError carries the JSON body returned by the edge function.
    if ("context" in error && error.context instanceof Response) {
      const response = error.context;
      const payload = (await response.json().catch(() => null)) as EdgeFunctionError | null;
      throw new AuthApiError(payload?.error ?? error.message, response.status);
    }
    // FunctionsFetchError: the request never reached the function (offline, DNS...).
    const isNetwork = error.name === "FunctionsFetchError";
    throw new AuthApiError(error.message, undefined, isNetwork);
  }

  // Both edge functions return the Supabase auth payload ({ session, user, ... }).
  const session = (data as { session?: Session | null })?.session ?? null;

  if (session) {
    // Hand the session to supabase-js so it persists it and refreshes tokens.
    const { error: setError } = await supabase.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });
    if (setError) {
      throw new AuthApiError(setError.message);
    }
  }

  return { session };
}

export function login(input: { email: string; password: string }) {
  return callAuthFunction("auth-login", input);
}

/**
 * Registers a new account. Depending on the project's email-confirmation
 * setting (DP-03), the returned session may be null; callers must handle
 * the "check your email" case.
 */
export function register(input: {
  email: string;
  password: string;
  name: string;
  username: string;
}) {
  return callAuthFunction("auth-register", input);
}

export async function logout() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new AuthApiError(error.message);
  }
}

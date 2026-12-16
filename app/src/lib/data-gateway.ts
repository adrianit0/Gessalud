import { supabase } from "@/lib/supabase";

/**
 * Error from a data edge function. `isNetworkError` marks requests that never
 * reached the function (offline/DNS), so features can show a connection
 * message instead of a generic one — same contract as the old api errors.
 */
export class DataGatewayError extends Error {
  constructor(
    message: string,
    readonly isNetworkError = false,
  ) {
    super(message);
    this.name = "DataGatewayError";
  }
}

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface EdgeFunctionError {
  error?: string;
}

/**
 * Calls one of the per-resource data edge functions (ADR-006). Each resource
 * is its own function (URI); the operation is the HTTP method (GET = list,
 * POST = create, PUT = update, PATCH = partial, DELETE = delete). supabase-js
 * attaches the user's JWT, which the function verifies before running.
 * Returns the `data` payload the function produced. `query` adds URL parameters
 * (e.g. the `since`/`limit` cursor of offline-first sync resources, ADR-007).
 */
export async function invokeRest<T>(
  functionName: string,
  method: HttpMethod,
  body?: Record<string, unknown>,
  query?: Record<string, string>,
): Promise<T> {
  const search = query ? new URLSearchParams(query).toString() : "";
  const target = search ? `${functionName}?${search}` : functionName;
  const { data, error } = await supabase.functions.invoke(target, {
    method,
    ...(body !== undefined ? { body } : {}),
  });

  if (error) {
    // FunctionsHttpError carries the JSON body returned by the function.
    if ("context" in error && error.context instanceof Response) {
      const payload = (await error.context.json().catch(() => null)) as EdgeFunctionError | null;
      throw new DataGatewayError(payload?.error ?? error.message);
    }
    // FunctionsFetchError: the request never reached the function.
    throw new DataGatewayError(error.message, error.name === "FunctionsFetchError");
  }

  return (data as { data: T }).data;
}

/**
 * Offline-first sync resources (ADR-007): downloads the rows changed after the
 * server cursor (`synced_at`), at most `limit`. Errors are DataGatewayError
 * (with `isNetworkError`), which the sync engine understands.
 */
export function pullSince<T>(functionName: string, since: string | null, limit: number) {
  const query: Record<string, string> = since
    ? { since, limit: String(limit) }
    : { limit: String(limit) };
  return invokeRest<T[]>(functionName, "GET", undefined, query);
}

/** Offline-first sync resources: idempotent batch upsert (newest updatedAt wins). */
export async function pushItems(functionName: string, items: unknown[]): Promise<void> {
  await invokeRest<null>(functionName, "PUT", { items });
}

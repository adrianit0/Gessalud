// Shared helpers for offline-first sync resources (ADR-007): incremental
// download by server cursor (`GET ?since=&limit=`) and idempotent batch
// upserts (`PUT { items }`). No registry imports, so it is unit-testable offline.

import { HttpError } from "./http.ts";

export const DEFAULT_PAGE_SIZE = 500;
export const MAX_PAGE_SIZE = 1000;
export const MAX_BATCH_SIZE = 500;

export interface SyncPage {
  /** Server cursor (synced_at of the last row already received), or null = from the start. */
  since: string | null;
  limit: number;
}

/** Parses and validates `since` (ISO timestamp) and `limit` from the query string. */
export function parseSyncPage(query: URLSearchParams): SyncPage {
  const rawSince = query.get("since");
  let since: string | null = null;
  if (rawSince) {
    const parsed = new Date(rawSince);
    if (Number.isNaN(parsed.getTime())) {
      throw new HttpError(400, "Invalid 'since' cursor");
    }
    since = rawSince;
  }

  const rawLimit = query.get("limit");
  let limit = DEFAULT_PAGE_SIZE;
  if (rawLimit) {
    const parsed = Number(rawLimit);
    if (!Number.isInteger(parsed) || parsed < 1) {
      throw new HttpError(400, "Invalid 'limit'");
    }
    limit = Math.min(parsed, MAX_PAGE_SIZE);
  }
  return { since, limit };
}

/** Returns `body.items` as a non-empty array within the batch limit, or throws 400. */
// deno-lint-ignore no-explicit-any
export function requireItems(body: Record<string, any>): Record<string, unknown>[] {
  const items = body.items;
  if (!Array.isArray(items) || items.length === 0) {
    throw new HttpError(400, "'items' must be a non-empty array");
  }
  if (items.length > MAX_BATCH_SIZE) {
    throw new HttpError(400, `At most ${MAX_BATCH_SIZE} items per batch`);
  }
  for (const item of items) {
    if (typeof item !== "object" || item === null || typeof item.updatedAt !== "string") {
      throw new HttpError(400, "Every item needs an 'updatedAt' timestamp");
    }
  }
  return items;
}

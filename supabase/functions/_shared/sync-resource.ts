// Handlers for an offline-first sync resource (ADR-007), so each function only
// declares its table, columns, SQL upsert function and payload mapping:
//   GET ?since=&limit= → rows changed after the server cursor (incl. soft-deleted),
//                        ordered by synced_at.
//   PUT { items }      → idempotent batch upsert via the SQL function (newest
//                        updated_at wins).

import { type Body, expectError, type MethodHandler, unwrap } from "./rest.ts";
import { parseSyncPage, requireItems } from "./sync.ts";

export interface SyncResourceSpec {
  table: string;
  columns: string;
  /** SQL function `gessalud_upsert_<resource>(items jsonb)`. */
  upsertFunction: string;
  /** camelCase item from the client → snake_case record for the SQL function. */
  toRecord: (item: Body) => Record<string, unknown>;
}

export function syncHandlers(spec: SyncResourceSpec): Record<"GET" | "PUT", MethodHandler> {
  return {
    GET: ({ client, query }) => {
      const { since, limit } = parseSyncPage(query);
      let request = client
        .from(spec.table)
        .select(spec.columns)
        .order("synced_at", { ascending: true })
        .order("id", { ascending: true })
        .limit(limit);
      if (since) {
        request = request.gt("synced_at", since);
      }
      return request.then(unwrap);
    },

    PUT: ({ client, body }) =>
      client
        .rpc(spec.upsertFunction, { items: requireItems(body).map(spec.toRecord) })
        .then(expectError),
  };
}

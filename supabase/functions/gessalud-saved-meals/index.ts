// gessalud-saved-meals — saved meals (gessalud_saved_meals), items as jsonb.
// Offline-first sync resource (ADR-007):
//   GET ?since=&limit= → rows changed after the server cursor (incl. soft-deleted).
//   PUT { items }      → idempotent batch upsert via gessalud_upsert_saved_meals:
//                        the newest updated_at wins.

import { type Body, expectError, serveResource, unwrap } from "../_shared/rest.ts";
import { parseSyncPage, requireItems } from "../_shared/sync.ts";

const COLUMNS = "id, name, items, created_at, updated_at, deleted_at, synced_at";

function toRecord(item: Body) {
  return {
    id: item.id,
    name: item.name,
    items: Array.isArray(item.items) ? item.items : [],
    created_at: item.createdAt ?? null,
    updated_at: item.updatedAt,
    deleted_at: item.deletedAt ?? null,
  };
}

serveResource({
  GET: ({ client, query }) => {
    const { since, limit } = parseSyncPage(query);
    let request = client
      .from("gessalud_saved_meals")
      .select(COLUMNS)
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
      .rpc("gessalud_upsert_saved_meals", { items: requireItems(body).map(toRecord) })
      .then(expectError),
});

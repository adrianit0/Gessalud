// gessalud-day-notes — one free-text note per day (gessalud_day_notes).
// Offline-first sync resource (ADR-007):
//   GET ?since=&limit= → notes changed after the server cursor, ordered by synced_at.
//   PUT { items }      → idempotent batch upsert keyed by (user, date) via
//                        gessalud_upsert_day_notes: the newest updated_at wins.
// An empty note means "no note" (there is no delete).

import { type Body, expectError, serveResource, unwrap } from "../_shared/rest.ts";
import { parseSyncPage, requireItems } from "../_shared/sync.ts";

const COLUMNS = "note_date, note, updated_at, synced_at";

function toRecord(item: Body) {
  return {
    note_date: item.noteDate,
    note: typeof item.note === "string" ? item.note : "",
    updated_at: item.updatedAt,
  };
}

serveResource({
  GET: ({ client, query }) => {
    const { since, limit } = parseSyncPage(query);
    let request = client
      .from("gessalud_day_notes")
      .select(COLUMNS)
      .order("synced_at", { ascending: true })
      .order("note_date", { ascending: true })
      .limit(limit);
    if (since) {
      request = request.gt("synced_at", since);
    }
    return request.then(unwrap);
  },

  PUT: ({ client, body }) =>
    client
      .rpc("gessalud_upsert_day_notes", { items: requireItems(body).map(toRecord) })
      .then(expectError),
});

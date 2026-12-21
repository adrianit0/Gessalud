// gessalud-gym-routines — gym routines (It-19, ADR-010). The whole routine (days
// and their exercises) is one record: `days` as jsonb.
// Offline-first sync resource (ADR-007):
//   GET ?since=&limit= → rows changed after the server cursor (incl. soft-deleted).
//   PUT { items }      → idempotent batch upsert via gessalud_upsert_gym_routines:
//                        the newest updated_at wins.

import { type Body, serveResource } from "../_shared/rest.ts";
import { syncHandlers } from "../_shared/sync-resource.ts";

serveResource(
  syncHandlers({
    table: "gessalud_gym_routines",
    columns: "id, name, position, days, created_at, updated_at, deleted_at, synced_at",
    upsertFunction: "gessalud_upsert_gym_routines",
    toRecord: (item: Body) => ({
      id: item.id,
      name: item.name,
      position: item.position ?? 0,
      days: Array.isArray(item.days) ? item.days : [],
      created_at: item.createdAt ?? null,
      updated_at: item.updatedAt,
      deleted_at: item.deletedAt ?? null,
    }),
  }),
);

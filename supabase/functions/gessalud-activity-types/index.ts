// gessalud-activity-types — activity type catalog (global + own). Offline-first
// sync resource since It-10 (ADR-007): GET ?since=&limit= returns global and own
// types; PUT { items } upserts own types only (RLS keeps global rows read-only).
// Own types carry an approximate duration and kcal (script-011) and are
// soft-deleted. A colliding name gets a " (2)" suffix.

import { type Body, serveResource } from "../_shared/rest.ts";
import { syncHandlers } from "../_shared/sync-resource.ts";

serveResource(
  syncHandlers({
    table: "gessalud_activity_types",
    columns:
      "id, user_id, name, duration_minutes, calories, created_at, updated_at, deleted_at, synced_at",
    upsertFunction: "gessalud_upsert_activity_types",
    toRecord: (item: Body) => ({
      id: item.id,
      name: item.name,
      duration_minutes: item.durationMinutes ?? null,
      calories: item.calories ?? null,
      created_at: item.createdAt ?? null,
      updated_at: item.updatedAt,
      deleted_at: item.deletedAt ?? null,
    }),
  }),
);

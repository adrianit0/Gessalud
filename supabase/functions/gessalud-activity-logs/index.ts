// gessalud-activity-logs — activity logs. Offline-first sync resource since
// It-10 (ADR-007): GET ?since=&limit= · PUT { items } (newest wins; soft delete).
// Duration and kcal burned (script-011): the diary adds the kcal to the day's goal.

import { type Body, serveResource } from "../_shared/rest.ts";
import { syncHandlers } from "../_shared/sync-resource.ts";

serveResource(
  syncHandlers({
    table: "gessalud_activity_logs",
    columns:
      "id, activity_type_id, performed_at, completion, quality, note, duration_minutes, " +
      "calories, created_at, updated_at, deleted_at, synced_at",
    upsertFunction: "gessalud_upsert_activity_logs",
    toRecord: (item: Body) => ({
      id: item.id,
      activity_type_id: item.activityTypeId,
      performed_at: item.performedAt,
      completion: item.completion ?? null,
      quality: item.quality ?? null,
      note: item.note ?? null,
      duration_minutes: item.durationMinutes ?? null,
      calories: item.calories ?? null,
      created_at: item.createdAt ?? null,
      updated_at: item.updatedAt,
      deleted_at: item.deletedAt ?? null,
    }),
  }),
);

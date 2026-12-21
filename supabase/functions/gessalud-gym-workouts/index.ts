// gessalud-gym-workouts — finished gym workouts (It-19, ADR-010): day + duration
// (no times, DG-3), copies of the routine/day/exercise names and the sets done
// (`exercises` as jsonb), plus the activity log created on finishing, if any.
// Offline-first sync resource (ADR-007):
//   GET ?since=&limit= → rows changed after the server cursor (incl. soft-deleted).
//   PUT { items }      → idempotent batch upsert via gessalud_upsert_gym_workouts:
//                        the newest updated_at wins.

import { type Body, serveResource } from "../_shared/rest.ts";
import { syncHandlers } from "../_shared/sync-resource.ts";

serveResource(
  syncHandlers({
    table: "gessalud_gym_workouts",
    columns:
      "id, routine_id, day_id, routine_name, day_name, performed_on, duration_minutes, exercises, activity_log_id, created_at, updated_at, deleted_at, synced_at",
    upsertFunction: "gessalud_upsert_gym_workouts",
    toRecord: (item: Body) => ({
      id: item.id,
      routine_id: item.routineId ?? null,
      day_id: item.dayId ?? null,
      routine_name: item.routineName,
      day_name: item.dayName,
      performed_on: item.performedOn,
      duration_minutes: item.durationMinutes,
      exercises: Array.isArray(item.exercises) ? item.exercises : [],
      activity_log_id: item.activityLogId ?? null,
      created_at: item.createdAt ?? null,
      updated_at: item.updatedAt,
      deleted_at: item.deletedAt ?? null,
    }),
  }),
);

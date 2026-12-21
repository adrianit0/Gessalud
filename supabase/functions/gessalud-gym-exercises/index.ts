// gessalud-gym-exercises — gym exercise catalog (global + own, It-19, ADR-010).
// Offline-first sync resource (ADR-007): GET ?since=&limit= returns global and
// own exercises; PUT { items } upserts own exercises only (RLS keeps global rows
// read-only). Soft-deleted. A colliding own name gets a " (2)" suffix.

import { type Body, serveResource } from "../_shared/rest.ts";
import { syncHandlers } from "../_shared/sync-resource.ts";

serveResource(
  syncHandlers({
    table: "gessalud_gym_exercises",
    columns:
      "id, user_id, name, primary_muscles, secondary_muscles, equipment, created_at, updated_at, deleted_at, synced_at",
    upsertFunction: "gessalud_upsert_gym_exercises",
    toRecord: (item: Body) => ({
      id: item.id,
      name: item.name,
      primary_muscles: Array.isArray(item.primaryMuscles) ? item.primaryMuscles : [],
      secondary_muscles: Array.isArray(item.secondaryMuscles) ? item.secondaryMuscles : [],
      equipment: item.equipment ?? null,
      created_at: item.createdAt ?? null,
      updated_at: item.updatedAt,
      deleted_at: item.deletedAt ?? null,
    }),
  }),
);

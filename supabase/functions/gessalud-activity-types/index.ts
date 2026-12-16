// gessalud-activity-types — activity type catalog (gessalud_activity_types,
// global + own). ADR-006:
//   GET    = list (global + own)
//   POST   = create own (name + optional duration and kcal, script-011)
//   PUT    = update own (RLS: global rows are read-only)
//   DELETE = delete own (fails while logs use it: FK)

import { type Body, expectError, serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS = "id, user_id, name, duration_minutes, calories";

function fields(input: Body) {
  return {
    name: input.name,
    duration_minutes: input.durationMinutes ?? null,
    calories: input.calories ?? null,
  };
}

serveResource({
  GET: ({ client }) =>
    client
      .from("gessalud_activity_types")
      .select(COLUMNS)
      .order("name", { ascending: true })
      .then(unwrap),

  // Accepts `{ input }` (It-9) and the older `{ name }` body.
  POST: ({ client, userId, body }) =>
    client
      .from("gessalud_activity_types")
      .insert({ user_id: userId, ...fields(body.input ?? { name: body.name }) })
      .select(COLUMNS)
      .single()
      .then(unwrap),

  PUT: ({ client, userId, body }) =>
    client
      .from("gessalud_activity_types")
      .update(fields(body.input))
      .eq("id", body.id)
      .eq("user_id", userId)
      .select(COLUMNS)
      .single()
      .then(unwrap),

  DELETE: ({ client, userId, body }) =>
    client
      .from("gessalud_activity_types")
      .delete()
      .eq("id", body.id)
      .eq("user_id", userId)
      .then(expectError),
});

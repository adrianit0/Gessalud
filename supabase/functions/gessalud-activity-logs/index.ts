// gessalud-activity-logs — activity logs (gessalud_activity_logs). GET = list ·
// POST = create · PUT = update · DELETE (ADR-006). Activity types are a
// separate resource: see gessalud-activity-types. It-9 (script-011): duration
// and kcal burned (the diary adds them to the day's goal).

import { expectError, serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS =
  "id, activity_type_id, performed_at, completion, quality, note, duration_minutes, calories";

serveResource({
  GET: ({ client }) =>
    client
      .from("gessalud_activity_logs")
      .select(COLUMNS)
      .order("performed_at", { ascending: false })
      .then(unwrap),

  POST: ({ client, userId, body }) =>
    client
      .from("gessalud_activity_logs")
      .insert({
        user_id: userId,
        activity_type_id: body.input.activityTypeId,
        performed_at: body.input.performedAt,
        completion: body.input.completion,
        quality: body.input.quality,
        note: body.input.note,
        duration_minutes: body.input.durationMinutes ?? null,
        calories: body.input.calories ?? null,
      })
      .select(COLUMNS)
      .single()
      .then(unwrap),

  PUT: ({ client, body }) =>
    client
      .from("gessalud_activity_logs")
      .update({
        activity_type_id: body.input.activityTypeId,
        performed_at: body.input.performedAt,
        completion: body.input.completion,
        quality: body.input.quality,
        note: body.input.note,
        duration_minutes: body.input.durationMinutes ?? null,
        calories: body.input.calories ?? null,
      })
      .eq("id", body.id)
      .select(COLUMNS)
      .single()
      .then(unwrap),

  DELETE: ({ client, body }) =>
    client.from("gessalud_activity_logs").delete().eq("id", body.id).then(expectError),
});

// gessalud-habit-events — habit events (gessalud_habit_events): relapses,
// risks, notes. GET = list · POST = create (ADR-006).

import { serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS = "id, habit_tracker_id, event_type, occurred_at, note";

serveResource({
  GET: ({ client }) =>
    client
      .from("gessalud_habit_events")
      .select(COLUMNS)
      .order("occurred_at", { ascending: false })
      .then(unwrap),

  POST: ({ client, userId, body }) =>
    client
      .from("gessalud_habit_events")
      .insert({
        user_id: userId,
        habit_tracker_id: body.habitTrackerId,
        event_type: body.input.eventType,
        note: body.input.note,
      })
      .select(COLUMNS)
      .single()
      .then(unwrap),
});

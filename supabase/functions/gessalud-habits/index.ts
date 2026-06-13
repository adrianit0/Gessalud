// gessalud-habits — habit trackers (gessalud_habit_trackers). GET = list ·
// POST = create · PUT = update · PATCH = archive/reactivate · DELETE (ADR-006).
// Habit events are a separate resource: see gessalud-habit-events.

import { expectError, serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS = "id, name, description, started_at, motivation, reset_on_relapse, is_active";

serveResource({
  GET: ({ client }) =>
    client
      .from("gessalud_habit_trackers")
      .select(COLUMNS)
      .order("started_at", { ascending: true })
      .order("created_at", { ascending: true })
      .then(unwrap),

  POST: ({ client, userId, body }) =>
    client
      .from("gessalud_habit_trackers")
      .insert({
        user_id: userId,
        name: body.input.name,
        description: body.input.description,
        started_at: body.input.startedAt,
        motivation: body.input.motivation,
        reset_on_relapse: body.input.resetOnRelapse,
      })
      .select(COLUMNS)
      .single()
      .then(unwrap),

  PUT: ({ client, body }) =>
    client
      .from("gessalud_habit_trackers")
      .update({
        name: body.input.name,
        description: body.input.description,
        started_at: body.input.startedAt,
        motivation: body.input.motivation,
        reset_on_relapse: body.input.resetOnRelapse,
      })
      .eq("id", body.id)
      .select(COLUMNS)
      .single()
      .then(unwrap),

  // Archive or reactivate (partial update of is_active).
  PATCH: ({ client, body }) =>
    client
      .from("gessalud_habit_trackers")
      .update({ is_active: body.isActive })
      .eq("id", body.id)
      .select(COLUMNS)
      .single()
      .then(unwrap),

  DELETE: ({ client, body }) =>
    client.from("gessalud_habit_trackers").delete().eq("id", body.id).then(expectError),
});

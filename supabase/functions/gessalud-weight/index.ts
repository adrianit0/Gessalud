// gessalud-weight — weight logs (gessalud_weight_logs). One resource, one URI.
// GET = list · POST = create · PUT = update · DELETE = delete (ADR-006).

import { expectError, serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS = "id, weight_kg, recorded_at, note";

serveResource({
  GET: ({ client }) =>
    client
      .from("gessalud_weight_logs")
      .select(COLUMNS)
      .order("recorded_at", { ascending: false })
      .order("created_at", { ascending: false })
      .then(unwrap),

  POST: ({ client, userId, body }) =>
    client
      .from("gessalud_weight_logs")
      .insert({
        user_id: userId,
        weight_kg: body.input.weightKg,
        recorded_at: body.input.recordedAt,
        note: body.input.note,
      })
      .select(COLUMNS)
      .single()
      .then(unwrap),

  PUT: ({ client, body }) =>
    client
      .from("gessalud_weight_logs")
      .update({
        weight_kg: body.input.weightKg,
        recorded_at: body.input.recordedAt,
        note: body.input.note,
      })
      .eq("id", body.id)
      .select(COLUMNS)
      .single()
      .then(unwrap),

  DELETE: ({ client, body }) =>
    client.from("gessalud_weight_logs").delete().eq("id", body.id).then(expectError),
});

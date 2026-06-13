// gessalud-foods — food catalog (gessalud_foods). GET = list (incl. deleted) ·
// POST = create · PUT = update name/calories · DELETE = soft-delete (ADR-006).

import { serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS = "id, name, unit, calories_reference, calories_pending, deleted_at";

serveResource({
  GET: ({ client }) =>
    client.from("gessalud_foods").select(COLUMNS).order("name", { ascending: true }).then(unwrap),

  POST: ({ client, userId, body }) =>
    client
      .from("gessalud_foods")
      .insert({
        user_id: userId,
        name: body.input.name,
        unit: body.input.unit,
        calories_reference: body.input.caloriesReference,
        calories_pending: body.input.caloriesPending,
      })
      .select(COLUMNS)
      .single()
      .then(unwrap),

  PUT: ({ client, body }) =>
    client
      .from("gessalud_foods")
      .update({
        name: body.input.name,
        calories_reference: body.input.caloriesReference,
        calories_pending: body.input.caloriesPending,
      })
      .eq("id", body.id)
      .select(COLUMNS)
      .single()
      .then(unwrap),

  // Soft-delete: the food disappears from the catalog but recipes keep it.
  DELETE: ({ client, body }) =>
    client
      .from("gessalud_foods")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", body.id)
      .select(COLUMNS)
      .single()
      .then(unwrap),
});

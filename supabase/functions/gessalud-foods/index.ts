// gessalud-foods — food catalog (gessalud_foods). ADR-006:
//   GET    = list (incl. soft-deleted)
//   POST   = create
//   PUT    = update everything except the unit (immutable: recipes depend on it)
//   PATCH  = toggle favorite
//   DELETE = soft-delete
// Nutrition values (It-8/It-9, script-009) are per the same reference as
// calories_reference: per 1 ud, or per 100 ml / 100 gr.

import { type Body, serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS =
  "id, name, unit, calories_reference, calories_pending, deleted_at, brand, serving_size, " +
  "fat, sat_fat, carbs, sugar, fiber, protein, salt, is_favorite";

/** Editable fields shared by POST and PUT (everything but the unit). */
function editable(input: Body) {
  return {
    name: input.name,
    calories_reference: input.caloriesReference ?? null,
    calories_pending: input.caloriesPending ?? false,
    brand: input.brand ?? null,
    serving_size: input.servingSize ?? null,
    fat: input.fat ?? null,
    sat_fat: input.satFat ?? null,
    carbs: input.carbs ?? null,
    sugar: input.sugar ?? null,
    fiber: input.fiber ?? null,
    protein: input.protein ?? null,
    salt: input.salt ?? null,
    is_favorite: input.isFavorite ?? false,
  };
}

serveResource({
  GET: ({ client }) =>
    client.from("gessalud_foods").select(COLUMNS).order("name", { ascending: true }).then(unwrap),

  POST: ({ client, userId, body }) =>
    client
      .from("gessalud_foods")
      .insert({ user_id: userId, unit: body.input.unit, ...editable(body.input) })
      .select(COLUMNS)
      .single()
      .then(unwrap),

  PUT: ({ client, body }) =>
    client
      .from("gessalud_foods")
      .update(editable(body.input))
      .eq("id", body.id)
      .select(COLUMNS)
      .single()
      .then(unwrap),

  PATCH: ({ client, body }) =>
    client
      .from("gessalud_foods")
      .update({ is_favorite: Boolean(body.isFavorite) })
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

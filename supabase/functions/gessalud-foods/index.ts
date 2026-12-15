// gessalud-foods — food catalog (gessalud_foods). GET = list (incl. deleted) ·
// POST = create (It-8: optional brand/serving/macros/favorite) · PUT = update
// name/calories · DELETE = soft-delete (ADR-006).

import { serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS =
  "id, name, unit, calories_reference, calories_pending, deleted_at, brand, serving_size, " +
  "fat, sat_fat, carbs, sugar, fiber, protein, salt, is_favorite";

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
        // Nutrition fields (It-8, script-009): optional, per the same reference
        // as calories_reference (1 ud or 100 ml/gr).
        brand: body.input.brand ?? null,
        serving_size: body.input.servingSize ?? null,
        fat: body.input.fat ?? null,
        sat_fat: body.input.satFat ?? null,
        carbs: body.input.carbs ?? null,
        sugar: body.input.sugar ?? null,
        fiber: body.input.fiber ?? null,
        protein: body.input.protein ?? null,
        salt: body.input.salt ?? null,
        is_favorite: body.input.isFavorite ?? false,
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

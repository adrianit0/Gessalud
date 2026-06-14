// gessalud-recipe-ratings — recipe ratings (gessalud_recipe_ratings).
// POST = add a rating after cooking a recipe (ADR-006). The list of ratings
// travels with the recipe (gessalud-recipes GET), so there is no GET here.
// RLS limits inserts to recipes owned by the caller.

import { serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS = "id, recipe_id, stars, note, created_at";

serveResource({
  POST: ({ client, body }) =>
    client
      .from("gessalud_recipe_ratings")
      .insert({ recipe_id: body.recipeId, stars: body.stars, note: body.note ?? null })
      .select(COLUMNS)
      .single()
      .then(unwrap),
});

// DEPRECATED (It-8): the nutrition diary (gessalud-diary-entries) replaced
// /food; script-009 migrates these rows. Kept until the owner retires it.
// gessalud-food-logs — meal logs (gessalud_food_logs). GET = list · POST =
// create · PUT = update · DELETE (ADR-006). A meal references a recipe OR a
// food OR free text; calories are a snapshot stored at log time.

import { type Body, expectError, serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS =
  "id, recipe_id, food_id, eaten_at, meal_type, description, calories, quantity, unit, servings, note";

function fields(input: Body) {
  return {
    recipe_id: input.recipeId ?? null,
    food_id: input.foodId ?? null,
    eaten_at: input.eatenAt,
    meal_type: input.mealType,
    description: input.description ?? null,
    calories: input.calories ?? null,
    quantity: input.quantity ?? null,
    unit: input.unit ?? null,
    servings: input.servings ?? null,
    note: input.note ?? null,
  };
}

serveResource({
  GET: ({ client }) =>
    client
      .from("gessalud_food_logs")
      .select(COLUMNS)
      .order("eaten_at", { ascending: false })
      .then(unwrap),

  POST: ({ client, userId, body }) =>
    client
      .from("gessalud_food_logs")
      .insert({ user_id: userId, ...fields(body.input) })
      .select(COLUMNS)
      .single()
      .then(unwrap),

  PUT: ({ client, body }) =>
    client
      .from("gessalud_food_logs")
      .update(fields(body.input))
      .eq("id", body.id)
      .select(COLUMNS)
      .single()
      .then(unwrap),

  DELETE: ({ client, body }) =>
    client.from("gessalud_food_logs").delete().eq("id", body.id).then(expectError),
});

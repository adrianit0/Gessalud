// gessalud-recipes — recipes + their ingredients (replaced server-side).
// GET = list · POST = create · PUT = update · PATCH = set image path ·
// DELETE (ADR-006). Recipe photos live in Storage (direct, not here).

import { type Body, expectError, serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS =
  "id, name, description, servings, instructions, prep_minutes, image_path, is_draft, created_at, " +
  "gessalud_recipe_ingredients(id, food_id, quantity, position)";

// deno-lint-ignore no-explicit-any
async function replaceIngredients(client: any, recipeId: string, ingredients: Body[]) {
  expectError(await client.from("gessalud_recipe_ingredients").delete().eq("recipe_id", recipeId));
  if (ingredients.length > 0) {
    expectError(
      await client.from("gessalud_recipe_ingredients").insert(
        ingredients.map((item, index) => ({
          recipe_id: recipeId,
          food_id: item.foodId,
          quantity: item.quantity,
          position: index,
        })),
      ),
    );
  }
}

// deno-lint-ignore no-explicit-any
function withIngredients(row: any, ingredients: Body[]) {
  return {
    ...row,
    gessalud_recipe_ingredients: ingredients.map((item, index) => ({
      id: `tmp-${index}`,
      food_id: item.foodId,
      quantity: item.quantity,
      position: index,
    })),
  };
}

serveResource({
  GET: ({ client }) =>
    client
      .from("gessalud_recipes")
      .select(COLUMNS)
      .order("created_at", { ascending: false })
      .then(unwrap),

  POST: async ({ client, userId, body }: { client: unknown; userId: string; body: Body }) => {
    // deno-lint-ignore no-explicit-any
    const c = client as any;
    const row = unwrap(
      await c
        .from("gessalud_recipes")
        .insert({
          user_id: userId,
          name: body.meta.name,
          description: body.meta.description,
          servings: body.meta.servings,
          instructions: body.meta.instructions,
          prep_minutes: body.meta.prepMinutes,
          image_path: body.imagePath ?? null,
          is_draft: body.isDraft,
        })
        .select(COLUMNS)
        .single(),
    ) as { id: string };
    await replaceIngredients(c, row.id, body.ingredients ?? []);
    return withIngredients(row, body.ingredients ?? []);
  },

  PUT: async ({ client, body }: { client: unknown; userId: string; body: Body }) => {
    // deno-lint-ignore no-explicit-any
    const c = client as any;
    const row = unwrap(
      await c
        .from("gessalud_recipes")
        .update({
          name: body.meta.name,
          description: body.meta.description,
          servings: body.meta.servings,
          instructions: body.meta.instructions,
          prep_minutes: body.meta.prepMinutes,
          image_path: body.imagePath ?? null,
          is_draft: body.isDraft,
        })
        .eq("id", body.id)
        .select(COLUMNS)
        .single(),
    ) as { id: string };
    await replaceIngredients(c, body.id, body.ingredients ?? []);
    return withIngredients(row, body.ingredients ?? []);
  },

  // Set the photo path after uploading the image to Storage.
  PATCH: ({ client, body }) =>
    client
      .from("gessalud_recipes")
      .update({ image_path: body.imagePath })
      .eq("id", body.id)
      .then(expectError),

  DELETE: ({ client, body }) =>
    client.from("gessalud_recipes").delete().eq("id", body.id).then(expectError),
});

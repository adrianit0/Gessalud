// gessalud-recipes — recipes with their ingredients and steps (replaced
// server-side). GET = list · POST = create · PUT = update · DELETE (ADR-006).
// Each step may carry one photo; step photos live in Storage (direct, not here).

import { type Body, expectError, serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS =
  "id, name, description, servings, instructions, prep_minutes, image_path, is_draft, created_at, " +
  "gessalud_recipe_ingredients(id, food_id, quantity, position), " +
  "gessalud_recipe_steps(id, instruction, image_path, position), " +
  "gessalud_recipe_ratings(id, stars, note, created_at)";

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
async function replaceSteps(client: any, recipeId: string, steps: Body[]) {
  expectError(await client.from("gessalud_recipe_steps").delete().eq("recipe_id", recipeId));
  if (steps.length > 0) {
    expectError(
      await client.from("gessalud_recipe_steps").insert(
        steps.map((step, index) => ({
          recipe_id: recipeId,
          instruction: step.instruction ?? null,
          image_path: step.imagePath ?? null,
          position: index,
        })),
      ),
    );
  }
}

// deno-lint-ignore no-explicit-any
function withChildren(row: any, ingredients: Body[], steps: Body[]) {
  return {
    ...row,
    gessalud_recipe_ingredients: ingredients.map((item, index) => ({
      id: `tmp-${index}`,
      food_id: item.foodId,
      quantity: item.quantity,
      position: index,
    })),
    gessalud_recipe_steps: steps.map((step, index) => ({
      id: `tmp-step-${index}`,
      instruction: step.instruction ?? null,
      image_path: step.imagePath ?? null,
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
          instructions: null,
          prep_minutes: body.meta.prepMinutes,
          image_path: null,
          is_draft: body.isDraft,
        })
        .select(COLUMNS)
        .single(),
    ) as { id: string };
    await replaceIngredients(c, row.id, body.ingredients ?? []);
    await replaceSteps(c, row.id, body.steps ?? []);
    return withChildren(row, body.ingredients ?? [], body.steps ?? []);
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
          prep_minutes: body.meta.prepMinutes,
          is_draft: body.isDraft,
        })
        .eq("id", body.id)
        .select(COLUMNS)
        .single(),
    ) as { id: string };
    await replaceIngredients(c, body.id, body.ingredients ?? []);
    await replaceSteps(c, body.id, body.steps ?? []);
    return withChildren(row, body.ingredients ?? [], body.steps ?? []);
  },

  DELETE: ({ client, body }) =>
    client.from("gessalud_recipes").delete().eq("id", body.id).then(expectError),
});

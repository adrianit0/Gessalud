// gessalud-recipes — recipes with their ingredients and steps, synced as one
// document. Offline-first sync resource since It-10 (ADR-007):
//   GET ?since=&limit= → recipes changed after the cursor (incl. soft-deleted),
//                        with ingredients and steps.
//   PUT { items }      → gessalud_upsert_recipes: when the incoming recipe is
//                        newer, its ingredients and steps replace the stored ones.
// Step photos live in Storage (uploaded directly by the device before the
// recipe is pushed). Ratings are their own resource (gessalud-recipe-ratings).

import { type Body, serveResource } from "../_shared/rest.ts";
import { syncHandlers } from "../_shared/sync-resource.ts";

serveResource(
  syncHandlers({
    table: "gessalud_recipes",
    columns:
      "id, name, description, servings, prep_minutes, is_draft, created_at, updated_at, " +
      "deleted_at, synced_at, " +
      "gessalud_recipe_ingredients(id, food_id, quantity, position), " +
      "gessalud_recipe_steps(id, instruction, image_path, position)",
    upsertFunction: "gessalud_upsert_recipes",
    toRecord: (item: Body) => ({
      id: item.id,
      name: item.name,
      description: item.description ?? null,
      servings: item.servings ?? null,
      prep_minutes: item.prepMinutes ?? null,
      is_draft: item.isDraft ?? true,
      ingredients: Array.isArray(item.ingredients)
        ? item.ingredients.map((ingredient: Body) => ({
          foodId: ingredient.foodId,
          quantity: ingredient.quantity,
        }))
        : [],
      steps: Array.isArray(item.steps)
        ? item.steps.map((step: Body) => ({
          instruction: step.instruction ?? null,
          imagePath: step.imagePath ?? null,
        }))
        : [],
      created_at: item.createdAt ?? null,
      updated_at: item.updatedAt,
      deleted_at: item.deletedAt ?? null,
    }),
  }),
);

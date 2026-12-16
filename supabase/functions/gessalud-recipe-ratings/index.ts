// gessalud-recipe-ratings — ratings given after cooking a recipe (1-5 stars +
// optional note). Offline-first sync resource since It-10 (ADR-007):
// GET ?since=&limit= · PUT { items } (append-only: repeating an id does nothing).
// Access derives from the recipe's owner (RLS).

import { type Body, serveResource } from "../_shared/rest.ts";
import { syncHandlers } from "../_shared/sync-resource.ts";

serveResource(
  syncHandlers({
    table: "gessalud_recipe_ratings",
    columns: "id, recipe_id, stars, note, created_at, updated_at, synced_at",
    upsertFunction: "gessalud_upsert_recipe_ratings",
    toRecord: (item: Body) => ({
      id: item.id,
      recipe_id: item.recipeId,
      stars: item.stars,
      note: item.note ?? null,
      created_at: item.createdAt ?? null,
      updated_at: item.updatedAt,
    }),
  }),
);

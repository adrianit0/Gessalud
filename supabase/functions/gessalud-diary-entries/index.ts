// gessalud-diary-entries — nutrition diary entries (gessalud_diary_entries).
// Offline-first sync resource (ADR-007, within ADR-006's one-function-per-resource):
//   GET ?since=&limit= → rows changed after the server cursor (incl. soft-deleted),
//                        ordered by synced_at.
//   PUT { items }      → idempotent batch upsert (create / edit / soft-delete) via
//                        gessalud_upsert_diary_entries: the newest updated_at wins.
// IDs come from the device; user_id always comes from the verified token (RLS).

import { type Body, expectError, serveResource, unwrap } from "../_shared/rest.ts";
import { parseSyncPage, requireItems } from "../_shared/sync.ts";

const COLUMNS =
  "id, entry_date, meal, food_id, recipe_id, name, quantity, unit, servings, kcal, fat, sat_fat, " +
  "carbs, sugar, fiber, protein, salt, entry_time, note, source, created_at, updated_at, " +
  "deleted_at, synced_at";

/** camelCase payload from the client → snake_case record for the SQL function. */
function toRecord(item: Body) {
  return {
    id: item.id,
    entry_date: item.entryDate,
    meal: item.meal,
    food_id: item.foodId ?? null,
    recipe_id: item.recipeId ?? null,
    name: item.name ?? null,
    quantity: item.quantity ?? null,
    unit: item.unit ?? null,
    servings: item.servings ?? null,
    kcal: item.kcal ?? 0,
    fat: item.fat ?? null,
    sat_fat: item.satFat ?? null,
    carbs: item.carbs ?? null,
    sugar: item.sugar ?? null,
    fiber: item.fiber ?? null,
    protein: item.protein ?? null,
    salt: item.salt ?? null,
    entry_time: item.entryTime ?? null,
    note: item.note ?? null,
    source: item.source ?? "manual",
    created_at: item.createdAt ?? null,
    updated_at: item.updatedAt,
    deleted_at: item.deletedAt ?? null,
  };
}

serveResource({
  GET: ({ client, query }) => {
    const { since, limit } = parseSyncPage(query);
    let request = client
      .from("gessalud_diary_entries")
      .select(COLUMNS)
      .order("synced_at", { ascending: true })
      .order("id", { ascending: true })
      .limit(limit);
    if (since) {
      request = request.gt("synced_at", since);
    }
    return request.then(unwrap);
  },

  PUT: ({ client, body }) =>
    client
      .rpc("gessalud_upsert_diary_entries", { items: requireItems(body).map(toRecord) })
      .then(expectError),
});

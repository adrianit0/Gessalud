// gessalud-nutrition-goals — daily kcal and macro goals (gessalud_nutrition_goals),
// one row per user (It-12; plan added in It-13, script-015.sql). Offline-first sync resource (ADR-007):
//   GET ?since=&limit= → the row if it changed after the server cursor.
//   PUT { items }      → idempotent upsert keyed by user via
//                        gessalud_upsert_nutrition_goals: the newest updated_at wins.

import { type Body, expectError, serveResource, unwrap } from "../_shared/rest.ts";
import { parseSyncPage, requireItems } from "../_shared/sync.ts";

const COLUMNS =
  "kcal, macro_mode, carbs, fat, protein, weekdays, exercise_percent, plan, updated_at, synced_at";

function toRecord(item: Body) {
  return {
    kcal: item.kcal,
    macro_mode: item.macroMode,
    carbs: item.carbs,
    fat: item.fat,
    protein: item.protein,
    weekdays:
      item.weekdays && typeof item.weekdays === "object" && !Array.isArray(item.weekdays)
        ? item.weekdays
        : {},
    exercise_percent: item.exercisePercent,
    plan:
      item.plan && typeof item.plan === "object" && !Array.isArray(item.plan) ? item.plan : null,
    updated_at: item.updatedAt,
  };
}

serveResource({
  GET: ({ client, query }) => {
    const { since, limit } = parseSyncPage(query);
    let request = client
      .from("gessalud_nutrition_goals")
      .select(COLUMNS)
      .order("synced_at", { ascending: true })
      .limit(limit);
    if (since) {
      request = request.gt("synced_at", since);
    }
    return request.then(unwrap);
  },

  PUT: ({ client, body }) =>
    client
      .rpc("gessalud_upsert_nutrition_goals", { items: requireItems(body).map(toRecord) })
      .then(expectError),
});

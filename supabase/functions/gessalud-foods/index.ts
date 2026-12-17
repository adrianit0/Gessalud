// gessalud-foods — food catalog (gessalud_foods). Offline-first sync resource
// since It-10 (ADR-007): GET ?since=&limit= · PUT { items } (newest wins). The
// device creates, edits, marks favorite and soft-deletes locally; values are
// per the food's reference (1 ud, or 100 ml / 100 gr). If a name collides with
// another food of the user, the SQL function adds a " (2)" suffix. Since It-16
// (script-016.sql, ADR-009) a food may carry the barcode of a scanned product.

import { type Body, serveResource } from "../_shared/rest.ts";
import { syncHandlers } from "../_shared/sync-resource.ts";

serveResource(
  syncHandlers({
    table: "gessalud_foods",
    columns:
      "id, name, unit, calories_reference, calories_pending, deleted_at, brand, serving_size, " +
      "fat, sat_fat, carbs, sugar, fiber, protein, salt, is_favorite, barcode, created_at, " +
      "updated_at, synced_at",
    upsertFunction: "gessalud_upsert_foods",
    toRecord: (item: Body) => ({
      id: item.id,
      name: item.name,
      unit: item.unit,
      calories_reference: item.caloriesReference ?? null,
      calories_pending: item.caloriesPending ?? false,
      brand: item.brand ?? null,
      serving_size: item.servingSize ?? null,
      fat: item.fat ?? null,
      sat_fat: item.satFat ?? null,
      carbs: item.carbs ?? null,
      sugar: item.sugar ?? null,
      fiber: item.fiber ?? null,
      protein: item.protein ?? null,
      salt: item.salt ?? null,
      is_favorite: item.isFavorite ?? false,
      barcode: item.barcode ?? null,
      created_at: item.createdAt ?? null,
      updated_at: item.updatedAt,
      deleted_at: item.deletedAt ?? null,
    }),
  }),
);

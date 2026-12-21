// gessalud-shopping — shopping list (gessalud_shopping_items). GET = list
// active (`?recent=1`: the latest lines, archived included, for «Recientes») ·
// POST = add lines from a recipe or the «Añadir» sheet (merging repeated
// products) · PUT = edit quantity/unit / toggle bought · PATCH = archive bought
// ("Compra completa") · DELETE (ADR-006). Quantity and unit are optional since
// It-20 (script-018.sql): a quick add is just a name.

import { type Body, expectError, serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS = "id, food_id, name, quantity, unit, is_bought, archived_at, created_at";
const RECENT_LIMIT = 150;

interface MergeRow {
  id: string;
  food_id: string | null;
  name: string;
  unit: string | null;
  quantity: number | null;
}

// deno-lint-ignore no-explicit-any
function activeList(client: any) {
  return client
    .from("gessalud_shopping_items")
    .select(COLUMNS)
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .then(unwrap);
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Same product: same food, or (both without food) the same name. */
function sameProduct(row: MergeRow, item: Body): boolean {
  if (item.foodId) {
    return row.food_id === item.foodId;
  }
  return row.food_id === null && sameName(row.name, String(item.name ?? ""));
}

serveResource({
  GET: ({ client, query }) => {
    if (query.get("recent")) {
      return client
        .from("gessalud_shopping_items")
        .select(COLUMNS)
        .order("created_at", { ascending: false })
        .limit(RECENT_LIMIT)
        .then(unwrap);
    }
    return activeList(client);
  },

  // Bulk add. A product already in the active, not-yet-bought list is not
  // duplicated: same unit sums the quantity; a line without quantity takes the
  // new one; a new line without quantity leaves the existing one as it is.
  POST: async ({ client, userId, body }: { client: unknown; userId: string; body: Body }) => {
    // deno-lint-ignore no-explicit-any
    const c = client as any;
    const items = (body.items ?? []) as Body[];
    const mergeable = (unwrap(
      await c
        .from("gessalud_shopping_items")
        .select("id, food_id, name, unit, quantity")
        .is("archived_at", null)
        .eq("is_bought", false),
      // deno-lint-ignore no-explicit-any
    ) as any[]).map(
      (row): MergeRow => ({ ...row, quantity: row.quantity === null ? null : Number(row.quantity) }),
    );

    for (const item of items) {
      const name = String(item.name ?? "").trim();
      if (!name) {
        continue;
      }
      const hasQuantity = item.quantity !== null && item.quantity !== undefined && item.unit;
      const quantity = hasQuantity ? Number(item.quantity) : null;
      const unit = hasQuantity ? item.unit : null;
      const matches = mergeable.filter((row) => sameProduct(row, item));

      if (matches.length > 0 && quantity === null) {
        continue; // already in the list
      }
      const sameUnit = matches.find((row) => row.unit === unit && row.quantity !== null);
      const withoutQuantity = matches.find((row) => row.quantity === null);
      const target = sameUnit ?? withoutQuantity;
      if (target && quantity !== null) {
        const total = sameUnit ? (target.quantity ?? 0) + quantity : quantity;
        expectError(
          await c
            .from("gessalud_shopping_items")
            .update({ quantity: total, unit })
            .eq("id", target.id),
        );
        target.quantity = total;
        target.unit = unit;
        continue;
      }

      const inserted = unwrap(
        await c
          .from("gessalud_shopping_items")
          .insert({ user_id: userId, food_id: item.foodId ?? null, name, quantity, unit })
          .select("id")
          .single(),
      ) as { id: string };
      mergeable.push({ id: inserted.id, food_id: item.foodId ?? null, name, unit, quantity });
    }
    return activeList(c);
  },

  // Quantity and unit go together (null + null = "sin cantidad").
  PUT: ({ client, body }) => {
    const patch: Record<string, unknown> = {};
    if ("quantity" in body) {
      patch.quantity = body.quantity ?? null;
      patch.unit = body.quantity === null || body.quantity === undefined ? null : body.unit;
    }
    if (body.isBought !== undefined) {
      patch.is_bought = body.isBought;
    }
    return client
      .from("gessalud_shopping_items")
      .update(patch)
      .eq("id", body.id)
      .select(COLUMNS)
      .single()
      .then(unwrap);
  },

  // "Compra completa": archive every bought item, keep the rest in the list.
  PATCH: async ({ client }: { client: unknown }) => {
    // deno-lint-ignore no-explicit-any
    const c = client as any;
    expectError(
      await c
        .from("gessalud_shopping_items")
        .update({ archived_at: new Date().toISOString() })
        .eq("is_bought", true)
        .is("archived_at", null),
    );
    return activeList(c);
  },

  DELETE: ({ client, body }) =>
    client.from("gessalud_shopping_items").delete().eq("id", body.id).then(expectError),
});

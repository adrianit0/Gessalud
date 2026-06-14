// gessalud-shopping — shopping list (gessalud_shopping_items). GET = list
// active · POST = send a recipe's ingredients (merging same food+unit) ·
// PUT = edit quantity / toggle bought · PATCH = archive bought ("Compra
// completa") · DELETE (ADR-006).

import { type Body, expectError, serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS = "id, food_id, name, quantity, unit, is_bought, archived_at, created_at";

// deno-lint-ignore no-explicit-any
function activeList(client: any) {
  return client
    .from("gessalud_shopping_items")
    .select(COLUMNS)
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .then(unwrap);
}

serveResource({
  GET: ({ client }) => activeList(client),

  // Bulk add from a recipe. Same food + same unit in the active, not-yet-bought
  // list merges (sums the quantity) instead of duplicating a line.
  POST: async ({ client, userId, body }: { client: unknown; userId: string; body: Body }) => {
    // deno-lint-ignore no-explicit-any
    const c = client as any;
    const items = (body.items ?? []) as Body[];
    const mergeable = (unwrap(
      await c
        .from("gessalud_shopping_items")
        .select("id, food_id, unit, quantity")
        .is("archived_at", null)
        .eq("is_bought", false),
      // deno-lint-ignore no-explicit-any
    ) as any[]).map((row) => ({ ...row, quantity: Number(row.quantity) }));

    for (const item of items) {
      const match = item.foodId
        ? mergeable.find((row) => row.food_id === item.foodId && row.unit === item.unit)
        : undefined;
      if (match) {
        const quantity = match.quantity + Number(item.quantity);
        expectError(
          await c.from("gessalud_shopping_items").update({ quantity }).eq("id", match.id),
        );
        match.quantity = quantity;
      } else {
        const inserted = unwrap(
          await c
            .from("gessalud_shopping_items")
            .insert({
              user_id: userId,
              food_id: item.foodId ?? null,
              name: item.name,
              quantity: item.quantity,
              unit: item.unit,
            })
            .select("id, food_id, unit, quantity")
            .single(),
        ) as { id: string };
        mergeable.push({
          id: inserted.id,
          food_id: item.foodId ?? null,
          unit: item.unit,
          quantity: Number(item.quantity),
        });
      }
    }
    return activeList(c);
  },

  PUT: ({ client, body }) => {
    const patch: Record<string, unknown> = {};
    if (body.quantity !== undefined) {
      patch.quantity = body.quantity;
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

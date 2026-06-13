// gessalud-milestones — milestones (gessalud_milestones). GET = list ·
// POST = create · PUT = update · PATCH = toggle featured · DELETE (ADR-006).

import { expectError, serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS = "id, occurred_at, title, description, is_featured";

serveResource({
  GET: ({ client }) =>
    client
      .from("gessalud_milestones")
      .select(COLUMNS)
      .order("occurred_at", { ascending: false })
      .order("created_at", { ascending: false })
      .then(unwrap),

  POST: ({ client, userId, body }) =>
    client
      .from("gessalud_milestones")
      .insert({
        user_id: userId,
        occurred_at: body.input.occurredAt,
        title: body.input.title,
        description: body.input.description,
      })
      .select(COLUMNS)
      .single()
      .then(unwrap),

  PUT: ({ client, body }) =>
    client
      .from("gessalud_milestones")
      .update({
        occurred_at: body.input.occurredAt,
        title: body.input.title,
        description: body.input.description,
      })
      .eq("id", body.id)
      .select(COLUMNS)
      .single()
      .then(unwrap),

  // Single featured milestone: featuring first clears any previous one.
  PATCH: async ({ client, body }) => {
    if (body.isFeatured) {
      expectError(
        await client.from("gessalud_milestones").update({ is_featured: false }).eq("is_featured", true),
      );
    }
    expectError(
      await client.from("gessalud_milestones").update({ is_featured: body.isFeatured }).eq("id", body.id),
    );
    return null;
  },

  DELETE: ({ client, body }) =>
    client.from("gessalud_milestones").delete().eq("id", body.id).then(expectError),
});

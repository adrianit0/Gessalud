// gessalud-sleep-logs — sleep logs + their quality tags (N:M replaced
// server-side). GET = list · POST = create · PUT = update · DELETE (ADR-006).
// Sleep tags are a separate resource: see gessalud-sleep-tags.

import { type Body, expectError, serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS =
  "id, sleep_date, bedtime, wake_time, is_complete, note, gessalud_sleep_log_tags(sleep_tag_id)";

// deno-lint-ignore no-explicit-any
async function replaceTags(client: any, sleepLogId: string, tagIds: string[]) {
  expectError(await client.from("gessalud_sleep_log_tags").delete().eq("sleep_log_id", sleepLogId));
  if (tagIds.length > 0) {
    expectError(
      await client
        .from("gessalud_sleep_log_tags")
        .insert(tagIds.map((sleep_tag_id) => ({ sleep_log_id: sleepLogId, sleep_tag_id }))),
    );
  }
}

// deno-lint-ignore no-explicit-any
function withTags(row: any, isComplete: boolean, tagIds: string[]) {
  return {
    ...row,
    is_complete: isComplete,
    gessalud_sleep_log_tags: tagIds.map((id) => ({ sleep_tag_id: id })),
  };
}

serveResource({
  GET: ({ client }) =>
    client
      .from("gessalud_sleep_logs")
      .select(COLUMNS)
      .order("sleep_date", { ascending: false })
      .order("created_at", { ascending: false })
      .then(unwrap),

  POST: async ({ client, userId, body }: { client: unknown; userId: string; body: Body }) => {
    // deno-lint-ignore no-explicit-any
    const c = client as any;
    const row = unwrap(
      await c
        .from("gessalud_sleep_logs")
        .insert({
          user_id: userId,
          sleep_date: body.input.sleepDate,
          bedtime: body.input.bedtime,
          wake_time: body.input.wakeTime,
          is_complete: body.isComplete,
          note: body.input.note,
        })
        .select(COLUMNS)
        .single(),
    ) as { id: string };
    await replaceTags(c, row.id, body.tagIds ?? []);
    return withTags(row, body.isComplete, body.tagIds ?? []);
  },

  PUT: async ({ client, body }: { client: unknown; userId: string; body: Body }) => {
    // deno-lint-ignore no-explicit-any
    const c = client as any;
    const row = unwrap(
      await c
        .from("gessalud_sleep_logs")
        .update({
          sleep_date: body.input.sleepDate,
          bedtime: body.input.bedtime,
          wake_time: body.input.wakeTime,
          is_complete: body.isComplete,
          note: body.input.note,
        })
        .eq("id", body.id)
        .select(COLUMNS)
        .single(),
    ) as { id: string };
    await replaceTags(c, body.id, body.tagIds ?? []);
    return withTags(row, body.isComplete, body.tagIds ?? []);
  },

  DELETE: ({ client, body }) =>
    client.from("gessalud_sleep_logs").delete().eq("id", body.id).then(expectError),
});

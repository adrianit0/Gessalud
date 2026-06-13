// gessalud-sleep-tags — sleep quality tag catalog (gessalud_sleep_tags,
// global + own). GET = list · POST = create own (ADR-006).

import { serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS = "id, user_id, name";

serveResource({
  GET: ({ client }) =>
    client.from("gessalud_sleep_tags").select(COLUMNS).order("name", { ascending: true }).then(unwrap),

  POST: ({ client, userId, body }) =>
    client
      .from("gessalud_sleep_tags")
      .insert({ user_id: userId, name: body.name })
      .select(COLUMNS)
      .single()
      .then(unwrap),
});

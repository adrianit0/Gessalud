// gessalud-activity-types — activity type catalog (gessalud_activity_types,
// global + own). GET = list · POST = create own (ADR-006).

import { serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS = "id, user_id, name";

serveResource({
  GET: ({ client }) =>
    client
      .from("gessalud_activity_types")
      .select(COLUMNS)
      .order("name", { ascending: true })
      .then(unwrap),

  POST: ({ client, userId, body }) =>
    client
      .from("gessalud_activity_types")
      .insert({ user_id: userId, name: body.name })
      .select(COLUMNS)
      .single()
      .then(unwrap),
});

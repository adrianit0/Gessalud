// gessalud-hydration-logs — daily glass counter (gessalud_hydration_logs).
// GET = list (one row per day, newest first) · PUT = upsert the count for a day
// (ADR-006). The "day" is the client's local date, so the counter resets on its
// own when the day changes (no row for today = 0 glasses).

import { expectError, serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS = "day, glasses";

serveResource({
  GET: ({ client }) =>
    client
      .from("gessalud_hydration_logs")
      .select(COLUMNS)
      .order("day", { ascending: false })
      .then(unwrap),

  PUT: ({ client, userId, body }) =>
    client
      .from("gessalud_hydration_logs")
      .upsert(
        { user_id: userId, day: body.day, glasses: body.glasses },
        { onConflict: "user_id,day" },
      )
      .then(expectError),
});

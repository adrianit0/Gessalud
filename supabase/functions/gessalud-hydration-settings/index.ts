// gessalud-hydration-settings — 1:1 hydration config (gessalud_hydration_settings).
// GET = read (or null) · PUT = upsert (ADR-006).

import { expectError, serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS = "daily_goal_ml, glass_size_ml";

serveResource({
  GET: ({ client }) =>
    client.from("gessalud_hydration_settings").select(COLUMNS).maybeSingle().then(unwrap),

  PUT: ({ client, userId, body }) =>
    client
      .from("gessalud_hydration_settings")
      .upsert(
        {
          user_id: userId,
          daily_goal_ml: body.input.dailyGoalMl,
          glass_size_ml: body.input.glassSizeMl,
        },
        { onConflict: "user_id" },
      )
      .then(expectError),
});

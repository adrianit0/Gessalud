// gessalud-profile — 1:1 profile settings (gessalud_profile_settings).
// GET = read (or null) · PUT = upsert (ADR-006).

import { expectError, serveResource, unwrap } from "../_shared/rest.ts";

const COLUMNS = "height_cm, initial_weight_kg, goals, unit_system";

serveResource({
  GET: ({ client }) =>
    client.from("gessalud_profile_settings").select(COLUMNS).maybeSingle().then(unwrap),

  PUT: ({ client, userId, body }) =>
    client
      .from("gessalud_profile_settings")
      .upsert(
        {
          user_id: userId,
          height_cm: body.input.heightCm,
          initial_weight_kg: body.input.initialWeightKg,
          goals: body.input.goals,
          unit_system: body.input.unitSystem,
        },
        { onConflict: "user_id" },
      )
      .then(expectError),
});

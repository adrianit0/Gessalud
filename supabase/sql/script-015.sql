-- ============================================================================
-- script-015.sql — Objetivos calculados con límites de seguridad (It-13)
-- Fecha: 2026-12-16 · Dependencias: script-014.sql (gessalud_nutrition_goals).
--
-- No modifica scripts anteriores. Idempotente (re-ejecutable).
--
-- El objetivo de kcal deja de escribirse a mano: sale de un plan calculado en
-- el dispositivo (Mifflin-St Jeor × actividad, déficit = kg × 7700 / días) con
-- tres límites (velocidad ≤ 1 %/semana, mínimo 1500/1200 kcal, déficit ≤
-- min(750, 20 % del gasto)). Ver ADR-008.
--   * plan: jsonb con las respuestas del cuestionario y el resultado
--     {age, sex, heightCm, startWeightKg, targetWeightKg, weeks, activity,
--      createdOn, bmr, tdee, dailyDeficit, targetKcal, weeklyLossKg,
--      weeklyLossPercent, zone}; null = sin plan (objetivo por defecto).
--     El cliente vuelve a comprobar las reglas al leerlo y descarta un plan
--     que no las cumpla.
--   * weekdays (objetivos por día de It-12) se deja de usar: la app sube '{}'.
--     La columna se conserva para no romper versiones anteriores de la APK.
-- ============================================================================

alter table public.gessalud_nutrition_goals
  add column if not exists plan jsonb;

alter table public.gessalud_nutrition_goals
  drop constraint if exists gessalud_nutrition_goals_plan_object;
alter table public.gessalud_nutrition_goals
  add constraint gessalud_nutrition_goals_plan_object
  check (plan is null or jsonb_typeof(plan) = 'object');

-- Alta/edición idempotente, "gana el más reciente", ahora con el plan.
-- security invoker: la RLS aplica; user_id sale siempre de auth.uid().
create or replace function public.gessalud_upsert_nutrition_goals(items jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  insert into public.gessalud_nutrition_goals as g (
    user_id, kcal, macro_mode, carbs, fat, protein, weekdays, exercise_percent, plan, updated_at
  )
  select
    auth.uid(), e.kcal, e.macro_mode, e.carbs, e.fat, e.protein,
    coalesce(e.weekdays, '{}'::jsonb), coalesce(e.exercise_percent, 100),
    case when jsonb_typeof(e.plan) = 'object' then e.plan else null end,
    e.updated_at
  from jsonb_to_recordset(items) as e (
    kcal integer, macro_mode text, carbs numeric, fat numeric, protein numeric,
    weekdays jsonb, exercise_percent smallint, plan jsonb, updated_at timestamptz
  )
  on conflict (user_id) do update set
    kcal             = excluded.kcal,
    macro_mode       = excluded.macro_mode,
    carbs            = excluded.carbs,
    fat              = excluded.fat,
    protein          = excluded.protein,
    weekdays         = excluded.weekdays,
    exercise_percent = excluded.exercise_percent,
    plan             = excluded.plan,
    updated_at       = excluded.updated_at
  where g.updated_at < excluded.updated_at;
end;
$$;

revoke all on function public.gessalud_upsert_nutrition_goals(jsonb) from public, anon;
grant execute on function public.gessalud_upsert_nutrition_goals(jsonb) to authenticated;

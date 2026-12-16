-- ============================================================================
-- script-014.sql — Objetivos nutricionales (It-12)
-- Fecha: 2026-12-16 · Dependencias: script-009.sql (función
-- gessalud_touch_synced_at).
--
-- No modifica scripts anteriores. Idempotente (re-ejecutable).
--
-- Una fila por usuario con sus objetivos diarios (offline-first, ADR-007):
--   * kcal + macros: en gramos (macro_mode = 'grams') o en % de las kcal
--     (macro_mode = 'percent'; carbs + fat + protein = 100).
--   * weekdays: objetivos distintos por día de la semana, jsonb con claves ISO
--     "1" (lunes) … "7" (domingo) y valor {kcal, macroMode, carbs, fat,
--     protein}. Un día sin clave usa el objetivo general.
--   * exercise_percent: % de las kcal de ejercicio que se suman al objetivo
--     del día (0–100; 100 por defecto, el comportamiento de It-9).
--   * updated_at lo pone el dispositivo (gana el más reciente); synced_at, el
--     trigger del servidor (cursor de descarga). Sin borrado: siempre hay una.
-- ============================================================================

create table if not exists public.gessalud_nutrition_goals (
  user_id          uuid primary key references auth.users (id) on delete cascade,
  kcal             integer not null default 2000 check (kcal between 0 and 20000),
  macro_mode       text not null default 'percent' check (macro_mode in ('grams', 'percent')),
  carbs            numeric(8, 2) not null default 50 check (carbs >= 0),
  fat              numeric(8, 2) not null default 30 check (fat >= 0),
  protein          numeric(8, 2) not null default 20 check (protein >= 0),
  weekdays         jsonb not null default '{}'::jsonb check (jsonb_typeof(weekdays) = 'object'),
  exercise_percent smallint not null default 100 check (exercise_percent between 0 and 100),
  updated_at       timestamptz not null default now(),
  synced_at        timestamptz not null default now()
);

drop trigger if exists gessalud_nutrition_goals_touch_synced_at on public.gessalud_nutrition_goals;
create trigger gessalud_nutrition_goals_touch_synced_at
  before insert or update on public.gessalud_nutrition_goals
  for each row execute function public.gessalud_touch_synced_at();

-- Row Level Security — "solo propietario". Sin DELETE (la cascada borra al
-- eliminar la cuenta).
alter table public.gessalud_nutrition_goals enable row level security;

drop policy if exists "gessalud_nutrition_goals_select_own" on public.gessalud_nutrition_goals;
create policy "gessalud_nutrition_goals_select_own" on public.gessalud_nutrition_goals
  for select using (auth.uid() = user_id);

drop policy if exists "gessalud_nutrition_goals_insert_own" on public.gessalud_nutrition_goals;
create policy "gessalud_nutrition_goals_insert_own" on public.gessalud_nutrition_goals
  for insert with check (auth.uid() = user_id);

drop policy if exists "gessalud_nutrition_goals_update_own" on public.gessalud_nutrition_goals;
create policy "gessalud_nutrition_goals_update_own" on public.gessalud_nutrition_goals
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists idx_gessalud_nutrition_goals_synced
  on public.gessalud_nutrition_goals (user_id, synced_at);

-- Alta/edición idempotente, "gana el más reciente". security invoker: la RLS
-- aplica; user_id sale siempre de auth.uid().
create or replace function public.gessalud_upsert_nutrition_goals(items jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  insert into public.gessalud_nutrition_goals as g (
    user_id, kcal, macro_mode, carbs, fat, protein, weekdays, exercise_percent, updated_at
  )
  select
    auth.uid(), e.kcal, e.macro_mode, e.carbs, e.fat, e.protein,
    coalesce(e.weekdays, '{}'::jsonb), coalesce(e.exercise_percent, 100), e.updated_at
  from jsonb_to_recordset(items) as e (
    kcal integer, macro_mode text, carbs numeric, fat numeric, protein numeric,
    weekdays jsonb, exercise_percent smallint, updated_at timestamptz
  )
  on conflict (user_id) do update set
    kcal             = excluded.kcal,
    macro_mode       = excluded.macro_mode,
    carbs            = excluded.carbs,
    fat              = excluded.fat,
    protein          = excluded.protein,
    weekdays         = excluded.weekdays,
    exercise_percent = excluded.exercise_percent,
    updated_at       = excluded.updated_at
  where g.updated_at < excluded.updated_at;
end;
$$;

revoke all on function public.gessalud_upsert_nutrition_goals(jsonb) from public, anon;
grant execute on function public.gessalud_upsert_nutrition_goals(jsonb) to authenticated;

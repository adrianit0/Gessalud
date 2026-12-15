-- ============================================================================
-- script-009.sql — Diario nutricional, fase 1 (It-8)
-- Fecha: 2026-12-16 · Dependencias: script-002.sql (gessalud_food_logs),
-- script-004.sql (gessalud_foods, gessalud_recipes) y **script-008.sql
-- aplicado** (la migración del punto 5 lee sus columnas).
--
-- No modifica scripts anteriores. Idempotente (re-ejecutable).
--
-- Offline-first (ADR-007):
--   * Los IDs los genera el dispositivo (UUID).
--   * updated_at lo pone el DISPOSITIVO y decide los conflictos (gana el más
--     reciente). synced_at lo pone un TRIGGER del servidor y es el cursor de
--     descarga ("dame lo cambiado desde X").
--   * Borrado lógico con deleted_at.
--
-- 1) gessalud_foods: marca, ración, macros por referencia y favorito.
-- 2) gessalud_diary_entries: entradas del diario con copia de valores.
-- 3) gessalud_day_notes: nota libre por día.
-- 4) Funciones de alta/edición por lotes con "gana el más reciente".
-- 5) Migración de gessalud_food_logs (It-7) al diario.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Trigger común: marca de sincronización del servidor. clock_timestamp() (y no
-- now()) para que cada fila de un mismo lote tenga una marca distinta.
-- ----------------------------------------------------------------------------
create or replace function public.gessalud_touch_synced_at()
returns trigger
language plpgsql
as $$
begin
  new.synced_at := clock_timestamp();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1) Alimentos: valores por la MISMA referencia que calories_reference
--    (por 1 ud, o por 100 ml / 100 gr según `unit`). serving_size es el
--    tamaño de la ración en la unidad del alimento (p. ej. 30 gr).
-- ----------------------------------------------------------------------------
alter table public.gessalud_foods
  add column if not exists brand        text,
  add column if not exists serving_size numeric(10, 2) check (serving_size is null or serving_size > 0),
  add column if not exists fat          numeric(8, 2) check (fat is null or fat >= 0),
  add column if not exists sat_fat      numeric(8, 2) check (sat_fat is null or sat_fat >= 0),
  add column if not exists carbs        numeric(8, 2) check (carbs is null or carbs >= 0),
  add column if not exists sugar        numeric(8, 2) check (sugar is null or sugar >= 0),
  add column if not exists fiber        numeric(8, 2) check (fiber is null or fiber >= 0),
  add column if not exists protein      numeric(8, 2) check (protein is null or protein >= 0),
  add column if not exists salt         numeric(8, 2) check (salt is null or salt >= 0),
  add column if not exists is_favorite  boolean not null default false;

-- ----------------------------------------------------------------------------
-- 2) Entradas del diario. Los valores nutricionales son una COPIA del momento
--    del registro: editar el alimento/receta después no cambia días pasados.
--    meal: breakfast = Desayuno · lunch = Almuerzo · afternoon_snack = Merienda
--          dinner = Cena · snack = Aperitivo.
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_diary_entries (
  id          uuid primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  entry_date  date not null,
  meal        text not null check (meal in ('breakfast', 'lunch', 'afternoon_snack', 'dinner', 'snack')),
  food_id     uuid references public.gessalud_foods (id),
  recipe_id   uuid references public.gessalud_recipes (id) on delete set null,
  name        text,
  quantity    numeric(10, 2) check (quantity is null or quantity > 0),
  unit        text check (unit is null or unit in ('ud', 'ml', 'gr', 'serving')),
  servings    numeric(6, 2) check (servings is null or servings > 0),
  kcal        numeric(8, 2) not null default 0 check (kcal >= 0),
  fat         numeric(8, 2) check (fat is null or fat >= 0),
  sat_fat     numeric(8, 2) check (sat_fat is null or sat_fat >= 0),
  carbs       numeric(8, 2) check (carbs is null or carbs >= 0),
  sugar       numeric(8, 2) check (sugar is null or sugar >= 0),
  fiber       numeric(8, 2) check (fiber is null or fiber >= 0),
  protein     numeric(8, 2) check (protein is null or protein >= 0),
  salt        numeric(8, 2) check (salt is null or salt >= 0),
  entry_time  time,
  note        text,
  source      text not null default 'manual' check (source in ('manual', 'quick', 'import_mfp')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  synced_at   timestamptz not null default now(),
  constraint gessalud_diary_entries_single_source check (food_id is null or recipe_id is null)
);

drop trigger if exists gessalud_diary_entries_touch_synced_at on public.gessalud_diary_entries;
create trigger gessalud_diary_entries_touch_synced_at
  before insert or update on public.gessalud_diary_entries
  for each row execute function public.gessalud_touch_synced_at();

-- ----------------------------------------------------------------------------
-- 3) Nota del día. Clave natural (usuario, fecha): dos dispositivos que crean
--    la nota del mismo día escriben la misma fila. Nota vacía = sin nota.
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_day_notes (
  user_id    uuid not null references auth.users (id) on delete cascade,
  note_date  date not null,
  note       text not null default '',
  updated_at timestamptz not null default now(),
  synced_at  timestamptz not null default now(),
  primary key (user_id, note_date)
);

drop trigger if exists gessalud_day_notes_touch_synced_at on public.gessalud_day_notes;
create trigger gessalud_day_notes_touch_synced_at
  before insert or update on public.gessalud_day_notes
  for each row execute function public.gessalud_touch_synced_at();

-- ============================================================================
-- Row Level Security — "solo propietario". Sin política de DELETE: el diario
-- usa borrado lógico (UPDATE de deleted_at); la cascada borra al eliminar la
-- cuenta.
-- ============================================================================
alter table public.gessalud_diary_entries enable row level security;

drop policy if exists "gessalud_diary_entries_select_own" on public.gessalud_diary_entries;
create policy "gessalud_diary_entries_select_own" on public.gessalud_diary_entries
  for select using (auth.uid() = user_id);

drop policy if exists "gessalud_diary_entries_insert_own" on public.gessalud_diary_entries;
create policy "gessalud_diary_entries_insert_own" on public.gessalud_diary_entries
  for insert with check (auth.uid() = user_id);

drop policy if exists "gessalud_diary_entries_update_own" on public.gessalud_diary_entries;
create policy "gessalud_diary_entries_update_own" on public.gessalud_diary_entries
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.gessalud_day_notes enable row level security;

drop policy if exists "gessalud_day_notes_select_own" on public.gessalud_day_notes;
create policy "gessalud_day_notes_select_own" on public.gessalud_day_notes
  for select using (auth.uid() = user_id);

drop policy if exists "gessalud_day_notes_insert_own" on public.gessalud_day_notes;
create policy "gessalud_day_notes_insert_own" on public.gessalud_day_notes
  for insert with check (auth.uid() = user_id);

drop policy if exists "gessalud_day_notes_update_own" on public.gessalud_day_notes;
create policy "gessalud_day_notes_update_own" on public.gessalud_day_notes
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- Índices
-- ============================================================================
create index if not exists idx_gessalud_diary_entries_user_date
  on public.gessalud_diary_entries (user_id, entry_date);
create index if not exists idx_gessalud_diary_entries_user_synced
  on public.gessalud_diary_entries (user_id, synced_at);
create index if not exists idx_gessalud_day_notes_user_synced
  on public.gessalud_day_notes (user_id, synced_at);

-- ============================================================================
-- 4) Alta/edición por lotes, idempotente, "gana el más reciente" (ADR-007).
--    security invoker: la RLS aplica; user_id sale siempre de auth.uid().
--    Una fila existente solo se sobrescribe si la entrante es más reciente.
-- ============================================================================
create or replace function public.gessalud_upsert_diary_entries(items jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  insert into public.gessalud_diary_entries as d (
    id, user_id, entry_date, meal, food_id, recipe_id, name, quantity, unit, servings,
    kcal, fat, sat_fat, carbs, sugar, fiber, protein, salt, entry_time, note, source,
    created_at, updated_at, deleted_at
  )
  select
    e.id, auth.uid(), e.entry_date, e.meal, e.food_id, e.recipe_id, e.name, e.quantity, e.unit,
    e.servings, coalesce(e.kcal, 0), e.fat, e.sat_fat, e.carbs, e.sugar, e.fiber, e.protein,
    e.salt, e.entry_time, e.note, coalesce(e.source, 'manual'), coalesce(e.created_at, now()),
    e.updated_at, e.deleted_at
  from jsonb_to_recordset(items) as e (
    id uuid, entry_date date, meal text, food_id uuid, recipe_id uuid, name text,
    quantity numeric, unit text, servings numeric, kcal numeric, fat numeric, sat_fat numeric,
    carbs numeric, sugar numeric, fiber numeric, protein numeric, salt numeric,
    entry_time time, note text, source text, created_at timestamptz, updated_at timestamptz,
    deleted_at timestamptz
  )
  on conflict (id) do update set
    entry_date = excluded.entry_date,
    meal       = excluded.meal,
    food_id    = excluded.food_id,
    recipe_id  = excluded.recipe_id,
    name       = excluded.name,
    quantity   = excluded.quantity,
    unit       = excluded.unit,
    servings   = excluded.servings,
    kcal       = excluded.kcal,
    fat        = excluded.fat,
    sat_fat    = excluded.sat_fat,
    carbs      = excluded.carbs,
    sugar      = excluded.sugar,
    fiber      = excluded.fiber,
    protein    = excluded.protein,
    salt       = excluded.salt,
    entry_time = excluded.entry_time,
    note       = excluded.note,
    source     = excluded.source,
    updated_at = excluded.updated_at,
    deleted_at = excluded.deleted_at
  where d.updated_at < excluded.updated_at;
end;
$$;

create or replace function public.gessalud_upsert_day_notes(items jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  insert into public.gessalud_day_notes as n (user_id, note_date, note, updated_at)
  select auth.uid(), e.note_date, coalesce(e.note, ''), e.updated_at
  from jsonb_to_recordset(items) as e (note_date date, note text, updated_at timestamptz)
  on conflict (user_id, note_date) do update set
    note       = excluded.note,
    updated_at = excluded.updated_at
  where n.updated_at < excluded.updated_at;
end;
$$;

revoke all on function public.gessalud_upsert_diary_entries(jsonb) from public, anon;
revoke all on function public.gessalud_upsert_day_notes(jsonb) from public, anon;
grant execute on function public.gessalud_upsert_diary_entries(jsonb) to authenticated;
grant execute on function public.gessalud_upsert_day_notes(jsonb) to authenticated;

-- ============================================================================
-- 5) Migración de gessalud_food_logs (It-7) al diario. Mismo id → re-ejecutar
--    no duplica (on conflict do nothing). Las comidas se guardaron a mediodía
--    local, así que su fecha en UTC es la misma fecha local.
--    Comida → Almuerzo · Tentempié y Otro → Aperitivo. gessalud_food_logs se
--    conserva intacta (deja de usarse).
-- ============================================================================
insert into public.gessalud_diary_entries (
  id, user_id, entry_date, meal, food_id, recipe_id, name, quantity, unit, servings,
  kcal, note, source, created_at, updated_at
)
select
  fl.id,
  fl.user_id,
  (fl.eaten_at at time zone 'UTC')::date,
  case fl.meal_type
    when 'breakfast' then 'breakfast'
    when 'lunch' then 'lunch'
    when 'dinner' then 'dinner'
    else 'snack'
  end,
  fl.food_id,
  fl.recipe_id,
  coalesce(nullif(trim(fl.description), ''), r.name, f.name),
  fl.quantity,
  fl.unit,
  fl.servings,
  coalesce(fl.calories, 0),
  fl.note,
  'manual',
  fl.created_at,
  fl.created_at
from public.gessalud_food_logs fl
left join public.gessalud_recipes r on r.id = fl.recipe_id
left join public.gessalud_foods f on f.id = fl.food_id
on conflict (id) do nothing;

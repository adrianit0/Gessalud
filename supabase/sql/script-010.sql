-- ============================================================================
-- script-010.sql — Diario nutricional, fase 2 (It-9): comidas guardadas
-- Fecha: 2026-12-16 · Dependencias: script-009.sql (gessalud_touch_synced_at).
--
-- No modifica scripts anteriores. Idempotente (re-ejecutable).
--
-- Comida guardada = conjunto de alimentos con sus cantidades que se añade al
-- diario con un toque. Los ítems van en `items jsonb` para sincronizarse como
-- un registro completo (offline-first, ADR-007). Cada ítem:
--   { foodId?, recipeId?, name, quantity?, unit?, servings?,
--     kcal, fat?, satFat?, carbs?, sugar?, fiber?, protein?, salt? }
-- ============================================================================

create table if not exists public.gessalud_saved_meals (
  id          uuid primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  items       jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  synced_at   timestamptz not null default now()
);

drop trigger if exists gessalud_saved_meals_touch_synced_at on public.gessalud_saved_meals;
create trigger gessalud_saved_meals_touch_synced_at
  before insert or update on public.gessalud_saved_meals
  for each row execute function public.gessalud_touch_synced_at();

-- RLS "solo propietario"; borrado lógico (sin política de DELETE).
alter table public.gessalud_saved_meals enable row level security;

drop policy if exists "gessalud_saved_meals_select_own" on public.gessalud_saved_meals;
create policy "gessalud_saved_meals_select_own" on public.gessalud_saved_meals
  for select using (auth.uid() = user_id);

drop policy if exists "gessalud_saved_meals_insert_own" on public.gessalud_saved_meals;
create policy "gessalud_saved_meals_insert_own" on public.gessalud_saved_meals
  for insert with check (auth.uid() = user_id);

drop policy if exists "gessalud_saved_meals_update_own" on public.gessalud_saved_meals;
create policy "gessalud_saved_meals_update_own" on public.gessalud_saved_meals
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists idx_gessalud_saved_meals_user_synced
  on public.gessalud_saved_meals (user_id, synced_at);

-- Alta/edición por lotes, idempotente, "gana el más reciente" (ADR-007).
create or replace function public.gessalud_upsert_saved_meals(items jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  insert into public.gessalud_saved_meals as m (
    id, user_id, name, items, created_at, updated_at, deleted_at
  )
  select
    e.id, auth.uid(), e.name, coalesce(e.items, '[]'::jsonb), coalesce(e.created_at, now()),
    e.updated_at, e.deleted_at
  from jsonb_to_recordset(items) as e (
    id uuid, name text, items jsonb, created_at timestamptz, updated_at timestamptz,
    deleted_at timestamptz
  )
  on conflict (id) do update set
    name       = excluded.name,
    items      = excluded.items,
    updated_at = excluded.updated_at,
    deleted_at = excluded.deleted_at
  where m.updated_at < excluded.updated_at;
end;
$$;

revoke all on function public.gessalud_upsert_saved_meals(jsonb) from public, anon;
grant execute on function public.gessalud_upsert_saved_meals(jsonb) to authenticated;

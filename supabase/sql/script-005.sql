-- ============================================================================
-- script-005.sql — Pasos de receta con foto (It-5, rediseño del recetario)
-- Fecha: 2026-06-14 · Dependencias: script-004.sql (gessalud_recipes y el
-- bucket privado `gessalud`).
--
-- No modifica scripts anteriores. Idempotente (re-ejecutable).
--
-- El recetario pasa de un único campo de texto `instructions` a una lista
-- ordenada de pasos, cada uno con su instrucción y una foto opcional. La
-- columna `gessalud_recipes.instructions` queda en desuso (se conserva para no
-- romper datos previos; el cliente ya no la escribe). La foto de portada
-- (`image_path`) también queda sin uso: el listado muestra la foto del último
-- paso (la más cercana al resultado final).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Pasos de receta. Mismo patrón que gessalud_recipe_ingredients: cuelgan de la
-- receta (on delete cascade) y se ordenan por `position`. Un paso puede tener
-- solo texto, solo foto o ambos; los pasos vacíos no se guardan (filtro en
-- cliente). `image_path` apunta al bucket privado `gessalud` ("<uid>/...").
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_recipe_steps (
  id          uuid primary key default gen_random_uuid(),
  recipe_id   uuid not null references public.gessalud_recipes (id) on delete cascade,
  instruction text,
  image_path  text,
  position    int not null default 0 -- orden del paso en la receta
);

-- ============================================================================
-- Row Level Security — acceso derivado de la propiedad de la receta (mismo
-- patrón que gessalud_recipe_ingredients).
-- ============================================================================
alter table public.gessalud_recipe_steps enable row level security;

drop policy if exists "gessalud_recipe_steps_select_own" on public.gessalud_recipe_steps;
create policy "gessalud_recipe_steps_select_own" on public.gessalud_recipe_steps
  for select using (
    exists (
      select 1 from public.gessalud_recipes r
      where r.id = recipe_id and r.user_id = auth.uid()
    )
  );

drop policy if exists "gessalud_recipe_steps_insert_own" on public.gessalud_recipe_steps;
create policy "gessalud_recipe_steps_insert_own" on public.gessalud_recipe_steps
  for insert with check (
    exists (
      select 1 from public.gessalud_recipes r
      where r.id = recipe_id and r.user_id = auth.uid()
    )
  );

drop policy if exists "gessalud_recipe_steps_update_own" on public.gessalud_recipe_steps;
create policy "gessalud_recipe_steps_update_own" on public.gessalud_recipe_steps
  for update using (
    exists (
      select 1 from public.gessalud_recipes r
      where r.id = recipe_id and r.user_id = auth.uid()
    )
  );

drop policy if exists "gessalud_recipe_steps_delete_own" on public.gessalud_recipe_steps;
create policy "gessalud_recipe_steps_delete_own" on public.gessalud_recipe_steps
  for delete using (
    exists (
      select 1 from public.gessalud_recipes r
      where r.id = recipe_id and r.user_id = auth.uid()
    )
  );

-- ============================================================================
-- Índice: pasos de una receta en orden.
-- ============================================================================
create index if not exists idx_gessalud_recipe_steps_recipe
  on public.gessalud_recipe_steps (recipe_id, position);

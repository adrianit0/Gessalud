-- ============================================================================
-- script-007.sql — Valoraciones de receta (It-5, modo cocina del recetario)
-- Fecha: 2026-06-14 · Dependencias: script-004.sql (gessalud_recipes).
--
-- No modifica scripts anteriores. Idempotente (re-ejecutable).
--
-- Al terminar de cocinar una receta en el modo visualización, el usuario deja
-- una valoración (1-5 estrellas + observaciones opcionales). Se guarda el
-- histórico (una fila por cada vez que se cocina); la receta muestra la media.
-- ============================================================================

create table if not exists public.gessalud_recipe_ratings (
  id         uuid primary key default gen_random_uuid(),
  recipe_id  uuid not null references public.gessalud_recipes (id) on delete cascade,
  stars      int not null check (stars between 1 and 5),
  note       text,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Row Level Security — acceso derivado de la propiedad de la receta (mismo
-- patrón que gessalud_recipe_ingredients / gessalud_recipe_steps).
-- ============================================================================
alter table public.gessalud_recipe_ratings enable row level security;

drop policy if exists "gessalud_recipe_ratings_select_own" on public.gessalud_recipe_ratings;
create policy "gessalud_recipe_ratings_select_own" on public.gessalud_recipe_ratings
  for select using (
    exists (
      select 1 from public.gessalud_recipes r
      where r.id = recipe_id and r.user_id = auth.uid()
    )
  );

drop policy if exists "gessalud_recipe_ratings_insert_own" on public.gessalud_recipe_ratings;
create policy "gessalud_recipe_ratings_insert_own" on public.gessalud_recipe_ratings
  for insert with check (
    exists (
      select 1 from public.gessalud_recipes r
      where r.id = recipe_id and r.user_id = auth.uid()
    )
  );

drop policy if exists "gessalud_recipe_ratings_delete_own" on public.gessalud_recipe_ratings;
create policy "gessalud_recipe_ratings_delete_own" on public.gessalud_recipe_ratings
  for delete using (
    exists (
      select 1 from public.gessalud_recipes r
      where r.id = recipe_id and r.user_id = auth.uid()
    )
  );

-- ============================================================================
-- Índice: valoraciones de una receta por fecha.
-- ============================================================================
create index if not exists idx_gessalud_recipe_ratings_recipe
  on public.gessalud_recipe_ratings (recipe_id, created_at desc);

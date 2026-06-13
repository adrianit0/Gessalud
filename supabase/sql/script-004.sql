-- ============================================================================
-- script-004.sql — Alimentos, Recetario e ingredientes (It-5)
-- Fecha: 2026-06-13 · Dependencias: script-002.sql (touch_updated_at,
-- esquema gessalud_*) y script-003.sql.
--
-- No modifica scripts anteriores. Idempotente (re-ejecutable).
--
-- Crea el primer bloque del dominio de Alimentación (M2):
--   gessalud_foods               — catálogo propio de alimentos (creado vacío).
--   gessalud_recipes             — recetas con info rica, foto y borrador.
--   gessalud_recipe_ingredients  — ingredientes = alimento + cantidad decimal.
-- Habilita RLS y documenta las políticas de Storage del bucket privado
-- `gessalud` (fotos de receta). El propietario crea el bucket y aplica el
-- bloque de Storage del final.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Catálogo de alimentos (propio del usuario, sin filas globales / sin seed).
--   unit            tipo de medición, INMUTABLE tras crear (se respeta en la UI).
--   calories_reference  kcal por unidad / por 100 ml / por 100 gr según `unit`.
--   calories_pending    marca del check "Se pondrá más tarde".
--   deleted_at          borrado lógico: desaparece del catálogo/selectores,
--                       pero las recetas que ya lo usan lo siguen resolviendo.
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_foods (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  name               text not null,
  unit               text not null check (unit in ('ud', 'ml', 'gr')),
  calories_reference numeric(8, 2) check (calories_reference is null or calories_reference >= 0),
  calories_pending   boolean not null default false,
  deleted_at         timestamptz,
  created_at         timestamptz not null default now(),
  unique (user_id, name)
);

-- ----------------------------------------------------------------------------
-- Recetas. Las calorías se autocalculan en cliente desde los ingredientes;
-- calories_override queda como reserva opcional (no usada por defecto).
--   is_draft        borrador (true por defecto): no aparece en Alimentación (It-7).
--   image_path      ruta de la foto en el bucket privado `gessalud`.
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_recipes (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  name              text not null,
  description       text,
  servings          int check (servings is null or servings > 0),
  instructions      text,
  prep_minutes      int check (prep_minutes is null or prep_minutes >= 0),
  image_path        text,
  calories_override numeric(8, 2) check (calories_override is null or calories_override >= 0),
  is_draft          boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

drop trigger if exists gessalud_recipes_touch_updated_at on public.gessalud_recipes;
create trigger gessalud_recipes_touch_updated_at
  before update on public.gessalud_recipes
  for each row execute function touch_updated_at();

-- ----------------------------------------------------------------------------
-- Ingredientes de receta: alimento + cantidad (decimal). La unidad se deriva
-- del alimento (su tipo de medición); no se guarda aparte. El alimento nunca
-- se borra físicamente (borrado lógico), por eso la FK no es on delete cascade.
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_recipe_ingredients (
  id        uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.gessalud_recipes (id) on delete cascade,
  food_id   uuid not null references public.gessalud_foods (id),
  quantity  numeric(10, 2) not null check (quantity > 0),
  position  int not null default 0 -- orden de aparición en la receta
);

-- ============================================================================
-- Row Level Security
-- ============================================================================

-- Alimentos: catálogo propio (de momento sin filas globales). Cuatro políticas
-- "solo propietario"; el borrado lógico es un UPDATE de deleted_at.
alter table public.gessalud_foods enable row level security;

drop policy if exists "gessalud_foods_select_own" on public.gessalud_foods;
create policy "gessalud_foods_select_own" on public.gessalud_foods
  for select using (auth.uid() = user_id);

drop policy if exists "gessalud_foods_insert_own" on public.gessalud_foods;
create policy "gessalud_foods_insert_own" on public.gessalud_foods
  for insert with check (auth.uid() = user_id);

drop policy if exists "gessalud_foods_update_own" on public.gessalud_foods;
create policy "gessalud_foods_update_own" on public.gessalud_foods
  for update using (auth.uid() = user_id);

drop policy if exists "gessalud_foods_delete_own" on public.gessalud_foods;
create policy "gessalud_foods_delete_own" on public.gessalud_foods
  for delete using (auth.uid() = user_id);

-- Recetas: solo propietario.
alter table public.gessalud_recipes enable row level security;

drop policy if exists "gessalud_recipes_select_own" on public.gessalud_recipes;
create policy "gessalud_recipes_select_own" on public.gessalud_recipes
  for select using (auth.uid() = user_id);

drop policy if exists "gessalud_recipes_insert_own" on public.gessalud_recipes;
create policy "gessalud_recipes_insert_own" on public.gessalud_recipes
  for insert with check (auth.uid() = user_id);

drop policy if exists "gessalud_recipes_update_own" on public.gessalud_recipes;
create policy "gessalud_recipes_update_own" on public.gessalud_recipes
  for update using (auth.uid() = user_id);

drop policy if exists "gessalud_recipes_delete_own" on public.gessalud_recipes;
create policy "gessalud_recipes_delete_own" on public.gessalud_recipes
  for delete using (auth.uid() = user_id);

-- Ingredientes: el acceso se deriva de la propiedad de la receta (mismo patrón
-- que gessalud_food_log_groups / gessalud_sleep_log_tags).
alter table public.gessalud_recipe_ingredients enable row level security;

drop policy if exists "gessalud_recipe_ingredients_select_own" on public.gessalud_recipe_ingredients;
create policy "gessalud_recipe_ingredients_select_own" on public.gessalud_recipe_ingredients
  for select using (
    exists (
      select 1 from public.gessalud_recipes r
      where r.id = recipe_id and r.user_id = auth.uid()
    )
  );

drop policy if exists "gessalud_recipe_ingredients_insert_own" on public.gessalud_recipe_ingredients;
create policy "gessalud_recipe_ingredients_insert_own" on public.gessalud_recipe_ingredients
  for insert with check (
    exists (
      select 1 from public.gessalud_recipes r
      where r.id = recipe_id and r.user_id = auth.uid()
    )
  );

drop policy if exists "gessalud_recipe_ingredients_update_own" on public.gessalud_recipe_ingredients;
create policy "gessalud_recipe_ingredients_update_own" on public.gessalud_recipe_ingredients
  for update using (
    exists (
      select 1 from public.gessalud_recipes r
      where r.id = recipe_id and r.user_id = auth.uid()
    )
  );

drop policy if exists "gessalud_recipe_ingredients_delete_own" on public.gessalud_recipe_ingredients;
create policy "gessalud_recipe_ingredients_delete_own" on public.gessalud_recipe_ingredients
  for delete using (
    exists (
      select 1 from public.gessalud_recipes r
      where r.id = recipe_id and r.user_id = auth.uid()
    )
  );

-- ============================================================================
-- Índices de consulta.
-- ============================================================================
-- Catálogo del usuario por nombre, excluyendo los borrados lógicamente.
create index if not exists idx_gessalud_foods_user_active
  on public.gessalud_foods (user_id, name) where deleted_at is null;

-- Recetas del usuario, más recientes primero.
create index if not exists idx_gessalud_recipes_user_created
  on public.gessalud_recipes (user_id, created_at desc);

-- Ingredientes de una receta en orden.
create index if not exists idx_gessalud_recipe_ingredients_recipe
  on public.gessalud_recipe_ingredients (recipe_id, position);

-- ============================================================================
-- Storage — bucket privado `gessalud` para las fotos de receta.
-- ============================================================================
-- El propietario crea el bucket en el panel de Supabase (Storage → New bucket):
--   Nombre: gessalud · Público: NO (privado; se sirven URLs firmadas).
-- O bien, de forma idempotente:
--   insert into storage.buckets (id, name, public)
--   values ('gessalud', 'gessalud', false)
--   on conflict (id) do nothing;
--
-- Convención de ruta: "<auth.uid()>/<recipe_id>/<archivo>" — la primera carpeta
-- es el id del usuario, de modo que cada quien sube/lee solo lo suyo.
-- Aplicar estas políticas sobre storage.objects:

drop policy if exists "gessalud_storage_select_own" on storage.objects;
create policy "gessalud_storage_select_own" on storage.objects
  for select using (
    bucket_id = 'gessalud' and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "gessalud_storage_insert_own" on storage.objects;
create policy "gessalud_storage_insert_own" on storage.objects
  for insert with check (
    bucket_id = 'gessalud' and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "gessalud_storage_update_own" on storage.objects;
create policy "gessalud_storage_update_own" on storage.objects
  for update using (
    bucket_id = 'gessalud' and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "gessalud_storage_delete_own" on storage.objects;
create policy "gessalud_storage_delete_own" on storage.objects
  for delete using (
    bucket_id = 'gessalud' and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================================
-- script-012.sql — Modo sin conexión (It-10): alimentos, recetas, valoraciones
-- y deporte pasan a sincronizarse como el diario (ADR-007).
-- Fecha: 2026-12-16 · Dependencias: script-002..011 (en especial
-- gessalud_touch_synced_at de script-009 y las columnas de script-011).
--
-- No modifica scripts anteriores. Idempotente (re-ejecutable).
--
-- Para cada tabla:
--   * updated_at lo pone el DISPOSITIVO (decide conflictos: gana el más reciente).
--   * synced_at lo pone un TRIGGER del servidor (cursor de descarga).
--   * Borrado lógico con deleted_at (recetas, tipos y registros de deporte
--     dejan de borrarse físicamente).
--   * Función gessalud_upsert_<recurso>(jsonb): altas/ediciones por lotes,
--     idempotentes, security invoker (la RLS aplica).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Columnas de sincronización
-- ----------------------------------------------------------------------------
alter table public.gessalud_foods
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists synced_at  timestamptz not null default now();

-- Recetas: updated_at ya existe, pero lo ponía un trigger del servidor. Desde
-- ahora lo pone el dispositivo, así que se retira ese trigger.
drop trigger if exists gessalud_recipes_touch_updated_at on public.gessalud_recipes;
alter table public.gessalud_recipes
  add column if not exists deleted_at timestamptz,
  add column if not exists synced_at  timestamptz not null default now();

alter table public.gessalud_recipe_ratings
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists synced_at  timestamptz not null default now();

alter table public.gessalud_activity_types
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists deleted_at timestamptz,
  add column if not exists synced_at  timestamptz not null default now();

alter table public.gessalud_activity_logs
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists deleted_at timestamptz,
  add column if not exists synced_at  timestamptz not null default now();

-- Triggers del cursor de descarga.
do $$
declare
  t text;
begin
  foreach t in array array[
    'gessalud_foods', 'gessalud_recipes', 'gessalud_recipe_ratings',
    'gessalud_activity_types', 'gessalud_activity_logs'
  ]
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_touch_synced_at', t);
    execute format(
      'create trigger %I before insert or update on public.%I for each row execute function public.gessalud_touch_synced_at()',
      t || '_touch_synced_at', t
    );
  end loop;
end;
$$;

create index if not exists idx_gessalud_foods_user_synced on public.gessalud_foods (user_id, synced_at);
create index if not exists idx_gessalud_recipes_user_synced on public.gessalud_recipes (user_id, synced_at);
create index if not exists idx_gessalud_recipe_ratings_synced on public.gessalud_recipe_ratings (synced_at);
create index if not exists idx_gessalud_activity_types_synced on public.gessalud_activity_types (synced_at);
create index if not exists idx_gessalud_activity_logs_user_synced on public.gessalud_activity_logs (user_id, synced_at);

-- ----------------------------------------------------------------------------
-- 2) Alimentos. Si el nombre choca con otro alimento del usuario (creado en
--    otro dispositivo), se le añade un sufijo " (2)", " (3)"… en vez de fallar.
--    La unidad es inmutable: solo se fija al crear.
-- ----------------------------------------------------------------------------
create or replace function public.gessalud_upsert_foods(items jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  e record;
  attempt int;
  candidate text;
begin
  for e in
    select * from jsonb_to_recordset(items) as x (
      id uuid, name text, unit text, calories_reference numeric, calories_pending boolean,
      brand text, serving_size numeric, fat numeric, sat_fat numeric, carbs numeric,
      sugar numeric, fiber numeric, protein numeric, salt numeric, is_favorite boolean,
      created_at timestamptz, updated_at timestamptz, deleted_at timestamptz
    )
  loop
    attempt := 1;
    candidate := e.name;
    loop
      begin
        insert into public.gessalud_foods as f (
          id, user_id, name, unit, calories_reference, calories_pending, brand, serving_size,
          fat, sat_fat, carbs, sugar, fiber, protein, salt, is_favorite, created_at,
          updated_at, deleted_at
        ) values (
          e.id, auth.uid(), candidate, e.unit, e.calories_reference,
          coalesce(e.calories_pending, false), e.brand, e.serving_size, e.fat, e.sat_fat,
          e.carbs, e.sugar, e.fiber, e.protein, e.salt, coalesce(e.is_favorite, false),
          coalesce(e.created_at, now()), e.updated_at, e.deleted_at
        )
        on conflict (id) do update set
          name               = excluded.name,
          calories_reference = excluded.calories_reference,
          calories_pending   = excluded.calories_pending,
          brand              = excluded.brand,
          serving_size       = excluded.serving_size,
          fat                = excluded.fat,
          sat_fat            = excluded.sat_fat,
          carbs              = excluded.carbs,
          sugar              = excluded.sugar,
          fiber              = excluded.fiber,
          protein            = excluded.protein,
          salt               = excluded.salt,
          is_favorite        = excluded.is_favorite,
          updated_at         = excluded.updated_at,
          deleted_at         = excluded.deleted_at
        where f.updated_at < excluded.updated_at;
        exit;
      exception when unique_violation then
        attempt := attempt + 1;
        if attempt > 20 then
          raise;
        end if;
        candidate := e.name || ' (' || attempt || ')';
      end;
    end loop;
  end loop;
end;
$$;

-- ----------------------------------------------------------------------------
-- 3) Recetas con sus ingredientes y pasos (un documento). Si la receta
--    entrante gana, sus ingredientes y pasos se reemplazan por los suyos.
--    Ítem: { id, name, description, servings, prepMinutes, isDraft,
--            ingredients: [{ foodId, quantity }], steps: [{ instruction, imagePath }],
--            createdAt, updatedAt, deletedAt }  (claves ya en snake_case abajo)
-- ----------------------------------------------------------------------------
create or replace function public.gessalud_upsert_recipes(items jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  e record;
  written uuid;
begin
  for e in
    select * from jsonb_to_recordset(items) as x (
      id uuid, name text, description text, servings int, prep_minutes int, is_draft boolean,
      ingredients jsonb, steps jsonb, created_at timestamptz, updated_at timestamptz,
      deleted_at timestamptz
    )
  loop
    written := null;
    insert into public.gessalud_recipes as r (
      id, user_id, name, description, servings, prep_minutes, is_draft, created_at,
      updated_at, deleted_at
    ) values (
      e.id, auth.uid(), e.name, e.description, e.servings, e.prep_minutes,
      coalesce(e.is_draft, true), coalesce(e.created_at, now()), e.updated_at, e.deleted_at
    )
    on conflict (id) do update set
      name         = excluded.name,
      description  = excluded.description,
      servings     = excluded.servings,
      prep_minutes = excluded.prep_minutes,
      is_draft     = excluded.is_draft,
      updated_at   = excluded.updated_at,
      deleted_at   = excluded.deleted_at
    where r.updated_at < excluded.updated_at
    returning r.id into written;

    if written is not null then
      delete from public.gessalud_recipe_ingredients where recipe_id = e.id;
      insert into public.gessalud_recipe_ingredients (recipe_id, food_id, quantity, position)
      select e.id, (i ->> 'foodId')::uuid, (i ->> 'quantity')::numeric, (n - 1)::int
      from jsonb_array_elements(coalesce(e.ingredients, '[]'::jsonb)) with ordinality as t (i, n);

      delete from public.gessalud_recipe_steps where recipe_id = e.id;
      insert into public.gessalud_recipe_steps (recipe_id, instruction, image_path, position)
      select e.id, nullif(s ->> 'instruction', ''), nullif(s ->> 'imagePath', ''), (n - 1)::int
      from jsonb_array_elements(coalesce(e.steps, '[]'::jsonb)) with ordinality as t (s, n);
    end if;
  end loop;
end;
$$;

-- ----------------------------------------------------------------------------
-- 4) Valoraciones de recetas: se añaden y no se editan (repetir = no hace nada).
-- ----------------------------------------------------------------------------
create or replace function public.gessalud_upsert_recipe_ratings(items jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  insert into public.gessalud_recipe_ratings (id, recipe_id, stars, note, created_at, updated_at)
  select e.id, e.recipe_id, e.stars, e.note, coalesce(e.created_at, now()), e.updated_at
  from jsonb_to_recordset(items) as e (
    id uuid, recipe_id uuid, stars int, note text, created_at timestamptz, updated_at timestamptz
  )
  on conflict (id) do nothing;
end;
$$;

-- ----------------------------------------------------------------------------
-- 5) Tipos de deporte propios (los globales no se tocan: RLS). Mismo sufijo
--    que los alimentos si el nombre choca.
-- ----------------------------------------------------------------------------
create or replace function public.gessalud_upsert_activity_types(items jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  e record;
  attempt int;
  candidate text;
begin
  for e in
    select * from jsonb_to_recordset(items) as x (
      id uuid, name text, duration_minutes int, calories int, created_at timestamptz,
      updated_at timestamptz, deleted_at timestamptz
    )
  loop
    attempt := 1;
    candidate := e.name;
    loop
      begin
        insert into public.gessalud_activity_types as t (
          id, user_id, name, duration_minutes, calories, created_at, updated_at, deleted_at
        ) values (
          e.id, auth.uid(), candidate, e.duration_minutes, e.calories,
          coalesce(e.created_at, now()), e.updated_at, e.deleted_at
        )
        on conflict (id) do update set
          name             = excluded.name,
          duration_minutes = excluded.duration_minutes,
          calories         = excluded.calories,
          updated_at       = excluded.updated_at,
          deleted_at       = excluded.deleted_at
        where t.updated_at < excluded.updated_at and t.user_id = auth.uid();
        exit;
      exception when unique_violation then
        attempt := attempt + 1;
        if attempt > 20 then
          raise;
        end if;
        candidate := e.name || ' (' || attempt || ')';
      end;
    end loop;
  end loop;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6) Registros de deporte.
-- ----------------------------------------------------------------------------
create or replace function public.gessalud_upsert_activity_logs(items jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  insert into public.gessalud_activity_logs as l (
    id, user_id, activity_type_id, performed_at, completion, quality, note, duration_minutes,
    calories, created_at, updated_at, deleted_at
  )
  select
    e.id, auth.uid(), e.activity_type_id, e.performed_at, e.completion, e.quality, e.note,
    e.duration_minutes, e.calories, coalesce(e.created_at, now()), e.updated_at, e.deleted_at
  from jsonb_to_recordset(items) as e (
    id uuid, activity_type_id uuid, performed_at timestamptz, completion text, quality int,
    note text, duration_minutes int, calories numeric, created_at timestamptz,
    updated_at timestamptz, deleted_at timestamptz
  )
  on conflict (id) do update set
    activity_type_id = excluded.activity_type_id,
    performed_at     = excluded.performed_at,
    completion       = excluded.completion,
    quality          = excluded.quality,
    note             = excluded.note,
    duration_minutes = excluded.duration_minutes,
    calories         = excluded.calories,
    updated_at       = excluded.updated_at,
    deleted_at       = excluded.deleted_at
  where l.updated_at < excluded.updated_at;
end;
$$;

-- Permisos: solo usuarios autenticados.
do $$
declare
  f text;
begin
  foreach f in array array[
    'gessalud_upsert_foods', 'gessalud_upsert_recipes', 'gessalud_upsert_recipe_ratings',
    'gessalud_upsert_activity_types', 'gessalud_upsert_activity_logs'
  ]
  loop
    execute format('revoke all on function public.%I(jsonb) from public, anon', f);
    execute format('grant execute on function public.%I(jsonb) to authenticated', f);
  end loop;
end;
$$;

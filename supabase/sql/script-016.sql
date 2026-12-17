-- ============================================================================
-- script-016.sql — Código de barras en «Mis alimentos» (It-16, escáner)
-- Fecha: 2026-12-17 · Dependencias: script-012.sql (gessalud_upsert_foods).
--
-- No modifica scripts anteriores. Idempotente (re-ejecutable).
--
-- * gessalud_foods.barcode: código EAN/UPC/GTIN (8–14 dígitos) o null. Lo pone
--   el dispositivo al pasar un producto escaneado a «Mis alimentos» o a mano.
--   La unicidad por usuario la controla la app (un índice único podría hacer
--   rechazar en la sincronización cambios hechos en dos móviles).
-- * gessalud_upsert_foods: igual que en script-012 pero guarda también barcode.
--
-- Aplicar ANTES de desplegar la nueva versión de gessalud-foods. Ver ADR-009.
-- ============================================================================

alter table public.gessalud_foods
  add column if not exists barcode text;

alter table public.gessalud_foods
  drop constraint if exists gessalud_foods_barcode_format;
alter table public.gessalud_foods
  add constraint gessalud_foods_barcode_format
  check (barcode is null or barcode ~ '^[0-9]{8,14}$');

-- Alta/edición idempotente, "gana el más reciente", ahora con barcode.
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
      barcode text, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz
    )
  loop
    attempt := 1;
    candidate := e.name;
    loop
      begin
        insert into public.gessalud_foods as f (
          id, user_id, name, unit, calories_reference, calories_pending, brand, serving_size,
          fat, sat_fat, carbs, sugar, fiber, protein, salt, is_favorite, barcode, created_at,
          updated_at, deleted_at
        ) values (
          e.id, auth.uid(), candidate, e.unit, e.calories_reference,
          coalesce(e.calories_pending, false), e.brand, e.serving_size, e.fat, e.sat_fat,
          e.carbs, e.sugar, e.fiber, e.protein, e.salt, coalesce(e.is_favorite, false),
          e.barcode, coalesce(e.created_at, now()), e.updated_at, e.deleted_at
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
          barcode            = excluded.barcode,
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

revoke all on function public.gessalud_upsert_foods(jsonb) from public, anon;
grant execute on function public.gessalud_upsert_foods(jsonb) to authenticated;

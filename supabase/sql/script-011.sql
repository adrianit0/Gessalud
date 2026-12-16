-- ============================================================================
-- script-011.sql — Deporte con duración y kcal gastadas (It-9, mejoras)
-- Fecha: 2026-12-16 · Dependencias: script-002.sql y script-003.sql
-- (gessalud_activity_types, gessalud_activity_logs).
--
-- No modifica scripts anteriores. Idempotente (re-ejecutable).
--
-- 1) Tipos de actividad: duración aproximada y kcal gastadas por defecto
--    (solo en los tipos propios; los globales del seed quedan sin valores).
-- 2) Registros de actividad: kcal gastadas (copia del momento del registro;
--    `duration_minutes` ya existe y es opcional desde script-003).
--    El diario suma esas kcal al objetivo del día. Cómo terminó (completion)
--    y la calidad no las modifican: son solo información.
--
-- La RLS ya permite al usuario editar y borrar sus tipos propios (script-002).
-- Borrar un tipo con registros falla por la FK: la app lo avisa.
-- ============================================================================

alter table public.gessalud_activity_types
  add column if not exists duration_minutes int
    check (duration_minutes is null or duration_minutes between 1 and 1440),
  add column if not exists calories int
    check (calories is null or calories between 0 and 10000);

alter table public.gessalud_activity_logs
  add column if not exists calories numeric(8, 2)
    check (calories is null or (calories >= 0 and calories <= 10000));

-- Duración razonable en los registros (la columna ya existe; solo se acota).
alter table public.gessalud_activity_logs
  drop constraint if exists gessalud_activity_logs_duration_range;
alter table public.gessalud_activity_logs
  add constraint gessalud_activity_logs_duration_range
  check (duration_minutes is null or duration_minutes between 1 and 1440);

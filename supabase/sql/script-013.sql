-- ============================================================================
-- script-013.sql — Importación de historial (It-11)
-- Fecha: 2026-12-16 · Dependencias: script-009.sql (gessalud_diary_entries).
--
-- No modifica scripts anteriores. Idempotente (re-ejecutable).
--
-- Cada fila importada de un CSV de MyFitnessPal es el total de una comida y se
-- guarda como entrada con source = 'import_mfp'. Clave anti-duplicados:
-- usuario + fecha + comida + origen. La app ya genera IDs deterministas para
-- esas filas (importar dos veces no repite nada); este índice lo garantiza
-- también en el servidor. Mover o copiar una entrada importada la convierte en
-- 'manual', así que nunca choca con él.
-- ============================================================================

create unique index if not exists uq_gessalud_diary_entries_import_mfp
  on public.gessalud_diary_entries (user_id, entry_date, meal)
  where source = 'import_mfp';

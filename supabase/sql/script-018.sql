-- ============================================================================
-- script-018.sql — Lista de la compra: añadir productos sueltos (It-20)
-- Fecha: 2026-12-21 · Dependencias: script-006.sql (gessalud_shopping_items).
--
-- No modifica scripts anteriores. Idempotente (re-ejecutable).
--
-- Hasta ahora cada línea venía de una receta y llevaba siempre cantidad y
-- unidad. Desde It-20 se añaden productos desde un popup (Recientes, Favoritos,
-- Alimentos, buscador con escáner, «Registro rápido» y «Nuevo alimento») y el
-- registro rápido guarda SOLO el nombre. Por eso:
--   * `quantity` y `unit` pasan a ser opcionales, pero van juntas: o las dos o
--     ninguna (una línea «Leche» sin cantidad es válida; «2» sin unidad no).
--   * Índice para «Recientes» del popup: las últimas líneas del usuario,
--     archivadas incluidas (lo que se suele comprar).
--
-- Aplicar ANTES de desplegar la nueva versión de gessalud-shopping.
-- ============================================================================

alter table public.gessalud_shopping_items alter column quantity drop not null;
alter table public.gessalud_shopping_items alter column unit drop not null;

-- Las comprobaciones existentes (quantity > 0, unit in (...)) aceptan null.
alter table public.gessalud_shopping_items
  drop constraint if exists gessalud_shopping_items_quantity_unit_together;
alter table public.gessalud_shopping_items
  add constraint gessalud_shopping_items_quantity_unit_together
  check ((quantity is null) = (unit is null));

-- «Recientes»: últimas líneas del usuario, activas o archivadas.
create index if not exists idx_gessalud_shopping_items_user_recent
  on public.gessalud_shopping_items (user_id, created_at desc);

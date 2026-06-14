-- ============================================================================
-- script-006.sql — Lista de la compra (It-6)
-- Fecha: 2026-06-14 · Dependencias: script-004.sql (gessalud_foods).
--
-- No modifica scripts anteriores. Idempotente (re-ejecutable).
--
-- Crea el segundo bloque del dominio de Alimentación (M2): la lista de la
-- compra. Los ítems se vuelcan desde una receta ("Enviar a comprar") y guardan
-- una instantánea del nombre (`name`) además del `food_id`, de modo que la
-- línea sobrevive aunque el alimento se borre lógicamente. La unidad se copia
-- del alimento. `archived_at` saca de la lista activa lo ya comprado tras
-- "Compra completa", conservando el histórico.
-- ============================================================================

create table if not exists public.gessalud_shopping_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  food_id     uuid references public.gessalud_foods (id), -- sin cascade: borrado lógico
  name        text not null,                              -- instantánea del nombre
  quantity    numeric(10, 2) not null check (quantity > 0),
  unit        text not null check (unit in ('ud', 'ml', 'gr')),
  is_bought   boolean not null default false,
  archived_at timestamptz,                                -- null = en la lista activa
  created_at  timestamptz not null default now()
);

-- ============================================================================
-- Row Level Security — solo propietario.
-- ============================================================================
alter table public.gessalud_shopping_items enable row level security;

drop policy if exists "gessalud_shopping_items_select_own" on public.gessalud_shopping_items;
create policy "gessalud_shopping_items_select_own" on public.gessalud_shopping_items
  for select using (auth.uid() = user_id);

drop policy if exists "gessalud_shopping_items_insert_own" on public.gessalud_shopping_items;
create policy "gessalud_shopping_items_insert_own" on public.gessalud_shopping_items
  for insert with check (auth.uid() = user_id);

drop policy if exists "gessalud_shopping_items_update_own" on public.gessalud_shopping_items;
create policy "gessalud_shopping_items_update_own" on public.gessalud_shopping_items
  for update using (auth.uid() = user_id);

drop policy if exists "gessalud_shopping_items_delete_own" on public.gessalud_shopping_items;
create policy "gessalud_shopping_items_delete_own" on public.gessalud_shopping_items
  for delete using (auth.uid() = user_id);

-- ============================================================================
-- Índice: lista activa del usuario (no archivada), más reciente primero.
-- ============================================================================
create index if not exists idx_gessalud_shopping_items_user_active
  on public.gessalud_shopping_items (user_id, created_at desc) where archived_at is null;

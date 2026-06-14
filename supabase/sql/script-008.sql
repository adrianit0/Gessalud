-- ============================================================================
-- script-008.sql — Alimentación + Hidratación (It-7, cierra el módulo M2)
-- Fecha: 2026-06-14 · Dependencias: script-002.sql (gessalud_food_logs,
-- touch_updated_at), script-004.sql (gessalud_recipes, gessalud_foods).
--
-- No modifica scripts anteriores. Idempotente (re-ejecutable).
--
-- 1) Amplía `gessalud_food_logs` para registrar una comida desde una **receta**
--    (nº de raciones), un **alimento** del catálogo (cantidad + unidad) o una
--    **entrada libre**; con calorías como **instantánea** (no se recalculan si
--    la receta/alimento cambia). Check de **fuente única** (receta XOR alimento).
-- 2) Crea la **hidratación de agua**: configuración 1:1 y contador diario de
--    vasos que se reinicia solo al cambiar de día (no hay fila = 0 vasos).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Ampliación de gessalud_food_logs (It-2). La RLS "solo propietario" ya
--    existe (script-002). Se añaden columnas nullables y un check de fuente.
--    recipe_id: on delete set null (la comida sobrevive, conserva su snapshot).
--    food_id:   sin cascade (los alimentos tienen borrado lógico).
-- ----------------------------------------------------------------------------
alter table public.gessalud_food_logs
  add column if not exists recipe_id uuid references public.gessalud_recipes (id) on delete set null,
  add column if not exists food_id   uuid references public.gessalud_foods (id),
  add column if not exists calories  int           check (calories is null or calories >= 0),
  add column if not exists quantity  numeric(10, 2) check (quantity is null or quantity > 0),
  add column if not exists unit      text          check (unit is null or unit in ('ud', 'ml', 'gr')),
  add column if not exists servings  numeric(6, 2)  check (servings is null or servings > 0);

-- Una comida referencia una receta O un alimento O texto libre (no dos fuentes).
alter table public.gessalud_food_logs
  drop constraint if exists gessalud_food_logs_single_source;
alter table public.gessalud_food_logs
  add constraint gessalud_food_logs_single_source
  check (recipe_id is null or food_id is null);

-- ----------------------------------------------------------------------------
-- 2) Hidratación — configuración 1:1 (objetivo diario + tamaño de vaso).
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_hydration_settings (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  daily_goal_ml int not null default 2000 check (daily_goal_ml > 0),
  glass_size_ml int not null default 250 check (glass_size_ml in (250, 330, 500)),
  updated_at    timestamptz not null default now()
);

drop trigger if exists gessalud_hydration_settings_touch_updated_at on public.gessalud_hydration_settings;
create trigger gessalud_hydration_settings_touch_updated_at
  before update on public.gessalud_hydration_settings
  for each row execute function touch_updated_at();

-- Contador diario de vasos. El "día" lo fija el cliente (zona local); sin fila
-- para hoy = 0 vasos, de modo que el contador se reinicia solo al cambiar de día.
create table if not exists public.gessalud_hydration_logs (
  user_id    uuid not null references auth.users (id) on delete cascade,
  day        date not null,
  glasses    int not null default 0 check (glasses >= 0),
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

-- ============================================================================
-- Row Level Security
-- ============================================================================

-- Settings: solo propietario, sin delete (cascada al borrar la cuenta).
alter table public.gessalud_hydration_settings enable row level security;

drop policy if exists "gessalud_hydration_settings_select_own" on public.gessalud_hydration_settings;
create policy "gessalud_hydration_settings_select_own" on public.gessalud_hydration_settings
  for select using (auth.uid() = user_id);

drop policy if exists "gessalud_hydration_settings_insert_own" on public.gessalud_hydration_settings;
create policy "gessalud_hydration_settings_insert_own" on public.gessalud_hydration_settings
  for insert with check (auth.uid() = user_id);

drop policy if exists "gessalud_hydration_settings_update_own" on public.gessalud_hydration_settings;
create policy "gessalud_hydration_settings_update_own" on public.gessalud_hydration_settings
  for update using (auth.uid() = user_id);

-- Logs: solo propietario (4 políticas).
alter table public.gessalud_hydration_logs enable row level security;

drop policy if exists "gessalud_hydration_logs_select_own" on public.gessalud_hydration_logs;
create policy "gessalud_hydration_logs_select_own" on public.gessalud_hydration_logs
  for select using (auth.uid() = user_id);

drop policy if exists "gessalud_hydration_logs_insert_own" on public.gessalud_hydration_logs;
create policy "gessalud_hydration_logs_insert_own" on public.gessalud_hydration_logs
  for insert with check (auth.uid() = user_id);

drop policy if exists "gessalud_hydration_logs_update_own" on public.gessalud_hydration_logs;
create policy "gessalud_hydration_logs_update_own" on public.gessalud_hydration_logs
  for update using (auth.uid() = user_id);

drop policy if exists "gessalud_hydration_logs_delete_own" on public.gessalud_hydration_logs;
create policy "gessalud_hydration_logs_delete_own" on public.gessalud_hydration_logs
  for delete using (auth.uid() = user_id);

-- ============================================================================
-- Índices
-- ============================================================================
-- Comidas por receta/alimento (para resolver o limpiar referencias).
create index if not exists idx_gessalud_food_logs_recipe on public.gessalud_food_logs (recipe_id);
create index if not exists idx_gessalud_food_logs_food on public.gessalud_food_logs (food_id);
-- Contador del usuario por día (más reciente primero).
create index if not exists idx_gessalud_hydration_logs_user_day
  on public.gessalud_hydration_logs (user_id, day desc);

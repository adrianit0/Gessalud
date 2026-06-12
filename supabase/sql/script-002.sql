-- ============================================================================
-- script-002.sql — Módulos de salud, hábitos y notas (tablas gessalud_*)
-- Fecha: 2026-06-12 · Dependencias: script-001.sql (esquema preexistente:
-- profiles, rol, profile_rol y función touch_updated_at).
--
-- Convención: toda tabla nueva del proyecto lleva el prefijo "gessalud_".
-- Las tablas preexistentes (profiles, rol, profile_rol) NO se modifican.
--
-- Crea:
--   Configuración de perfil (campos que no existen en profiles):
--     gessalud_profile_settings
--   Catálogos (globales + propios del usuario):
--     gessalud_activity_types, gessalud_food_groups, gessalud_symptom_types
--   Registros del usuario:
--     gessalud_weight_logs, gessalud_sleep_logs, gessalud_activity_logs,
--     gessalud_food_logs, gessalud_food_log_groups, gessalud_drink_logs,
--     gessalud_symptom_logs, gessalud_health_conditions,
--     gessalud_habit_trackers, gessalud_habit_events,
--     gessalud_health_notes, gessalud_milestones
-- Habilita RLS en todas con el patrón "solo el propietario" y seeds de
-- catálogo genéricos (sin datos personales reales).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Configuración del perfil (M7). La tabla profiles ya existe y no se altera;
-- estos campos viven en una tabla 1:1 propia del proyecto.
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_profile_settings (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  height_cm         numeric(5, 1) check (height_cm is null or height_cm between 50 and 280),
  initial_weight_kg numeric(5, 2) check (initial_weight_kg is null or initial_weight_kg between 20 and 500),
  goals             text,
  unit_system       text not null default 'metric' check (unit_system in ('metric', 'imperial')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- Reutiliza la función touch_updated_at ya existente en la base de datos.
drop trigger if exists gessalud_profile_settings_touch_updated_at on public.gessalud_profile_settings;
create trigger gessalud_profile_settings_touch_updated_at
  before update on public.gessalud_profile_settings
  for each row execute function touch_updated_at();

alter table public.gessalud_profile_settings enable row level security;

drop policy if exists "gessalud_profile_settings_select_own" on public.gessalud_profile_settings;
create policy "gessalud_profile_settings_select_own" on public.gessalud_profile_settings
  for select using (auth.uid() = user_id);

drop policy if exists "gessalud_profile_settings_insert_own" on public.gessalud_profile_settings;
create policy "gessalud_profile_settings_insert_own" on public.gessalud_profile_settings
  for insert with check (auth.uid() = user_id);

drop policy if exists "gessalud_profile_settings_update_own" on public.gessalud_profile_settings;
create policy "gessalud_profile_settings_update_own" on public.gessalud_profile_settings
  for update using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Catálogos: filas globales (user_id is null, solo lectura) + filas propias.
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_activity_types (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users (id) on delete cascade, -- null = global
  name       text not null,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table if not exists public.gessalud_food_groups (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users (id) on delete cascade, -- null = global
  name       text not null,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table if not exists public.gessalud_symptom_types (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users (id) on delete cascade, -- null = global
  name       text not null,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- ----------------------------------------------------------------------------
-- Registros de peso (el IMC se calcula en cliente con
-- gessalud_profile_settings.height_cm).
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_weight_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  weight_kg   numeric(5, 2) not null check (weight_kg between 20 and 500),
  recorded_at date not null default current_date,
  note        text,
  created_at  timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Registros de sueño.
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_sleep_logs (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users (id) on delete cascade,
  sleep_date           date not null default current_date, -- noche a la que corresponde
  bedtime              time,
  estimated_sleep_time time,
  wake_time            time,
  night_awakenings     int check (night_awakenings is null or night_awakenings >= 0),
  nap_minutes          int check (nap_minutes is null or nap_minutes >= 0),
  quality              int check (quality is null or quality between 1 and 5),
  daytime_sleepiness   int check (daytime_sleepiness is null or daytime_sleepiness between 1 and 5),
  snoring              boolean,
  note                 text,
  created_at           timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Registros de actividad física.
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_activity_logs (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users (id) on delete cascade,
  activity_type_id    uuid not null references public.gessalud_activity_types (id),
  performed_at        timestamptz not null default now(),
  duration_minutes    int not null check (duration_minutes > 0),
  perceived_intensity int check (perceived_intensity is null or perceived_intensity between 1 and 10),
  fatigue             int check (fatigue is null or fatigue between 1 and 5),
  recovery            int check (recovery is null or recovery between 1 and 5),
  cardio_progress     int check (cardio_progress is null or cardio_progress between 1 and 5),
  note                text,
  created_at          timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Registros de comidas y relación con grupos de alimentos.
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_food_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  eaten_at    timestamptz not null default now(),
  meal_type   text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack', 'other')),
  description text,
  hunger      int check (hunger is null or hunger between 1 and 5),
  satiety     int check (satiety is null or satiety between 1 and 5),
  anxiety     int check (anxiety is null or anxiety between 1 and 5),
  screen_time boolean, -- comida frente a pantalla
  note        text,
  created_at  timestamptz not null default now()
);

create table if not exists public.gessalud_food_log_groups (
  food_log_id   uuid not null references public.gessalud_food_logs (id) on delete cascade,
  food_group_id uuid not null references public.gessalud_food_groups (id) on delete cascade,
  primary key (food_log_id, food_group_id)
);

-- ----------------------------------------------------------------------------
-- Registros de bebidas (control de azúcar líquido).
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_drink_logs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  drunk_at       timestamptz not null default now(),
  drink_type     text not null check (drink_type in ('water', 'coffee', 'soda', 'energy_drink', 'alcohol', 'juice', 'other')),
  contains_sugar boolean not null default false,
  sugar_grams    numeric(6, 1) check (sugar_grams is null or sugar_grams >= 0),
  quantity_ml    int check (quantity_ml is null or quantity_ml > 0),
  note           text,
  created_at     timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Registros de síntomas. Sin diagnósticos: solo registro y consulta.
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_symptom_logs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  symptom_type_id uuid not null references public.gessalud_symptom_types (id),
  occurred_at     timestamptz not null default now(),
  intensity       int check (intensity is null or intensity between 1 and 5),
  note            text,
  created_at      timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Antecedentes familiares y condiciones personales (siempre opcionales).
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_health_conditions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  kind         text not null check (kind in ('personal', 'family')),
  description  text not null,
  diagnosed_at date,
  note         text,
  created_at   timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Hábitos en seguimiento y sus eventos (recaídas, riesgos, notas, hitos).
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_habit_trackers (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  name             text not null,
  description      text,
  started_at       date not null default current_date,
  motivation       text,
  reset_on_relapse boolean not null default true, -- la recaída reinicia el contador de días
  is_active        boolean not null default true,
  created_at       timestamptz not null default now()
);

create table if not exists public.gessalud_habit_events (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  habit_tracker_id uuid not null references public.gessalud_habit_trackers (id) on delete cascade,
  event_type       text not null check (event_type in ('relapse', 'risk', 'note', 'milestone')),
  occurred_at      timestamptz not null default now(),
  note             text,
  created_at       timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Notas personales libres e hitos importantes.
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_health_notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  noted_at   timestamptz not null default now(),
  title      text,
  content    text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.gessalud_milestones (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  occurred_at date not null default current_date,
  title       text not null,
  description text,
  is_featured boolean not null default false, -- destacado en dashboard ("días desde...")
  created_at  timestamptz not null default now()
);

-- ============================================================================
-- Row Level Security
-- ============================================================================

-- Patrón estándar (4 políticas "solo propietario") para tablas con user_id NOT NULL.
do $$
declare
  t text;
begin
  foreach t in array array[
    'gessalud_weight_logs', 'gessalud_sleep_logs', 'gessalud_activity_logs',
    'gessalud_food_logs', 'gessalud_drink_logs', 'gessalud_symptom_logs',
    'gessalud_health_conditions', 'gessalud_habit_trackers',
    'gessalud_habit_events', 'gessalud_health_notes', 'gessalud_milestones'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%s_select_own" on public.%I', t, t);
    execute format('create policy "%s_select_own" on public.%I for select using (auth.uid() = user_id)', t, t);
    execute format('drop policy if exists "%s_insert_own" on public.%I', t, t);
    execute format('create policy "%s_insert_own" on public.%I for insert with check (auth.uid() = user_id)', t, t);
    execute format('drop policy if exists "%s_update_own" on public.%I', t, t);
    execute format('create policy "%s_update_own" on public.%I for update using (auth.uid() = user_id)', t, t);
    execute format('drop policy if exists "%s_delete_own" on public.%I', t, t);
    execute format('create policy "%s_delete_own" on public.%I for delete using (auth.uid() = user_id)', t, t);
  end loop;
end;
$$;

-- Catálogos: lectura de filas globales (user_id is null) o propias;
-- escritura solo de filas propias.
do $$
declare
  t text;
begin
  foreach t in array array[
    'gessalud_activity_types', 'gessalud_food_groups', 'gessalud_symptom_types'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%s_select_global_or_own" on public.%I', t, t);
    execute format('create policy "%s_select_global_or_own" on public.%I for select using (user_id is null or auth.uid() = user_id)', t, t);
    execute format('drop policy if exists "%s_insert_own" on public.%I', t, t);
    execute format('create policy "%s_insert_own" on public.%I for insert with check (auth.uid() = user_id)', t, t);
    execute format('drop policy if exists "%s_update_own" on public.%I', t, t);
    execute format('create policy "%s_update_own" on public.%I for update using (auth.uid() = user_id)', t, t);
    execute format('drop policy if exists "%s_delete_own" on public.%I', t, t);
    execute format('create policy "%s_delete_own" on public.%I for delete using (auth.uid() = user_id)', t, t);
  end loop;
end;
$$;

-- gessalud_food_log_groups: el acceso se deriva de la propiedad del food_log.
alter table public.gessalud_food_log_groups enable row level security;

drop policy if exists "gessalud_food_log_groups_select_own" on public.gessalud_food_log_groups;
create policy "gessalud_food_log_groups_select_own" on public.gessalud_food_log_groups
  for select using (
    exists (
      select 1 from public.gessalud_food_logs fl
      where fl.id = food_log_id and fl.user_id = auth.uid()
    )
  );

drop policy if exists "gessalud_food_log_groups_insert_own" on public.gessalud_food_log_groups;
create policy "gessalud_food_log_groups_insert_own" on public.gessalud_food_log_groups
  for insert with check (
    exists (
      select 1 from public.gessalud_food_logs fl
      where fl.id = food_log_id and fl.user_id = auth.uid()
    )
  );

drop policy if exists "gessalud_food_log_groups_delete_own" on public.gessalud_food_log_groups;
create policy "gessalud_food_log_groups_delete_own" on public.gessalud_food_log_groups
  for delete using (
    exists (
      select 1 from public.gessalud_food_logs fl
      where fl.id = food_log_id and fl.user_id = auth.uid()
    )
  );

-- ============================================================================
-- Seeds de catálogos globales (genéricos, sin datos personales).
-- Los índices únicos parciales garantizan idempotencia: con user_id null la
-- restricción unique (user_id, name) no aplica (nulls distintos en Postgres).
-- ============================================================================
create unique index if not exists idx_gessalud_activity_types_global_name on public.gessalud_activity_types (name) where user_id is null;
create unique index if not exists idx_gessalud_food_groups_global_name on public.gessalud_food_groups (name) where user_id is null;
create unique index if not exists idx_gessalud_symptom_types_global_name on public.gessalud_symptom_types (name) where user_id is null;

insert into public.gessalud_activity_types (user_id, name) values
  (null, 'Pádel'),
  (null, 'Senderismo'),
  (null, 'Gimnasio'),
  (null, 'Caminar'),
  (null, 'Otro')
on conflict do nothing;

insert into public.gessalud_food_groups (user_id, name) values
  (null, 'Pan'),
  (null, 'Pasta'),
  (null, 'Arroz'),
  (null, 'Dulces'),
  (null, 'Fruta'),
  (null, 'Verdura'),
  (null, 'Otro')
on conflict do nothing;

insert into public.gessalud_symptom_types (user_id, name) values
  (null, 'Sed excesiva'),
  (null, 'Orina frecuente'),
  (null, 'Fatiga'),
  (null, 'Somnolencia postprandial'),
  (null, 'Dolor de cabeza'),
  (null, 'Sudoración nocturna'),
  (null, 'Otro')
on conflict do nothing;

-- ============================================================================
-- Índices de consulta habituales (historiales por usuario y fecha).
-- ============================================================================
create index if not exists idx_gessalud_weight_logs_user_date on public.gessalud_weight_logs (user_id, recorded_at desc);
create index if not exists idx_gessalud_sleep_logs_user_date on public.gessalud_sleep_logs (user_id, sleep_date desc);
create index if not exists idx_gessalud_activity_logs_user_date on public.gessalud_activity_logs (user_id, performed_at desc);
create index if not exists idx_gessalud_food_logs_user_date on public.gessalud_food_logs (user_id, eaten_at desc);
create index if not exists idx_gessalud_drink_logs_user_date on public.gessalud_drink_logs (user_id, drunk_at desc);
create index if not exists idx_gessalud_symptom_logs_user_date on public.gessalud_symptom_logs (user_id, occurred_at desc);
create index if not exists idx_gessalud_habit_events_tracker on public.gessalud_habit_events (habit_tracker_id, occurred_at desc);
create index if not exists idx_gessalud_milestones_user_date on public.gessalud_milestones (user_id, occurred_at desc);

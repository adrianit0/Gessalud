-- ============================================================================
-- script-003.sql — Rediseño de campos de Sueño y Deporte (It-4)
-- Fecha: 2026-06-13 · Dependencias: script-002.sql.
--
-- No modifica scripts anteriores. Idempotente (re-ejecutable).
--
-- Sueño (flujo de dos fases + calidad por etiquetas):
--   - gessalud_sleep_logs.is_complete: marca de "noche completada".
--   - gessalud_sleep_tags: catálogo de etiquetas (global + propio), ampliable.
--   - gessalud_sleep_log_tags: N:M registro de sueño ↔ etiquetas.
-- Deporte (menos campos):
--   - gessalud_activity_logs: duration_minutes pasa a opcional; se añaden
--     completion ('partial'/'complete'/'exceeded') y quality (1-5).
--
-- Las columnas de It-2 que dejan de usarse (sleep: estimated_sleep_time,
-- night_awakenings, nap_minutes, quality, daytime_sleepiness, snoring;
-- activity: perceived_intensity, fatigue, recovery, cardio_progress) se
-- conservan (nullable) para no perder datos; el front ya no las escribe.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Sueño: marca de noche completada (se registra al acostarse y se completa al
-- despertar con las etiquetas de calidad).
-- ----------------------------------------------------------------------------
alter table public.gessalud_sleep_logs
  add column if not exists is_complete boolean not null default false;

-- ----------------------------------------------------------------------------
-- Catálogo de etiquetas de sueño (global + propio), como los demás catálogos.
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_sleep_tags (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users (id) on delete cascade, -- null = global
  name       text not null,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- N:M sueño–etiquetas (el acceso se deriva de la propiedad del sleep_log).
create table if not exists public.gessalud_sleep_log_tags (
  sleep_log_id uuid not null references public.gessalud_sleep_logs (id) on delete cascade,
  sleep_tag_id uuid not null references public.gessalud_sleep_tags (id) on delete cascade,
  primary key (sleep_log_id, sleep_tag_id)
);

-- ----------------------------------------------------------------------------
-- Deporte: duración opcional + estado de finalización + calidad (1-5 estrellas).
-- ----------------------------------------------------------------------------
alter table public.gessalud_activity_logs
  alter column duration_minutes drop not null;

alter table public.gessalud_activity_logs
  add column if not exists completion text
    check (completion is null or completion in ('partial', 'complete', 'exceeded'));

alter table public.gessalud_activity_logs
  add column if not exists quality int
    check (quality is null or quality between 1 and 5);

-- ============================================================================
-- Row Level Security
-- ============================================================================

-- Catálogo de etiquetas: lectura de filas globales (user_id is null) o propias;
-- escritura solo de filas propias (mismo patrón que los catálogos de It-2).
alter table public.gessalud_sleep_tags enable row level security;

drop policy if exists "gessalud_sleep_tags_select_global_or_own" on public.gessalud_sleep_tags;
create policy "gessalud_sleep_tags_select_global_or_own" on public.gessalud_sleep_tags
  for select using (user_id is null or auth.uid() = user_id);

drop policy if exists "gessalud_sleep_tags_insert_own" on public.gessalud_sleep_tags;
create policy "gessalud_sleep_tags_insert_own" on public.gessalud_sleep_tags
  for insert with check (auth.uid() = user_id);

drop policy if exists "gessalud_sleep_tags_update_own" on public.gessalud_sleep_tags;
create policy "gessalud_sleep_tags_update_own" on public.gessalud_sleep_tags
  for update using (auth.uid() = user_id);

drop policy if exists "gessalud_sleep_tags_delete_own" on public.gessalud_sleep_tags;
create policy "gessalud_sleep_tags_delete_own" on public.gessalud_sleep_tags
  for delete using (auth.uid() = user_id);

-- N:M sueño–etiquetas: el acceso se deriva de la propiedad del sleep_log
-- (mismo patrón que gessalud_food_log_groups).
alter table public.gessalud_sleep_log_tags enable row level security;

drop policy if exists "gessalud_sleep_log_tags_select_own" on public.gessalud_sleep_log_tags;
create policy "gessalud_sleep_log_tags_select_own" on public.gessalud_sleep_log_tags
  for select using (
    exists (
      select 1 from public.gessalud_sleep_logs sl
      where sl.id = sleep_log_id and sl.user_id = auth.uid()
    )
  );

drop policy if exists "gessalud_sleep_log_tags_insert_own" on public.gessalud_sleep_log_tags;
create policy "gessalud_sleep_log_tags_insert_own" on public.gessalud_sleep_log_tags
  for insert with check (
    exists (
      select 1 from public.gessalud_sleep_logs sl
      where sl.id = sleep_log_id and sl.user_id = auth.uid()
    )
  );

drop policy if exists "gessalud_sleep_log_tags_delete_own" on public.gessalud_sleep_log_tags;
create policy "gessalud_sleep_log_tags_delete_own" on public.gessalud_sleep_log_tags
  for delete using (
    exists (
      select 1 from public.gessalud_sleep_logs sl
      where sl.id = sleep_log_id and sl.user_id = auth.uid()
    )
  );

-- ============================================================================
-- Seed del catálogo global de etiquetas de sueño (genérico, sin datos personales).
-- ============================================================================
create unique index if not exists idx_gessalud_sleep_tags_global_name
  on public.gessalud_sleep_tags (name) where user_id is null;

insert into public.gessalud_sleep_tags (user_id, name) values
  (null, 'Ronquidos'),
  (null, 'Despertares nocturnos'),
  (null, 'Apnea'),
  (null, 'Siesta'),
  (null, 'Cansancio'),
  (null, 'Mala calidad')
on conflict do nothing;

-- ============================================================================
-- Índices de consulta.
-- ============================================================================
-- Localiza rápido la noche pendiente de completar (aviso "Completar noche").
create index if not exists idx_gessalud_sleep_logs_user_incomplete
  on public.gessalud_sleep_logs (user_id, sleep_date desc) where not is_complete;

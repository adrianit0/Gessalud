-- ============================================================================
-- script-017.sql — Módulo Gimnasio (It-19): ejercicios, rutinas y entrenamientos
-- Fecha: 2026-12-21 · Dependencias: script-009.sql (gessalud_touch_synced_at).
-- Ver ADR-010 y docs/01-specs/gimnasio.md.
--
-- No modifica scripts anteriores. Idempotente (re-ejecutable).
--
-- Tres recursos sincronizables (offline-first, ADR-007):
--   * id generado en el DISPOSITIVO (salvo la semilla global).
--   * updated_at lo pone el DISPOSITIVO (decide conflictos: gana el más reciente).
--   * synced_at lo pone un TRIGGER del servidor (cursor de descarga).
--   * Borrado lógico con deleted_at (sin política de DELETE).
--   * Función gessalud_upsert_gym_<recurso>(jsonb), security invoker (la RLS aplica).
--
-- Aplicar ANTES de desplegar gessalud-gym-exercises, gessalud-gym-routines y
-- gessalud-gym-workouts, y antes de instalar la APK de It-19.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Catálogo de ejercicios: globales (user_id null, solo lectura) + propios.
--    Grupos musculares y material: listas cerradas (iguales que en la app,
--    features/gym/catalog.ts).
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_gym_exercises (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid references auth.users (id) on delete cascade, -- null = global
  -- La app limita a 60; el margen deja sitio al sufijo " (2)" de los repetidos.
  name              text not null check (char_length(name) between 1 and 70),
  primary_muscles   text[] not null check (
    cardinality(primary_muscles) >= 1
    and primary_muscles <@ array[
      'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'lower_back',
      'glutes', 'quads', 'hamstrings', 'calves', 'adductors'
    ]::text[]
  ),
  secondary_muscles text[] not null default '{}'::text[] check (
    secondary_muscles <@ array[
      'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'lower_back',
      'glutes', 'quads', 'hamstrings', 'calves', 'adductors'
    ]::text[]
  ),
  equipment         text check (
    equipment is null
    or equipment in ('barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'other')
  ),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,
  synced_at         timestamptz not null default now()
);

-- Nombres únicos: entre los globales (idempotencia de la semilla) y entre los
-- propios vivos de cada usuario (un repetido recibe sufijo en el upsert).
create unique index if not exists idx_gessalud_gym_exercises_global_name
  on public.gessalud_gym_exercises (name) where user_id is null;
create unique index if not exists uq_gessalud_gym_exercises_own_name
  on public.gessalud_gym_exercises (user_id, lower(name))
  where user_id is not null and deleted_at is null;
create index if not exists idx_gessalud_gym_exercises_synced
  on public.gessalud_gym_exercises (synced_at);

-- ----------------------------------------------------------------------------
-- 2) Rutinas: la rutina entera (días y ejercicios) es un registro.
--    days = [{ id, name, exercises: [{ id, exerciseId, sets, reps, weightKg }] }]
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_gym_routines (
  id          uuid primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  position    int not null default 0,
  days        jsonb not null default '[]'::jsonb check (jsonb_typeof(days) = 'array'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  synced_at   timestamptz not null default now()
);

create index if not exists idx_gessalud_gym_routines_user_synced
  on public.gessalud_gym_routines (user_id, synced_at);

-- ----------------------------------------------------------------------------
-- 3) Entrenamientos realizados. Sin horas (DG-3): día + duración confirmada.
--    routine_id, day_id y activity_log_id SIN clave foránea (la rutina o el
--    registro de Deporte pueden borrarse; la sincronización no depende del orden).
--    exercises = [{ exerciseId, exerciseName, replacedExerciseId,
--                   planned: { sets, reps, weightKg }, sets: [{ weightKg, reps }] }]
-- ----------------------------------------------------------------------------
create table if not exists public.gessalud_gym_workouts (
  id               uuid primary key,
  user_id          uuid not null references auth.users (id) on delete cascade,
  routine_id       uuid,
  day_id           text,
  routine_name     text not null check (char_length(routine_name) between 1 and 60),
  day_name         text not null check (char_length(day_name) between 1 and 60),
  performed_on     date not null,
  duration_minutes int not null check (duration_minutes between 1 and 1440),
  exercises        jsonb not null default '[]'::jsonb check (jsonb_typeof(exercises) = 'array'),
  activity_log_id  uuid,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz,
  synced_at        timestamptz not null default now()
);

create index if not exists idx_gessalud_gym_workouts_user_synced
  on public.gessalud_gym_workouts (user_id, synced_at);
create index if not exists idx_gessalud_gym_workouts_user_date
  on public.gessalud_gym_workouts (user_id, performed_on desc);

-- ----------------------------------------------------------------------------
-- 4) Triggers del cursor de descarga.
-- ----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'gessalud_gym_exercises', 'gessalud_gym_routines', 'gessalud_gym_workouts'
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

-- ----------------------------------------------------------------------------
-- 5) RLS.
--    Ejercicios: lectura de globales o propios; escritura solo de propios.
--    Rutinas y entrenamientos: solo el propietario.
--    Sin políticas de DELETE: el borrado es lógico.
-- ----------------------------------------------------------------------------
alter table public.gessalud_gym_exercises enable row level security;

drop policy if exists "gessalud_gym_exercises_select_global_or_own" on public.gessalud_gym_exercises;
create policy "gessalud_gym_exercises_select_global_or_own" on public.gessalud_gym_exercises
  for select using (user_id is null or auth.uid() = user_id);

drop policy if exists "gessalud_gym_exercises_insert_own" on public.gessalud_gym_exercises;
create policy "gessalud_gym_exercises_insert_own" on public.gessalud_gym_exercises
  for insert with check (auth.uid() = user_id);

drop policy if exists "gessalud_gym_exercises_update_own" on public.gessalud_gym_exercises;
create policy "gessalud_gym_exercises_update_own" on public.gessalud_gym_exercises
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

do $$
declare
  t text;
begin
  foreach t in array array['gessalud_gym_routines', 'gessalud_gym_workouts']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%s_select_own" on public.%I', t, t);
    execute format('create policy "%s_select_own" on public.%I for select using (auth.uid() = user_id)', t, t);
    execute format('drop policy if exists "%s_insert_own" on public.%I', t, t);
    execute format('create policy "%s_insert_own" on public.%I for insert with check (auth.uid() = user_id)', t, t);
    execute format('drop policy if exists "%s_update_own" on public.%I', t, t);
    execute format('create policy "%s_update_own" on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', t, t);
  end loop;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6) Upsert de ejercicios propios (los globales no se tocan: RLS). Si el nombre
--    choca con otro ejercicio propio vivo (creado en otro dispositivo), se le
--    añade un sufijo " (2)", " (3)"… en vez de fallar, como en deportes.
-- ----------------------------------------------------------------------------
create or replace function public.gessalud_upsert_gym_exercises(items jsonb)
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
      id uuid, name text, primary_muscles jsonb, secondary_muscles jsonb, equipment text,
      created_at timestamptz, updated_at timestamptz, deleted_at timestamptz
    )
  loop
    attempt := 1;
    candidate := e.name;
    loop
      begin
        insert into public.gessalud_gym_exercises as g (
          id, user_id, name, primary_muscles, secondary_muscles, equipment, created_at,
          updated_at, deleted_at
        ) values (
          e.id, auth.uid(), candidate,
          array(select jsonb_array_elements_text(coalesce(e.primary_muscles, '[]'::jsonb))),
          array(select jsonb_array_elements_text(coalesce(e.secondary_muscles, '[]'::jsonb))),
          e.equipment, coalesce(e.created_at, now()), e.updated_at, e.deleted_at
        )
        on conflict (id) do update set
          name              = excluded.name,
          primary_muscles   = excluded.primary_muscles,
          secondary_muscles = excluded.secondary_muscles,
          equipment         = excluded.equipment,
          updated_at        = excluded.updated_at,
          deleted_at        = excluded.deleted_at
        where g.updated_at < excluded.updated_at and g.user_id = auth.uid();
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
-- 7) Upsert de rutinas.
-- ----------------------------------------------------------------------------
create or replace function public.gessalud_upsert_gym_routines(items jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  insert into public.gessalud_gym_routines as r (
    id, user_id, name, position, days, created_at, updated_at, deleted_at
  )
  select
    e.id, auth.uid(), e.name, coalesce(e.position, 0), coalesce(e.days, '[]'::jsonb),
    coalesce(e.created_at, now()), e.updated_at, e.deleted_at
  from jsonb_to_recordset(items) as e (
    id uuid, name text, position int, days jsonb, created_at timestamptz,
    updated_at timestamptz, deleted_at timestamptz
  )
  on conflict (id) do update set
    name       = excluded.name,
    position   = excluded.position,
    days       = excluded.days,
    updated_at = excluded.updated_at,
    deleted_at = excluded.deleted_at
  where r.updated_at < excluded.updated_at;
end;
$$;

-- ----------------------------------------------------------------------------
-- 8) Upsert de entrenamientos.
-- ----------------------------------------------------------------------------
create or replace function public.gessalud_upsert_gym_workouts(items jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  insert into public.gessalud_gym_workouts as w (
    id, user_id, routine_id, day_id, routine_name, day_name, performed_on, duration_minutes,
    exercises, activity_log_id, created_at, updated_at, deleted_at
  )
  select
    e.id, auth.uid(), e.routine_id, e.day_id, e.routine_name, e.day_name, e.performed_on,
    e.duration_minutes, coalesce(e.exercises, '[]'::jsonb), e.activity_log_id,
    coalesce(e.created_at, now()), e.updated_at, e.deleted_at
  from jsonb_to_recordset(items) as e (
    id uuid, routine_id uuid, day_id text, routine_name text, day_name text, performed_on date,
    duration_minutes int, exercises jsonb, activity_log_id uuid, created_at timestamptz,
    updated_at timestamptz, deleted_at timestamptz
  )
  on conflict (id) do update set
    routine_id       = excluded.routine_id,
    day_id           = excluded.day_id,
    routine_name     = excluded.routine_name,
    day_name         = excluded.day_name,
    performed_on     = excluded.performed_on,
    duration_minutes = excluded.duration_minutes,
    exercises        = excluded.exercises,
    activity_log_id  = excluded.activity_log_id,
    updated_at       = excluded.updated_at,
    deleted_at       = excluded.deleted_at
  where w.updated_at < excluded.updated_at;
end;
$$;

-- Permisos: solo usuarios autenticados.
do $$
declare
  f text;
begin
  foreach f in array array[
    'gessalud_upsert_gym_exercises', 'gessalud_upsert_gym_routines', 'gessalud_upsert_gym_workouts'
  ]
  loop
    execute format('revoke all on function public.%I(jsonb) from public, anon', f);
    execute format('grant execute on function public.%I(jsonb) to authenticated', f);
  end loop;
end;
$$;

-- ----------------------------------------------------------------------------
-- 9) Semilla global (DG-8): 63 ejercicios habituales. Genéricos, sin datos
--    personales. Idempotente por el índice único parcial de nombres globales.
-- ----------------------------------------------------------------------------
insert into public.gessalud_gym_exercises (user_id, name, primary_muscles, secondary_muscles, equipment) values
  -- Pecho
  (null, 'Press de banca con barra', '{chest}', '{triceps,shoulders}', 'barbell'),
  (null, 'Press inclinado con barra', '{chest}', '{shoulders,triceps}', 'barbell'),
  (null, 'Press de banca con mancuernas', '{chest}', '{triceps,shoulders}', 'dumbbell'),
  (null, 'Press inclinado con mancuernas', '{chest}', '{shoulders,triceps}', 'dumbbell'),
  (null, 'Aperturas con mancuernas', '{chest}', '{shoulders}', 'dumbbell'),
  (null, 'Cruce de poleas', '{chest}', '{shoulders}', 'cable'),
  (null, 'Press de pecho en máquina', '{chest}', '{triceps,shoulders}', 'machine'),
  (null, 'Contractor de pecho', '{chest}', '{}', 'machine'),
  (null, 'Flexiones', '{chest}', '{triceps,shoulders,abs}', 'bodyweight'),
  (null, 'Fondos en paralelas', '{chest,triceps}', '{shoulders}', 'bodyweight'),
  -- Espalda
  (null, 'Dominadas', '{back}', '{biceps,forearms}', 'bodyweight'),
  (null, 'Jalón al pecho', '{back}', '{biceps}', 'cable'),
  (null, 'Jalón con agarre estrecho', '{back}', '{biceps}', 'cable'),
  (null, 'Remo con barra', '{back}', '{biceps,lower_back}', 'barbell'),
  (null, 'Remo con mancuerna', '{back}', '{biceps}', 'dumbbell'),
  (null, 'Remo en polea baja', '{back}', '{biceps}', 'cable'),
  (null, 'Remo en máquina', '{back}', '{biceps}', 'machine'),
  (null, 'Pullover en polea', '{back}', '{chest}', 'cable'),
  (null, 'Peso muerto', '{hamstrings,glutes,lower_back}', '{back,quads,forearms}', 'barbell'),
  -- Hombros
  (null, 'Press militar con barra', '{shoulders}', '{triceps}', 'barbell'),
  (null, 'Press de hombros con mancuernas', '{shoulders}', '{triceps}', 'dumbbell'),
  (null, 'Press de hombros en máquina', '{shoulders}', '{triceps}', 'machine'),
  (null, 'Elevaciones laterales', '{shoulders}', '{}', 'dumbbell'),
  (null, 'Elevaciones laterales en polea', '{shoulders}', '{}', 'cable'),
  (null, 'Elevaciones frontales', '{shoulders}', '{chest}', 'dumbbell'),
  (null, 'Pájaros con mancuernas', '{shoulders}', '{back}', 'dumbbell'),
  (null, 'Face pull', '{shoulders}', '{back}', 'cable'),
  (null, 'Encogimientos con mancuernas', '{back}', '{forearms}', 'dumbbell'),
  -- Bíceps
  (null, 'Curl con barra', '{biceps}', '{forearms}', 'barbell'),
  (null, 'Curl con mancuernas', '{biceps}', '{forearms}', 'dumbbell'),
  (null, 'Curl martillo', '{biceps,forearms}', '{}', 'dumbbell'),
  (null, 'Curl en polea', '{biceps}', '{forearms}', 'cable'),
  (null, 'Curl predicador', '{biceps}', '{}', 'machine'),
  -- Tríceps
  (null, 'Extensión de tríceps en polea', '{triceps}', '{}', 'cable'),
  (null, 'Press francés', '{triceps}', '{}', 'barbell'),
  (null, 'Extensión de tríceps sobre la cabeza', '{triceps}', '{}', 'dumbbell'),
  (null, 'Press de banca con agarre estrecho', '{triceps}', '{chest,shoulders}', 'barbell'),
  (null, 'Patada de tríceps', '{triceps}', '{}', 'dumbbell'),
  -- Antebrazos
  (null, 'Curl de muñeca', '{forearms}', '{}', 'dumbbell'),
  -- Piernas y glúteos
  (null, 'Sentadilla con barra', '{quads,glutes}', '{hamstrings,lower_back,adductors}', 'barbell'),
  (null, 'Sentadilla goblet', '{quads,glutes}', '{adductors,abs}', 'dumbbell'),
  (null, 'Sentadilla hack', '{quads,glutes}', '{adductors}', 'machine'),
  (null, 'Prensa de piernas', '{quads,glutes}', '{hamstrings,adductors}', 'machine'),
  (null, 'Sentadilla búlgara', '{quads,glutes}', '{hamstrings,adductors}', 'dumbbell'),
  (null, 'Zancadas con mancuernas', '{quads,glutes}', '{hamstrings,adductors}', 'dumbbell'),
  (null, 'Extensión de cuádriceps', '{quads}', '{}', 'machine'),
  (null, 'Curl femoral tumbado', '{hamstrings}', '{calves}', 'machine'),
  (null, 'Curl femoral sentado', '{hamstrings}', '{}', 'machine'),
  (null, 'Peso muerto rumano', '{hamstrings,glutes}', '{lower_back,forearms}', 'barbell'),
  (null, 'Buenos días', '{hamstrings,lower_back}', '{glutes}', 'barbell'),
  (null, 'Hip thrust', '{glutes}', '{hamstrings,quads}', 'barbell'),
  (null, 'Patada de glúteo en polea', '{glutes}', '{hamstrings}', 'cable'),
  (null, 'Abductores en máquina', '{glutes}', '{}', 'machine'),
  (null, 'Aductores en máquina', '{adductors}', '{}', 'machine'),
  (null, 'Elevación de gemelos de pie', '{calves}', '{}', 'machine'),
  (null, 'Elevación de gemelos sentado', '{calves}', '{}', 'machine'),
  -- Abdomen y lumbares
  (null, 'Crunch abdominal', '{abs}', '{}', 'bodyweight'),
  (null, 'Crunch en polea', '{abs}', '{}', 'cable'),
  (null, 'Crunch en máquina', '{abs}', '{}', 'machine'),
  (null, 'Elevación de piernas colgado', '{abs}', '{forearms}', 'bodyweight'),
  (null, 'Rueda abdominal', '{abs}', '{shoulders,lower_back}', 'other'),
  (null, 'Giros rusos', '{abs}', '{}', 'bodyweight'),
  (null, 'Hiperextensiones lumbares', '{lower_back}', '{glutes,hamstrings}', 'bodyweight')
on conflict do nothing;

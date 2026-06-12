-- ============================================================================
-- script-001.sql — Esquema base PREEXISTENTE (referencia)
-- Fecha: 2026-06-12 · Dependencias: tablas rol y función touch_updated_at,
-- ya creadas previamente en la base de datos.
--
-- Este script documenta las tablas que ya existían antes de iniciar la
-- metodología SDD (profiles y profile_rol, usadas por las Edge Functions
-- auth-register / auth-login). NO debe re-ejecutarse sobre la base de datos
-- actual: es la referencia del estado de partida.
-- Nota: rol.id es integer (no uuid).
-- Las tablas nuevas del proyecto llevan el prefijo gessalud_ (script-002+).
-- ============================================================================

create table public.profiles (
                                 id uuid not null,
                                 username text null,
                                 avatar_url text null,
                                 name character varying null,
                                 created_at timestamp with time zone not null default now(),
                                 updated_at timestamp with time zone not null default now(),
                                 constraint profiles_pkey primary key (id),
                                 constraint profiles_id_fkey foreign KEY (id) references auth.users (id) on delete CASCADE
) TABLESPACE pg_default;

create trigger profiles_touch_updated_at BEFORE
    update on profiles for EACH row
    execute FUNCTION touch_updated_at ();

create table public.profile_rol (
                                    rol_id integer not null,
                                    user_id uuid not null,
                                    date_start date not null,
                                    date_end date null,
                                    constraint profile_rol_pkey primary key (rol_id, user_id, date_start),
                                    constraint profile_rol_rol_id_fkey foreign KEY (rol_id) references rol (id) on delete CASCADE,
                                    constraint profile_rol_user_id_fkey foreign KEY (user_id) references profiles (id) on delete CASCADE,
                                    constraint profile_rol_date_range_check check (
                                        (
                                            (date_end is null)
                                                or (date_end >= date_start)
                                            )
                                        )
) TABLESPACE pg_default;

create index IF not exists profile_rol_user_id_idx on public.profile_rol using btree (user_id) TABLESPACE pg_default;

create index IF not exists profile_rol_rol_id_idx on public.profile_rol using btree (rol_id) TABLESPACE pg_default;
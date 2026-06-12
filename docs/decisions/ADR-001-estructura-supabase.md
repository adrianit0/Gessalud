# ADR-001 — Estructura de carpetas de Supabase

- **Fecha**: 2026-06-12
- **Estado**: Aceptada

## Contexto

La especificación inicial del proyecto propone ubicar las Edge Functions en `supabase/edge-functions/` con funciones llamadas `login/` y `register/`. Sin embargo, el repositorio ya contiene funciones operativas en `supabase/functions/auth-login/` y `supabase/functions/auth-register/`, y existe un proyecto Supabase vinculado (`supabase/.temp/linked-project.json`).

## Decisión

1. **Mantener `supabase/functions/`** como ubicación de las Edge Functions: es la convención obligatoria del CLI oficial de Supabase (`supabase functions deploy` busca ahí). Mover las funciones a `edge-functions/` rompería el tooling sin aportar valor.
2. **Mantener los nombres `auth-login` y `auth-register`**: el prefijo de dominio (`auth-`) es más expresivo y se adopta como convención de nombres para futuras funciones (constitución, sección 7).
3. El código compartido irá en `supabase/functions/_shared/` (el CLI ignora carpetas con prefijo `_` al desplegar), en lugar del `shared/` propuesto.
4. Los scripts SQL sí siguen la propuesta original: `supabase/sql/script-NNN.sql`.

## Consecuencias

- Compatibilidad total con el CLI de Supabase y con el trabajo previo existente (regla: no destruir trabajo previo).
- La estructura documentada en README y constitución refleja `supabase/functions/`, no `supabase/edge-functions/`.

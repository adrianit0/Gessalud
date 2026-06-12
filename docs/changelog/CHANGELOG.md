# Changelog de Gessalud

Formato: una entrada por iteración, la más reciente arriba.

## Iteración 0 — Documentación inicial SDD (2026-06-12)

### Añadido
- `README.md` con visión, stack, estructura y estado del proyecto.
- Constitución del proyecto (`docs/00-constitution/constitucion.md`).
- Arquitectura inicial (`docs/00-constitution/arquitectura.md`).
- Requisitos iniciales con historias de usuario y criterios de aceptación por módulo (`docs/01-specs/requisitos.md`).
- Modelo de datos inicial con RLS (`docs/01-specs/modelo-de-datos.md`).
- Revisión de las Edge Functions existentes `auth-login` y `auth-register` (`docs/01-specs/revision-edge-functions.md`).
- Hoja de ruta con MVP, iteraciones, riesgos y decisiones pendientes (`docs/02-roadmap/roadmap.md`).
- Tareas de la iteración 1 (`docs/03-tasks/tareas-iteracion-01.md`).
- ADR-001: estructura de carpetas de Supabase (`docs/decisions/ADR-001-estructura-supabase.md`).
- `supabase/sql/script-001.sql`: referencia del esquema preexistente (`profiles`, `profile_rol`; no ejecutable).
- `supabase/sql/script-002.sql`: tablas nuevas con prefijo `gessalud_` (configuración de perfil, salud, hábitos y notas), RLS, seeds de catálogos e índices.

### Respetado sin cambios
- Edge Functions existentes `supabase/functions/auth-login/` y `supabase/functions/auth-register/`.
- Tablas preexistentes `profiles`, `rol` y `profile_rol` (documentadas como referencia en `script-001.sql`).

### Cambiado (misma iteración, tras revisión del usuario)
- Convención adoptada: toda tabla nueva lleva prefijo `gessalud_` (constitución §7 y §8).
- Los campos de configuración del perfil se mueven de `profiles` (preexistente, intocable) a la nueva tabla `gessalud_profile_settings`.

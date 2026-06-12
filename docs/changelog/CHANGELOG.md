# Changelog de Gessalud

Formato: una entrada por iteración, la más reciente arriba.

## Iteración 2 — Perfil + Peso/IMC + Dashboard mínimo (código cerrado 2026-06-12)

> Notas completas en `docs/04-release/it-02.md`. Quedan abiertas las verificaciones del propietario contra el backend real (V-01, T2-06 y los criterios marcados en T2-02..T2-05), arrastradas como V-02 a It-3.

### Añadido
- ADR-004: gráficas con **Recharts** (cierra DP-04 y T2-01); las pantallas la usan solo a través de envoltorios en `components/charts/` y con colores por tokens.
- Feature Perfil (T2-02): `src/features/profile/` (API con upsert sobre `gessalud_profile_settings`, esquema zod con rangos del SQL) y formulario en `/profile` (altura, peso inicial, objetivos, unidades) con carga/reintento y estado de guardado.
- Feature Peso (T2-03): `src/features/weight/` (CRUD sobre `gessalud_weight_logs`, IMC como función pura con rangos OMS sin interpretación clínica, stats de período) y `/health` real: alta rápida, historial con edición/borrado e IMC por registro (o aviso con CTA al perfil si falta la altura).
- Gráfica de evolución de peso (T2-04): `components/charts/weight-line-chart.tsx` con selector 7/30 días y delta textual del período (RAC-04).
- Dashboard mínimo (T2-05): tarjetas "Peso actual" (peso + IMC + delta) y "Último registro" enlazadas a `/health`, CTA "Registrar peso" (≤ 2 toques, CU-01) también en el estado vacío.
- Tests (T2-07): 23 tests nuevos (35 en total) — IMC con casos límite, esquemas de perfil y peso, y componente `WeightForm` con envío mockeado.

### Cambiado
- `/health`, `/` (Resumen) y `/profile` dejan los estados/avisos provisionales de It-1 y muestran datos reales.
- La pestaña "Registrar" pospuesta en It-1 (T-10) se resuelve como CTA en el dashboard; no se añade quinta pestaña.
- Dependencia nueva: `recharts` (única librería añadida en la iteración).

## Iteración 1 — Base técnica + Autenticación (cerrada 2026-06-12)

> Notas completas en `docs/04-release/it-01.md`. T-07/T-08 quedan con la verificación V-01 trasladada a It-2.

### Añadido
- ADR-002: identidad visual — tema oscuro permanente con paleta verde de salud; tokens Tailwind en `app/src/app/globals.css` y migración de las pantallas de auth.
- App Next.js 16 en `app/` (T-05) con Capacitor 8 + proyecto Android (T-06, APK debug compilado).
- Cliente Supabase, `SessionProvider`/`useSession`, `AuthGuard` y API de auth contra las Edge Functions (T-07).
- Pantallas reales de login y registro con zod y manejo de errores (T-08).
- Skill de proyecto `.claude/skills/modern-front`.
- `supabase/functions/_shared/` (`http.ts`, `supabase.ts`) y refactor de `auth-login`/`auth-register` para usarlo, redesplegadas y verificadas (T-09). Mejora de contrato acordada: body JSON malformado ahora devuelve 400 (antes 500).
- ADR-003: confirmación de email activada (cierra DP-03 y T-04).
- Shell de la app (T-10): navegación inferior de 4 pestañas, cabecera, 8 pantallas con estados vacíos; verificado en APK debug por el propietario (cierra también T-06).
- Base de testing (T-11): Vitest + Testing Library (12 tests) y tests Deno de `_shared/http.ts` (7); instrucciones en README.

### Cambiado
- Constitución §2 y arquitectura §2: de "modo claro inicialmente" a tema oscuro permanente (ADR-002); el modo oscuro deja de ser funcionalidad futura en el roadmap.
- El ADR de confirmación de email (T-04/DP-03) pasa a numerarse ADR-003.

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

# Revisión de las Edge Functions existentes

> Documento de Fase 2. Versión 0.1 (2026-06-12).
> Funciones revisadas: `supabase/functions/auth-login/index.ts` y `supabase/functions/auth-register/index.ts`.

## Resumen

Ambas funciones están bien estructuradas, escritas en TypeScript para Deno con `Deno.serve`, manejan CORS y errores correctamente, y **se respetan tal cual**: quedan integradas como la vía oficial de registro y login de la app (ver `docs/00-constitution/arquitectura.md`, sección "Flujo de autenticación"). No se duplican ni se reescriben.

## `auth-login`

**Qué hace**: recibe `POST { email, password }`, valida presencia, llama a `supabase.auth.signInWithPassword` con la anon key y devuelve la sesión completa (`data`) o error 401.

**Puntos fuertes**
- Maneja preflight `OPTIONS` y rechaza métodos distintos de `POST` (405).
- Valida y normaliza la entrada (trim del email).
- Códigos HTTP correctos (400 / 401 / 405 / 500) y errores sin filtrar detalles internos.
- Valida variables de entorno antes de crear el cliente.

**Observaciones (no bloqueantes, registradas como tareas futuras)**
- `Access-Control-Allow-Origin: *` — restringir al origen de la app antes de producción (RS-04).
- `JSON.parse` sin try específico: un body malformado se captura en el catch general y devuelve 500; sería más correcto un 400. Mejora menor.

## `auth-register`

**Qué hace**: recibe `POST { email, password, name, username, avatar_url? }`; hace `signUp` con la anon key; si hay usuario, con la **service role key** hace upsert del perfil en `profiles` y asigna el rol por defecto `Usuario` insertando en `profile_rol` (consultando `rol` por nombre). Devuelve sesión + perfil (201).

**Puntos fuertes**
- Separación correcta de clientes: anon para `signUp`, service role solo para operaciones privilegiadas.
- Normalización de campos del perfil (`normalizeProfileValue`).
- Mismo manejo robusto de CORS, métodos y errores que `auth-login`.

**Dependencias de base de datos** (preexistentes; documentadas como referencia en `script-001.sql`):
- Tabla `profiles` con columnas `id, name, username, avatar_url`.
- Tabla `rol` con columna `name` y una fila seed `'Usuario'` (sin ella, todo registro falla).
- Tabla `profile_rol` con columnas `rol_id, user_id, date_start, date_end` y clave que permita el `upsert`.

**Observaciones (no bloqueantes)**
- Si falla el upsert del perfil o la asignación de rol, el usuario ya quedó creado en Auth pero la función devuelve 400 → estado parcialmente inconsistente. Mitigación propuesta (futura, requiere ADR): mover la creación de perfil y rol a un trigger `on auth.users insert`, o hacer la función tolerante a reintentos (el upsert ya ayuda).
- Con confirmación de email activada en Supabase, `signUp` no devuelve sesión; la app debe contemplar ese caso en la UI.
- Mismo apunte de CORS `*` que en `auth-login`.

## Duplicación detectada → propuesta `_shared/`

Ambas funciones repiten: `corsHeaders`, `jsonHeaders`, `jsonResponse`, `readBody` y la creación de clientes Supabase. **Propuesta** (tarea T-09): extraer a `supabase/functions/_shared/http.ts` y `_shared/supabase.ts` sin cambiar el comportamiento externo de las funciones. Se usa el prefijo `_shared` porque el CLI de Supabase ignora carpetas que empiezan por `_` al desplegar.

## Decisión

Las funciones existentes se mantienen sin cambios en esta iteración. Las mejoras (CORS, body malformado, extracción a `_shared/`, robustez del registro) quedan como tareas documentadas y no se aplicarán sin su correspondiente nota de motivo, conforme a la regla 4 de la sección 9 de la constitución.

# Arquitectura inicial de Gessalud

> Documento de Fase 1. Complementa a `constitucion.md`.

## 1. Visión general

```txt
┌─────────────────────────────────────────────┐
│  Android (APK vía Capacitor)                │
│  ┌───────────────────────────────────────┐  │
│  │  Next.js (export estático) + React    │  │
│  │  TypeScript · Tailwind CSS            │  │
│  └───────────────┬───────────────────────┘  │
└──────────────────┼──────────────────────────┘
                   │ HTTPS
        ┌──────────┴──────────┐
        │      Supabase       │
        │  ┌───────────────┐  │
        │  │ Auth          │  │  ← sesión JWT
        │  │ Postgres + RLS│  │  ← datos de salud por user_id
        │  │ Edge Functions│  │  ← auth-login, auth-register, ...
        │  └───────────────┘  │
        └─────────────────────┘
```

## 2. Frontend (carpeta `app/`)

- **Next.js con App Router** y `output: "export"` (export estático) para que Capacitor empaquete los archivos en el APK de Android. Esto implica:
  - Sin SSR ni API routes de Next.js: toda la lógica de servidor vive en Supabase (Edge Functions y Postgres).
  - Navegación y datos 100 % en cliente contra la API de Supabase.
- **Capacitor** envuelve el export estático (`app/android/` generado, `capacitor.config.ts` en `app/`).
- **Estilos**: Tailwind CSS (mobile first nativo, bajo peso). Tema oscuro permanente con paleta azul (fondo degradado azul marino), materializada como tokens `@theme` en `globals.css` (ADR-002); ningún componente usa colores fuera de los tokens.
- **Estado y datos**: cliente `@supabase/supabase-js` en `src/lib/supabase.ts` + TanStack Query para caché, reintentos y tolerancia a conexión débil.
- **Estructura por features**: cada módulo de dominio (dashboard, food, activity, sleep, health, habits, profile) es autocontenido en `src/features/<modulo>/` con sus componentes, hooks y tipos.

## 3. Backend (Supabase)

### Autenticación
- Supabase Auth (email + contraseña) a través de las Edge Functions existentes:
  - `auth-register`: alta de usuario + creación de perfil + asignación de rol por defecto.
  - `auth-login`: inicio de sesión, devuelve la sesión (JWT).
- El cliente guarda la sesión devuelta y la usa con `supabase-js` para el resto de operaciones (CRUD directo sobre tablas con RLS).

### Acceso a datos
- **Patrón por defecto (ADR-006)**: todas las operaciones de datos pasan por **Edge Functions, una por recurso** (un recurso = un URI), diseño **REST** (la misma función solo se reutiliza para distintos métodos HTTP: `GET` listar, `POST` crear, `PUT` actualizar, `PATCH` parcial, `DELETE` borrar). Funciones `gessalud-<recurso>` (`gessalud-weight`, `gessalud-foods`, `gessalud-recipes`, `gessalud-sleep-logs`/`-tags`, `gessalud-activity-logs`/`-types`, `gessalud-habits`/`gessalud-habit-events`, `gessalud-milestones`, `gessalud-profile`). El cliente no toca PostgREST directamente; llama a `invokeRest(functionName, method, body)` (`src/lib/data-gateway.ts`). Cada función (plumbing común en `_shared/rest.ts`) **verifica el token**, despacha por método HTTP con un cliente **scopeado al token del usuario** (la RLS sigue aplicando: `auth.uid() = user_id`) y resuelve el `user_id` desde el token, nunca desde el payload.
- **Excepción — Storage**: la subida de fotos y las URLs firmadas (recetas, bucket privado `gessalud`) siguen siendo llamadas directas con el token del usuario; las políticas por usuario del bucket son el mismo modelo de seguridad y proxyar binario no aporta ventaja.
- **Service role**: solo en pasos privilegiados que deben saltar RLS (registro: perfil + rol). Las funciones de datos **no** usan service role.
- Antes (It-1..It-5 temprano) el cliente leía/escribía directo en PostgREST con RLS; ADR-006 (2026-06-14) lo sustituyó por las funciones REST por recurso.

### Base de datos
- Modelo de datos en `docs/01-specs/modelo-de-datos.md`.
- Cambios solo mediante `supabase/sql/script-NNN.sql` (ver reglas en la constitución).

## 4. Flujo de autenticación

1. **Registro**: app → `POST /functions/v1/auth-register` (email, password, name, username) → Supabase Auth `signUp` → upsert en `profiles` → rol por defecto en `profile_rol` → devuelve sesión + perfil.
2. **Login**: app → `POST /functions/v1/auth-login` (email, password) → `signInWithPassword` → devuelve sesión.
3. **Sesión**: la app inicializa `supabase-js` con la sesión (`setSession`) y este renueva el token automáticamente.
4. **Logout**: `supabase.auth.signOut()` desde el cliente (no requiere Edge Function).

## 5. Tolerancia a conexión débil

- TanStack Query con caché en memoria + persistencia ligera (localStorage / Capacitor Preferences) para los últimos datos consultados.
- Los formularios de registro de datos muestran estado de envío y reintentan ante fallo de red.
- Offline completo con cola de sincronización queda **fuera del MVP** (ver roadmap, decisión pendiente DP-02).

## 6. Seguridad

- RLS en todas las tablas de datos de usuario; políticas por operación (select/insert/update/delete).
- La service role key solo existe como secreto de Edge Functions.
- CORS: actualmente `*` en las funciones de auth; antes de producción se restringirá al origen de la app (tarea registrada).
- Validación de entrada en Edge Functions y validación de formularios en cliente (zod).

## 7. Testing (enfoque inicial)

- **Unitario**: Vitest para utilidades y lógica de features (cálculo de IMC, rachas de hábitos).
- **Componentes**: Testing Library para formularios críticos.
- **Edge Functions**: tests con `deno test` sobre la lógica extraída a `_shared/`.
- E2E (Playwright) se valorará tras el MVP.

## 8. Entornos

| Entorno | Frontend | Supabase |
|---|---|---|
| Desarrollo | `next dev` en navegador (viewport móvil) | proyecto Supabase de desarrollo o `supabase start` local |
| Pruebas Android | APK debug vía Capacitor | proyecto de desarrollo |
| Producción | APK firmado | proyecto Supabase de producción |

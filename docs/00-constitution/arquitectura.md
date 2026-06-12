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
- **Estilos**: Tailwind CSS (mobile first nativo, bajo peso). Tema oscuro permanente con paleta verde de salud, materializada como tokens `@theme` en `globals.css` (ADR-002); ningún componente usa colores fuera de los tokens.
- **Estado y datos**: cliente `@supabase/supabase-js` en `src/lib/supabase.ts` + TanStack Query para caché, reintentos y tolerancia a conexión débil.
- **Estructura por features**: cada módulo de dominio (dashboard, food, activity, sleep, health, habits, profile) es autocontenido en `src/features/<modulo>/` con sus componentes, hooks y tipos.

## 3. Backend (Supabase)

### Autenticación
- Supabase Auth (email + contraseña) a través de las Edge Functions existentes:
  - `auth-register`: alta de usuario + creación de perfil + asignación de rol por defecto.
  - `auth-login`: inicio de sesión, devuelve la sesión (JWT).
- El cliente guarda la sesión devuelta y la usa con `supabase-js` para el resto de operaciones (CRUD directo sobre tablas con RLS).

### Acceso a datos
- **Patrón por defecto**: el cliente lee y escribe directamente en Postgres vía `supabase-js`, protegido por RLS (`auth.uid() = user_id`). No se crea una Edge Function por cada CRUD.
- **Edge Functions solo cuando hace falta privilegio o lógica de servidor**: registro (necesita service role para perfil y rol), exportación de datos, borrado completo de cuenta, y futuros cálculos agregados complejos.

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

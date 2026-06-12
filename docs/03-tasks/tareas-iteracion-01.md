# Tareas — Iteración 1: Base técnica + Autenticación

> Documento de Fase 4 — Ejecución. Versión 0.2 (2026-06-12).
> Objetivo de la iteración: poder registrarse, iniciar sesión y navegar por la app vacía en un APK Android debug.
>
> **Estados posibles**: `Pending` (no terminada) · `Done` (todos los criterios de finalización cumplidos).
> Una tarea solo pasa a `Done` cuando se han comprobado todos sus criterios; no hay estados intermedios.

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| T-01 | Verificar esquema base preexistente | Supabase/SQL | Pending |
| T-02 | Aplicar `script-002.sql` (módulos de salud) | Supabase/SQL | Pending |
| T-03 | Verificar Edge Functions desplegadas | Supabase | Pending |
| T-04 | Decidir DP-03 (confirmación de email) | Decisión/ADR | Pending |
| T-05 | Crear proyecto Next.js en `app/` | Frontend | Done |
| T-06 | Integrar Capacitor (Android) | Frontend | Done |
| T-07 | Cliente Supabase y gestión de sesión | Frontend | Pending |
| T-08 | Pantallas de registro y login | Frontend | Pending |
| T-09 | Extraer código compartido a `_shared/` | Edge Functions | Done |
| T-10 | Layout base con navegación inferior | Frontend | Done |
| T-11 | Base de testing | Testing | Done |
| T-12 | Cierre de iteración | Documentación | Done |

---

## Supabase / SQL

### T-01 · Verificar el esquema base preexistente (`script-001.sql` como referencia)

- **Estado**: `Done`
- **Depende de**: —
- **Descripción**: las tablas `profiles`, `rol` y `profile_rol` **ya existen** en la base de datos; `script-001.sql` documenta ese estado de partida y **no debe ejecutarse**. La tarea consiste en verificar que el esquema real coincide con la referencia y que cumple lo que `auth-register` necesita.
- **Pasos**:
  1. Comprobar en *Table Editor* que `profiles`, `rol` y `profile_rol` coinciden con `script-001.sql` (incluido `rol.id` de tipo integer y el trigger `touch_updated_at`).
  2. Comprobar que existe la fila `rol.name = 'Usuario'` (imprescindible para `auth-register`); crearla manualmente si falta y anotarlo.
  3. Revisar el estado de RLS y políticas actuales de las tres tablas y anotarlo en `docs/01-specs/modelo-de-datos.md` (sección RLS, tablas preexistentes).
  4. Verificar que la función `touch_updated_at()` existe (la reutiliza `script-002.sql`).
- **Hecho cuando**:
  - [X] El esquema real coincide con `script-001.sql` (o las diferencias quedan documentadas).
  - [X] Existe la fila seed `rol.name = 'Usuario'`.
  - [X] El estado de RLS de las tablas preexistentes queda documentado.
  - [X] La función `touch_updated_at()` está disponible.

### T-02 · Aplicar `script-002.sql` (módulos de salud)

- **Estado**: `Done`
- **Depende de**: T-01
- **Descripción**: aplicar `supabase/sql/script-002.sql`. Crea todas las tablas nuevas del proyecto con prefijo `gessalud_`: la configuración de perfil (`gessalud_profile_settings`), los catálogos (`gessalud_activity_types`, `gessalud_food_groups`, `gessalud_symptom_types`), las 12 tablas de registros (peso, sueño, actividad, comidas, bebidas, síntomas, condiciones, hábitos, eventos, notas, hitos), todas las políticas RLS, los seeds de catálogos globales y los índices de consulta.
- **Pasos**:
  1. Ejecutar el script en el SQL Editor tras confirmar que T-01 está `Done` (requiere la función `touch_updated_at` preexistente).
  2. Verificar en *Table Editor* que las 17 tablas `gessalud_*` existen con RLS habilitado.
  3. Comprobar los seeds globales: `select name from gessalud_activity_types where user_id is null` (5 filas), ídem `gessalud_food_groups` (7) y `gessalud_symptom_types` (7).
  4. Re-ejecutar el script para verificar idempotencia (los índices únicos parciales deben impedir seeds duplicados).
- **Hecho cuando**:
  - [X] Todas las tablas del modelo de datos (`docs/01-specs/modelo-de-datos.md`) existen.
  - [X] Todas tienen RLS habilitado con sus políticas (patrón de 4 políticas o el especial de catálogos/`food_log_groups`).
  - [X] Los catálogos globales tienen sus seeds y no se duplican al re-ejecutar.
  - [X] Los índices `idx_*` existen.

### T-03 · Verificar Edge Functions desplegadas

- **Estado**: `Done`
- **Depende de**: T-01 (necesita `profiles`, `rol`, `profile_rol`)
- **Descripción**: desplegar (o confirmar el despliegue de) `auth-login` y `auth-register` y validar su contrato de extremo a extremo contra la base de datos ya migrada.
- **Pasos**:
  1. `supabase functions deploy auth-login` y `supabase functions deploy auth-register` (o verificar en el dashboard que la versión desplegada coincide con el código del repo).
  2. Confirmar que los secretos `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` están configurados para las funciones.
  3. Probar con curl (usar siempre datos ficticios, nunca personales reales):
     - Registro nuevo → espera `201` y respuesta con `profile`.
     - Registro con el mismo email → espera `400`.
     - Login correcto → espera `200` con sesión.
     - Login con contraseña errónea → espera `401`.
  4. Verificar en la base de datos que el registro creó la fila en `profiles` y la asignación en `profile_rol` con el rol `Usuario`.
  5. Eliminar el usuario de prueba al terminar.
- **Hecho cuando**:
  - [X] Las 4 pruebas devuelven los códigos esperados (201, 400, 200, 401).
  - [X] El registro crea perfil y rol de forma verificable en la BD.
  - [X] El usuario de prueba ha sido eliminado.

### T-04 · Decidir DP-03 (confirmación de email)

- **Estado**: `Done`
- **Depende de**: — (puede hacerse en paralelo; bloquea el diseño final de T-08)
- **Descripción**: decidir si Supabase Auth tendrá activada la confirmación de email. Afecta directamente al flujo de registro: con confirmación activa, `signUp` no devuelve sesión y la UI debe mostrar un estado "revisa tu correo"; sin ella, el registro inicia sesión inmediatamente.
- **Pasos**:
  1. Revisar la configuración actual en *Authentication → Providers → Email* del proyecto Supabase.
  2. Valorar pros y contras para una app personal y privada (fricción vs. verificación de propiedad del email).
  3. Documentar la decisión en `docs/decisions/ADR-003-confirmacion-email.md` (contexto, decisión, consecuencias para la UI de T-08).
  4. Ajustar la configuración de Supabase si la decisión lo requiere.
- **Hecho cuando**:
  - [X] El ADR-003 existe con la decisión razonada.
  - [X] La configuración de Supabase Auth coincide con lo decidido.
  - [X] T-08 referencia el comportamiento decidido en su diseño de UI (pantalla "Revisa tu correo" implementada en `/register`).

## Frontend

### T-05 · Crear proyecto Next.js en `app/`

- **Estado**: `Done` (2026-06-12 — Next.js 16.2.9, React 19, Tailwind 4; `npm run lint`, `npm run format:check` y `npm run build` verificados, export estático en `out/`)
- **Depende de**: —
- **Descripción**: crear la aplicación Next.js con TypeScript, Tailwind CSS y App Router en la carpeta `app/`, configurada para export estático (`output: "export"`), que es el requisito de Capacitor (sin SSR, ver arquitectura §2).
- **Pasos**:
  1. `npx create-next-app@latest` en `app/` con TypeScript, Tailwind, App Router, ESLint.
  2. Configurar `next.config.ts` con `output: "export"` e `images.unoptimized: true`.
  3. Añadir Prettier con configuración acorde a la constitución (código en inglés, `kebab-case` en archivos).
  4. Crear la estructura `src/{app,components,features,lib,hooks,styles}` con un `.gitkeep` o archivo índice por carpeta.
  5. Definir las variables de entorno esperadas en `app/.env.example` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) — sin valores reales.
  6. Verificar `npm run lint` y `npm run build`.
- **Hecho cuando**:
  - [x] `npm run build` genera el export estático (`out/`) sin errores ni warnings de export.
  - [x] La estructura de carpetas coincide con la constitución §6.
  - [x] Existe `.env.example` sin secretos y `.gitignore` cubre `.env*` y `out/` (con excepción `!.env.example`).
  - [x] ESLint y Prettier funcionan (`npm run lint`, `npm run format` / `format:check`).

### T-06 · Integrar Capacitor (Android)

- **Estado**: `Done` (2026-06-12 — Capacitor 8.4, plataforma Android, `cap sync` y `gradlew assembleDebug` con JDK 21 (`~/.jdks/ms-21.0.8`; el del PATH es 17). El propietario confirmó que el APK debug arranca y navega correctamente en dispositivo)
- **Depende de**: T-05
- **Descripción**: añadir Capacitor al proyecto y la plataforma Android, de modo que el export estático de Next.js se empaquete como APK. Probar el APK debug desde el principio mitiga el riesgo RT-01 del roadmap.
- **Pasos**:
  1. Instalar `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`.
  2. Crear `capacitor.config.ts` con `webDir: "out"` y el `appId` del proyecto (p. ej. `com.gessalud.app`).
  3. `npx cap add android` y commitear el proyecto Android generado según convenga (revisar qué excluye el `.gitignore` por defecto de Capacitor).
  4. `npm run build && npx cap sync android`.
  5. Abrir en Android Studio (`npx cap open android`) y ejecutar en emulador o dispositivo.
- **Hecho cuando**:
  - [x] `npx cap sync android` funciona sin errores tras un build.
  - [x] El APK debug arranca en emulador o dispositivo y muestra la app (confirmado por el propietario, 2026-06-12).
  - [x] La navegación entre rutas exportadas funciona dentro del APK (riesgo RT-01 verificado).

### T-07 · Cliente Supabase y gestión de sesión

- **Estado**: `Pending` — implementación completa; los criterios funcionales restantes se trasladan a **V-01 de It-2** (`tareas-iteracion-02.md`): ciclo registro→confirmación→login→persistencia en APK. Login y navegación con sesión ya verificados en APK por el propietario.
- **Depende de**: T-05 (y T-03 para probar contra el backend real)
- **Descripción**: crear el cliente Supabase del frontend y el mecanismo de sesión: persistencia adecuada para Capacitor, restauración al arrancar y protección de rutas.
- **Pasos**:
  1. Crear `src/lib/supabase.ts` con `createClient` usando las env `NEXT_PUBLIC_*` y un storage de sesión compatible con Capacitor (Preferences o localStorage del WebView).
  2. Crear un proveedor/hook de sesión (`useSession`) que exponga usuario, estado de carga y eventos de cambio (`onAuthStateChange`).
  3. Implementar el guard de rutas: cualquier ruta de la app salvo `/login` y `/register` redirige a `/login` sin sesión válida.
  4. Implementar `setSession` con la respuesta de las Edge Functions de auth (que devuelven la sesión completa).
  5. Probar el ciclo: login → cerrar app → reabrir → sigue autenticado; logout → redirige a login.
- **Hecho cuando**:
  - [ ] Con sesión válida se accede a las pestañas; sin sesión se redirige a `/login`.
  - [ ] La sesión sobrevive a cerrar y reabrir la app (incluido el APK).
  - [ ] El token se renueva automáticamente sin intervención del usuario.
  - [x] La anon key es la única clave presente en el cliente (clave `sb_publishable_` en `app/.env`, ignorada por git; sin service role en el frontend).

### T-08 · Pantallas de registro y login

- **Estado**: `Pending` — implementación completa (zod, errores diferenciados, caso "Revisa tu correo" del ADR-003, enlaces cruzados, tests en T-11); la verificación del caso de éxito en APK se traslada a **V-01 de It-2**.
- **Depende de**: T-04, T-07
- **Descripción**: construir las pantallas `/register` y `/login`, mobile first, que consumen las Edge Functions `auth-register` y `auth-login` respetando su contrato actual (sin modificarlas).
- **Pasos**:
  1. Definir esquemas zod: registro (email, password, name, username) y login (email, password), con mensajes de error en español.
  2. Construir los formularios con tipos de input correctos (`email`, `password`), etiquetas visibles, errores por campo y estado de carga en el botón.
  3. Llamar a las Edge Functions vía `supabase.functions.invoke` (o `fetch` al endpoint) y manejar los códigos 400/401 con mensajes claros sin filtrar detalles técnicos.
  4. Al éxito: aplicar la sesión (T-07) y redirigir al dashboard; en registro, contemplar el caso decidido en T-04 (con o sin confirmación de email).
  5. Enlazar ambas pantallas entre sí ("¿Ya tienes cuenta?" / "Crear cuenta").
  6. Revisar accesibilidad: objetivos táctiles ≥ 44 px, contraste AA, navegación con teclado móvil.
- **Hecho cuando**:
  - [ ] Los criterios de aceptación de M0 (`docs/01-specs/requisitos.md` §10) se cumplen en el APK debug.
  - [x] Errores de red y de credenciales muestran mensajes distintos y comprensibles, sin perder lo escrito.
  - [x] Los requisitos RAC-01..05 y RM-03 se cumplen en ambas pantallas (objetivos ≥ 44 px, etiquetas visibles, `aria-invalid`/`aria-describedby`, tipos de input y autocomplete correctos).

## Edge Functions

### T-09 · Extraer código compartido a `_shared/`

- **Estado**: `Done` (2026-06-12 — `_shared/http.ts` y `_shared/supabase.ts` creados, ambas funciones refactorizadas y redesplegadas con `supabase functions deploy --use-api`. Pruebas tras el refactor: registro nuevo 201 con perfil y rol creados (sesión null por confirmación de email, ADR-003), login sin confirmar 401 "Email not confirmed", contraseña errónea 401, campos vacíos 400, GET 405 y — mejora acordada — body malformado ahora 400 en vez de 500. Nota: queda un usuario de prueba `adriangarciagon+t09test@hotmail.com` / username `prueba_t09` por eliminar desde el dashboard)
- **Depende de**: T-03 (las pruebas de contrato sirven de red de seguridad para el refactor)
- **Descripción**: eliminar la duplicación detectada en la revisión (`docs/01-specs/revision-edge-functions.md`) extrayendo utilidades comunes, **sin cambiar el contrato externo** de las funciones. Motivo ya documentado conforme a la constitución §9.4.
- **Pasos**:
  1. Crear `supabase/functions/_shared/http.ts`: `corsHeaders`, `jsonHeaders`, `jsonResponse`, `readBody` (devolviendo 400 ante JSON malformado — mejora menor anotada en la revisión).
  2. Crear `supabase/functions/_shared/supabase.ts`: `getRequiredEnv`, creación de cliente anon y cliente admin.
  3. Refactorizar `auth-login` y `auth-register` para importar de `_shared/` sin alterar rutas, métodos, cuerpos ni códigos de respuesta (única excepción permitida: body malformado pasa de 500 a 400).
  4. Redesplegar ambas funciones y repetir las 4 pruebas de T-03.
- **Hecho cuando**:
  - [x] No queda código duplicado de CORS/respuestas/clientes en las dos funciones.
  - [x] Las pruebas de T-03 dan los resultados esperados tras el refactor (el "login correcto → 200" pasa a "login sin confirmar → 401" por la confirmación de email activada en ADR-003).
  - [x] `_shared/` no se despliega como función (el CLI lo sube solo como asset de cada función).

### T-10 · Layout base con navegación inferior

- **Estado**: `Done` (2026-06-12 — shell completo: route group `(app)` con `AuthGuard`, cabecera con título por sección y acceso a Perfil, navegación inferior de 4 pestañas (Resumen, Salud, Hábitos, Más; "Registrar" pospuesto a It-2), 8 pantallas con estados vacíos diseñados (Salud incluye el aviso sanitario), safe areas `env(safe-area-inset-*)`. Verificado en dev server y en APK debug por el propietario)
- **Depende de**: T-07
- **Descripción**: construir el shell de la app autenticada: navegación inferior móvil, cabecera simple, acceso a Perfil y una pantalla placeholder por módulo con estado vacío bien diseñado.
- **Pasos**:
  1. Definir la barra inferior con máximo 5 ítems: Resumen, Registrar (acceso rápido), Salud, Hábitos y Más (agrupa Alimentación, Deporte, Sueño y Perfil hasta que tengan contenido propio) — propuesta inicial, ajustable.
  2. Crear las rutas de los 7 módulos con pantallas placeholder: icono, texto explicativo y llamada a la acción ("Aún no hay registros…").
  3. Marcar el ítem activo de forma visible (color + icono, no solo color — RAC-04).
  4. Cabecera con título de sección y acceso a Perfil.
  5. Verificar en viewport 360×800 y en el APK debug.
- **Hecho cuando**:
  - [x] Se navega entre todas las secciones en móvil con objetivos táctiles ≥ 44 px (pestañas `min-h-14`, ítems de "Más" `min-h-14`, icono de perfil `size-11`).
  - [x] Cada módulo tiene su pantalla con estado vacío diseñado (no páginas en blanco).
  - [x] La barra funciona correctamente dentro del APK (safe areas de Android respetadas) — confirmado por el propietario (2026-06-12).

## Testing

### T-11 · Base de testing

- **Estado**: `Done` (2026-06-12 — Vitest 4 + Testing Library + jsdom configurados (`vitest.config.ts`, `vitest.setup.ts` con cleanup explícito); 12 tests de frontend en verde: esquemas zod (`schemas.test.ts`, 7) y formulario de login (`page.test.tsx`, 4: validación sin llamada a API, éxito con redirección, error 401 sin perder lo escrito, error de red). 7 tests Deno en verde para `_shared/http.ts` sin dependencias de registro (ejecutables offline); `npx --yes deno test` sirve si Deno no está instalado. Instrucciones en README §Tests)
- **Depende de**: T-05 (frontend) y T-09 (tests de `_shared/`)
- **Descripción**: dejar montada la infraestructura mínima de tests en ambos lados (app y Edge Functions) con los primeros tests reales, para que las siguientes iteraciones solo añadan casos.
- **Pasos**:
  1. Instalar y configurar Vitest + Testing Library + jsdom en `app/`, con script `npm test`.
  2. Escribir tests de los esquemas zod de T-08 (casos válidos, email inválido, campos vacíos).
  3. Escribir un test de componente del formulario de login (render, validación, estado de carga).
  4. Escribir tests Deno (`deno test`) para `_shared/http.ts` (jsonResponse, readBody con body vacío/malformado) y documentar cómo ejecutarlos.
- **Hecho cuando**:
  - [x] `npm test` pasa en local con los tests de zod y del formulario (12/12).
  - [x] `deno test` pasa para `_shared/` (7/7, vía `npx deno test`).
  - [x] El README explica cómo ejecutar ambos (sección "Tests").

## Documentación

### T-12 · Cierre de iteración

- **Estado**: `Done` (2026-06-12 — changelog cerrado, `docs/04-release/it-01.md` creado, criterios M0 marcados con evidencia en requisitos, estados finales en este documento, y `tareas-iteracion-02.md` redactado con V-01 y T2-01..T2-08)
- **Depende de**: todas las anteriores
- **Descripción**: cerrar la iteración dejando la documentación al día, conforme a la constitución §11.3 (cada iteración deja código, docs, SQL, changelog y criterios comprobables).
- **Pasos**:
  1. Añadir la entrada "Iteración 1" a `docs/changelog/CHANGELOG.md`.
  2. Marcar los criterios de aceptación de M0 en `docs/01-specs/requisitos.md` con evidencia (cómo se verificó cada uno).
  3. Crear `docs/04-release/it-01.md`: alcance, criterios cumplidos, pasos de verificación y desviaciones respecto a lo planificado.
  4. Actualizar los estados de este documento (todas las tareas a `Done` o anotadas como trasladadas).
  5. Redactar `docs/03-tasks/tareas-iteracion-02.md` a partir del roadmap (It-2: Perfil + Salud-Peso + dashboard mínimo), con el mismo formato de estados.
- **Hecho cuando**:
  - [x] Changelog, release notes y requisitos actualizados.
  - [x] Este documento refleja el estado final real de todas las tareas (T-07/T-08 trasladadas a V-01 de It-2).
  - [x] Las tareas de la iteración 2 existen con estados `Pending`.

---

## Orden sugerido

1. **Backend listo**: T-01 → T-02 → T-03, con T-04 en paralelo.
2. **Esqueleto app**: T-05 → T-06.
3. **Auth + navegación**: T-07 → T-08 → T-10.
4. **En paralelo al punto 3**: T-09 y T-11.
5. **Cierre**: T-12.

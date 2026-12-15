# Tareas — Iteración 8: Diario nutricional (fase 1 de 5)

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-12-16).
> Objetivo: usar Gessalud como **seguimiento de calorías y macros** (grasa, carbohidratos, proteína). Esta iteración entrega la base: **modelo de datos, diario por día con 5 comidas, registro rápido, navegación por fechas y nota del día**, con la capa de datos ya preparada para funcionar sin conexión (ADR-007).
>
> **Prioridad del propietario (2026-12-16)**: se **pausa** el cierre de It-7 (verificaciones T7-01..T7-08 aparcadas) y el diario se reparte en 5 iteraciones: It-8 (esta), It-9 (alimentos, comidas guardadas, recetas, recientes/favoritos, copiar/mover), It-10 (offline completo), It-11 (CSV) e It-12 (objetivos e informes).
>
> **Estados posibles**: `Pending` · `Done`.
> Recordatorio §8.7: el desarrollo no se conecta a Supabase; el propietario aplica SQL, despliega funciones y verifica contra el backend real.

## Decisiones del propietario (2026-12-16)

- **D8-1 · Tabla nueva** `gessalud_diary_entries` con **migración** de las comidas de `gessalud_food_logs` (It-7). El Diario **sustituye a `/food`**; la tarjeta de alimentación del Resumen lee del Diario.
- **D8-2 · Comidas del diario**: Desayuno (`breakfast`), Almuerzo (`lunch`), Merienda (`afternoon_snack`), Cena (`dinner`), Aperitivo (`snack`). Migración: Comida → Almuerzo; Tentempié y Otro → Aperitivo.
- **D8-3 · Offline solo para nutrición** (ADR-007). Dexie como base local; sincronización por recurso (`GET ?since` + `PUT` por lotes, gana el `updated_at` más reciente).
- **D8-4 · Objetivo provisional**: hasta la It-12 el objetivo es fijo: **2000 kcal** y macros por defecto 50 % carbohidratos / 30 % grasa / 20 % proteína (250 g / 67 g / 100 g), mostrados como "objetivo por defecto".
- **D8-5 · "Guardar también como alimento"** crea un alimento por **unidad** (`ud`, ración 1 ud) con los valores introducidos. Requiere nombre.

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| T8-01 | `script-009.sql`: `gessalud_diary_entries`, `gessalud_day_notes`, macros en `gessalud_foods`, funciones de upsert y migración de `gessalud_food_logs` | Backend (SQL) | Código listo; **aplicación del propietario** |
| T8-02 | Funciones `gessalud-diary-entries` y `gessalud-day-notes`; `serveResource` con `query`; `gessalud-foods` con macros | Backend (functions) | Código listo; **despliegue del propietario** |
| T8-03 | Capa local Dexie + cola + motor de sincronización (ADR-007) | Frontend (datos) | Done (tests) |
| T8-04 | Pantalla **Diario** (`/diary`): 5 comidas, totales, resumen del día, navegación por fechas, nota del día | Frontend | Impl. completa; verificación del propietario |
| T8-05 | Registro rápido + edición (cantidad, comida, hora) + borrar con deshacer | Frontend | Impl. completa; verificación del propietario |
| T8-06 | Navegación ("Diario" en la barra inferior), Resumen lee del Diario, retirada de `/food` | Frontend | Impl. completa; verificación del propietario |
| T8-07 | Tests | Testing | Done |
| T8-09 | Rediseño de la cabecera del Diario (referencia del propietario): tira semanal deslizable y barras de calorías/macros con exceso rayado | Frontend | Impl. completa; verificación del propietario |
| T8-08 | Verificación del propietario (backend real, RLS con dos cuentas, migración) | Verificación | Pending |

## Backend

### T8-01 · `script-009.sql`

- **Estado**: `Pending`
- **Depende de**: `script-008.sql` aplicado (la migración lee sus columnas).
- **Descripción**:
  - `gessalud_diary_entries`: `id` (UUID del dispositivo), `user_id`, `entry_date`, `meal`, `food_id`/`recipe_id` opcionales, `name`, `quantity`, `unit` (`ud`/`ml`/`gr`/`serving`), `servings`, **copia de valores** (`kcal`, `fat`, `sat_fat`, `carbs`, `sugar`, `fiber`, `protein`, `salt`), `entry_time`, `note`, `source` (`manual`/`quick`/`import_mfp`), `created_at`, `updated_at` (dispositivo), `deleted_at`, `synced_at` (trigger del servidor). RLS "solo propietario".
  - `gessalud_day_notes`: PK `(user_id, note_date)`, `note`, `updated_at`, `synced_at`. Nota vacía = sin nota.
  - `gessalud_foods`: `brand`, `serving_size`, macros por referencia (100 g/ml o 1 ud, igual que `calories_reference`) y `is_favorite`.
  - Funciones `gessalud_upsert_diary_entries(jsonb)` y `gessalud_upsert_day_notes(jsonb)` (`security invoker`, LWW).
  - Migración idempotente de `gessalud_food_logs` → `gessalud_diary_entries` (mismo `id`; `on conflict do nothing`).
- **Hecho cuando**:
  - [ ] Script revisado y **aplicado por el propietario**; las comidas de It-7 aparecen en el Diario en su fecha y comida.

### T8-02 · Edge Functions

- **Estado**: `Pending`
- **Descripción**: `gessalud-diary-entries` y `gessalud-day-notes` (`GET ?since&limit`, `PUT { items }`). `_shared/rest.ts` entrega `query` a los manejadores. `gessalud-foods` devuelve y acepta los campos nuevos (opcionales).
- **Hecho cuando**:
  - [ ] Funciones **desplegadas** (`supabase functions deploy gessalud-diary-entries`, `gessalud-day-notes`, `gessalud-foods`).

## Frontend

### T8-03 · Capa de datos local (ADR-007)

- **Estado**: `Done`
- **Descripción**: `src/features/diary/`: `local-db.ts` (Dexie por usuario: `diaryEntries`, `dayNotes`, `syncQueue`, `syncState`), `repository.ts` (escrituras locales + cola), `sync.ts` (subida por lotes, descarga paginada por cursor, LWW local), `local-data-provider.tsx` (abre la base del usuario y sincroniza al entrar).
- **Hecho cuando**:
  - [x] Escribir deja el registro en local y en la cola; sincronizar vacía la cola; una fila remota más antigua no pisa un cambio local pendiente (tests).

### T8-04 · Pantalla Diario

- **Estado**: `Pending`
- **Descripción**: `/diary` con flechas día anterior/siguiente, selector de calendario (cualquier fecha, pasada o futura) y atajo "Hoy". Resumen: **objetivo − comido = restante** y barras de grasa, carbohidratos y proteína con texto (no solo color). Las 5 comidas en orden con sus entradas y totales (kcal sin decimales, gramos con 1 decimal) y botón "+" por comida. **Nota del día**.
- **Hecho cuando**:
  - [ ] Los totales del día coinciden con la suma de sus entradas (test + verificación).
  - [ ] Se puede registrar en una fecha futura y en una pasada (verificación del propietario).

### T8-05 · Registro rápido y edición

- **Estado**: `Pending`
- **Descripción**: hoja de registro rápido: comida, **kcal (obligatorio)**, grasa, carbohidratos, proteína, nombre (opcionales), hora (opcional; por defecto la actual) y casilla "Guardar también como alimento". Edición de una entrada: valores, **cantidad** (si la entrada tiene cantidad, recalcula los valores en proporción), comida y hora. Borrar con "Deshacer" (5 s).
- **Hecho cuando**:
  - [ ] Alta, edición y borrado con deshacer funcionan y llegan al servidor (verificación del propietario).

### T8-06 · Navegación y Resumen

- **Estado**: `Pending`
- **Descripción**: "Diario" como segunda pestaña de la barra inferior; "Alimentación" (`/food`) sale de "Más" y se retira la página; la tarjeta de alimentación del Resumen muestra las kcal de hoy desde el Diario.
- **Hecho cuando**:
  - [ ] La pestaña se resalta en `/diary` y la tarjeta del Resumen lleva al Diario (verificación del propietario).

### T8-07 · Tests

- **Estado**: `Done`
- **Hecho cuando**:
  - [x] `npm test` pasa con los casos nuevos: totales y formato, esquema de registro rápido, escalado por cantidad, repositorio y sincronización con `fake-indexeddb`.

### T8-09 · Rediseño de la cabecera del Diario (2026-12-16)

- **Estado**: `Pending`
- **Descripción** (referencia visual aportada por el propietario): fecha grande arriba ("16 dic ▾", abre el calendario) con flechas de semana y "Hoy"; **tira semanal** lunes→domingo con letra del día, número y círculo con ✓ si el día tiene registros; se elige un día tocándolo y se cambia de semana **deslizando el dedo** (umbral 50 px) o con las flechas (alternativa accesible). Tarjeta de **calorías** con barra azul (`kcal`), "restantes" o "por encima"; **macros en una fila** (carbohidratos `carbs`, grasas `fat`, proteínas `protein`). El **exceso sobre el objetivo se dibuja rayado** tras el objetivo y se indica en texto ("+35,0 g de más"). Tokens nuevos documentados en ADR-002. Kcal con separador de miles (1.262).
- **Hecho cuando**:
  - [x] Tests de semana (lunes como inicio, cambio de mes/año), selección, flechas, deslizamiento y barras con exceso.
  - [ ] Revisado por el propietario en el móvil (deslizar, tocar días, calendario).

## Verificación (propietario)

### T8-08 · Verificación de It-8

- **Estado**: `Pending`
- **Pasos**:
  1. Aplicar `script-009.sql` y desplegar las tres funciones.
  2. Abrir el Diario: las comidas de It-7 aparecen migradas.
  3. Registro rápido en hoy, en mañana y en un día pasado; editar cantidad/comida/hora; borrar y deshacer.
  4. Comprobar en Supabase que las filas existen una sola vez y que `deleted_at` se rellena al borrar.
  5. Editar un alimento del catálogo: las entradas ya registradas no cambian.
  6. RLS con dos cuentas sobre `gessalud_diary_entries` y `gessalud_day_notes`.
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

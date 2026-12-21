# ADR-010 — Modelo de datos del Gimnasio y ampliación de ADR-007

- **Estado**: Aceptado (2026-12-21)
- **Decisor**: propietario (DG-1..DG-10 en `docs/01-specs/prompt-gimnasio.md`)
- **Contexto previo**: ADR-006 (una Edge Function por recurso), ADR-007 (offline-first con Dexie, LWW), cuota de 500.000 invocaciones/mes compartida, registro de Deporte que solo guarda día y duración.

## Contexto

El módulo Gimnasio (M9, It-19) necesita un catálogo de ejercicios, rutinas configurables y el resultado de cada entrenamiento. Se entrena en sitios sin cobertura, una sesión dura más de una hora y no se puede perder nada aunque se cierre la app. Al terminar, la sesión debe acabar en el Deporte que ya existe.

## Decisión

1. **Tres recursos sincronizables nuevos** (`script-017.sql`), con el patrón de ADR-007 (`id` del dispositivo, `updated_at` del dispositivo, `synced_at` por trigger, `deleted_at`, RLS de propietario, `gessalud_upsert_gym_<recurso>(jsonb)` `security invoker`):
   - `gessalud_gym_exercises` — catálogo global (`user_id` null, solo lectura, semilla de 60 ejercicios) + propios. Grupos musculares y material con listas cerradas (`check`). Un nombre propio repetido recibe sufijo ` (2)` como en deportes.
   - `gessalud_gym_routines` — la rutina entera (días y ejercicios en `days jsonb`) es **un registro**, como las comidas guardadas: se edita y se sincroniza de una vez, sin tablas hijas ni orden de subida entre ellas.
   - `gessalud_gym_workouts` — resultado de una sesión con **copias** de nombres (rutina, día, ejercicio) y lo planificado, para que cambiar o borrar una rutina nunca altere el histórico (como HU-085 en el diario). `routine_id`, `day_id` y `activity_log_id` **sin clave foránea**: la sincronización no depende del orden y la rutina o el registro de Deporte pueden desaparecer.
2. **Configuración y resultados separados**: una rutina es plantilla; un entrenamiento es un hecho. Solo dos acciones explícitas del usuario escriben en la rutina desde un entrenamiento: «Cambiar también en la rutina» al sustituir y «Actualizar la rutina con los pesos de hoy» al finalizar.
3. **Entrenamiento en curso solo en el móvil** (DG-2): tabla Dexie `activeWorkout` (registro único `current`) que no es `SyncTable` ni pasa por la cola (como `scannedProducts`). Se guarda en cada cambio; al finalizar se convierte en un `gymWorkouts` y se borra. Durante la sesión: **0 invocaciones**.
4. **Sin horas** (DG-3): el entrenamiento guarda `performed_on date` y `duration_minutes`; la hora de inicio y la de cada serie marcada viven solo en el borrador (cronómetro y duración propuesta) y se descartan al finalizar. Las tablas de Deporte no cambian.
5. **Deporte reutilizado** (DG-4, DG-5): al finalizar se crea, si el usuario quiere, **un** `gessalud_activity_logs` normal con el `ActivityForm` existente; su id queda en `activity_log_id`. Si ese registro se borra en Deporte, el entrenamiento se muestra como «no registrado» (se calcula al leer, no se escribe nada).
6. **Dexie versión 6** con `gymExercises`, `gymRoutines`, `gymWorkouts` y `activeWorkout`. `SYNC_ORDER` los coloca tras `activityLogs` (los entrenamientos apuntan a un registro de Deporte, que se sube antes en la misma pasada) y antes de `savedMeals`.
7. **Historial y «Última vez» en el móvil**, a partir de `gymWorkouts`: sin consultas al servidor, funcionan sin conexión.

## Consecuencias

- Una pasada completa pasa de 9 a 12 descargas (al abrir la app o con «Actualizar»).
- El entrenamiento en curso no se puede continuar en otro móvil y se pierde si el móvil se rompe a mitad (aceptado en DG-2).
- Dos móviles que editen la misma rutina sin conexión: gana la última edición entera (LWW por registro), no se mezclan cambios de días distintos. Aceptable para un único usuario.
- `days` y `exercises` (jsonb) solo se validan como array en SQL; los límites (series, repeticiones, peso, nombres) los aplica la app con zod.
- **Orden de despliegue**: aplicar `script-017.sql` antes de desplegar las tres funciones y antes de instalar la APK de It-19 (la pasada completa las llama al abrir; una función que falte da error de sincronización pero no pierde datos).

## Alternativas consideradas

- **Tablas normalizadas** (rutina → días → ejercicios, entrenamiento → series): más consultas SQL posibles, pero varios recursos con orden de subida, más invocaciones y conflictos parciales. No hay informes de servidor que lo justifiquen.
- **Sincronizar el borrador en cada cambio**: permitiría continuar en otro móvil, a costa de cientos de invocaciones por sesión (descartado en DG-2).
- **Guardar hora de inicio y fin**: obligaría a cambiar Deporte, que solo guarda el día (descartado en DG-3).

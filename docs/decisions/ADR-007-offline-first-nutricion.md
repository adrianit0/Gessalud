# ADR-007 — Offline-first para el dominio de nutrición (Dexie + sincronización por recurso)

- **Estado**: Aceptado (2026-12-16)
- **Decisor**: propietario
- **Contexto previo**: ADR-005 (caché de datos en cliente, solo memoria), ADR-006 (Edge Functions REST, una por recurso).

## Contexto

El propietario prioriza un **diario nutricional** (kcal, grasa, carbohidratos y proteína) que debe funcionar **sin conexión**: ver días, añadir, editar y borrar entradas, y —desde la It-10— crear alimentos, comidas guardadas y recetas. El servidor sigue siendo la **copia principal** de los datos.

Con ADR-005 la app solo guarda datos en memoria y cada lectura/escritura necesita red (ADR-006). Eso no permite registrar comidas en modo avión.

## Decisión

### 1. Alcance
Solo el **dominio de nutrición** es offline-first: diario (`gessalud_diary_entries`), notas del día (`gessalud_day_notes`), comidas guardadas (`gessalud_saved_meals`, It-9, ítems en `jsonb` para sincronizarse como un registro) y, a partir de la It-10, alimentos, recetas (sin fotos) y objetivos. **El resto de módulos** (peso, sueño, deporte, hábitos, hitos, perfil, hidratación, lista de la compra) **sigue con ADR-005**.

### 2. Base de datos local: Dexie (IndexedDB)
- La interfaz de nutrición **lee de la base local** con consultas reactivas (`useLiveQuery` de `dexie-react-hooks`), no de `useResource`.
- **Una base por usuario** (`gessalud-local-<userId>`): en un dispositivo compartido no se mezclan datos.
- Elegida frente a SQLite (`@capacitor-community/sqlite`) porque funciona igual en el WebView de Android y en el navegador (`npm run dev`), se prueba en Vitest con `fake-indexeddb` y no añade plugins nativos. La interfaz ya va empaquetada en la APK, así que no hace falta service worker (solo lo necesitaría una futura versión PWA).

### 3. Escritura: local primero + cola
1. Toda escritura va **primero a Dexie** y marca el registro en la **cola de sincronización** (`syncQueue`, tabla local, nunca en el servidor).
2. La cola guarda **qué registro está pendiente** (tabla + clave + `updatedAt`), no el contenido de la operación: al subir se envía el estado actual del registro. Varias ediciones seguidas se suben como una sola.
3. Los **IDs se generan en el dispositivo** (`crypto.randomUUID()`).
4. Los borrados son **lógicos** (`deleted_at`); "Deshacer" vuelve a poner `deleted_at = null`.

### 4. Protocolo de sincronización (respeta ADR-006: una función por recurso)
Cada recurso sincronizable expone en su propia Edge Function:
- **`GET ?since=<cursor>&limit=<n>`**: devuelve las filas (incluidas las borradas) con `synced_at > since`, ordenadas por `synced_at`. El cliente pide páginas hasta recibir menos de `limit`.
- **`PUT { items: [...] }`**: alta/edición/borrado lógico **por lotes e idempotente** mediante una función SQL `gessalud_upsert_<recurso>(jsonb)` (`security invoker`, la RLS aplica; `user_id` sale de `auth.uid()`).

No se usan `POST`/`DELETE` en estos recursos: el `PUT` idempotente con IDs del cliente cubre alta, edición y borrado, y permite reintentar sin duplicar.

### 5. Conflictos: gana la modificación más reciente (LWW)
Cada fila lleva **dos marcas de tiempo**:
- **`updated_at`**: la pone **el dispositivo** al modificar. Decide los conflictos: el servidor solo sobrescribe si la entrante es más reciente (`on conflict (id) do update ... where actual.updated_at < entrante.updated_at`).
- **`synced_at`**: la pone **un trigger del servidor** (`clock_timestamp()`) en cada escritura. Es el **cursor de descarga**: así un reloj de móvil desfasado nunca hace que se salten cambios al descargar.

En local, una fila descargada solo sustituye a la local si **no hay cambio pendiente** con `updatedAt` más reciente.

### 6. Cuándo se sincroniza
- It-8: tras cada escritura, al abrir la app y con el botón "Actualizar" de la cabecera. Si no hay red, los cambios quedan en la cola y se reintentan en la siguiente ocasión.
- It-10: detección de conexión (`@capacitor/network`), reintento automático al volver la red, indicador "Sin conexión · N cambios pendientes" / "Sincronizado" (desde 2026-12-16 sin barra visible: el botón Actualizar de la cabecera se pone verde y gira mientras sincroniza) y apertura de la app sin red con la sesión guardada.

## Consecuencias

- **Excepción a ADR-005** para nutrición: esas pantallas no usan `useResource`; la "caché" es Dexie y persiste entre sesiones.
- **ADR-006 se mantiene**: el cliente sigue sin acceder a PostgREST; solo cambia el contrato de los recursos sincronizables (`GET ?since` + `PUT` por lotes). `serveResource` pasa a entregar los parámetros de la URL (`query`) a los manejadores, sin afectar a las funciones existentes.
- Las **fotos de receta** (Storage) necesitan conexión; la receta se puede crear sin red y la foto se sube cuando haya conexión (It-10).
- Al cerrar sesión la base local del usuario se conserva (para volver a entrar sin red); el borrado de cuenta (It-15) la eliminará.

## Alternativas consideradas

- **SQLite nativo**: más robusto ante limpiezas de almacenamiento, pero rompe el desarrollo en navegador y obliga a mantener dos implementaciones.
- **Una función `gessalud-sync` única**: más sencilla en red, pero viola ADR-006 (una función por recurso).
- **Cola de operaciones (log de comandos)**: más fiel al orden, pero más compleja; con LWW por registro basta para un único usuario con pocos dispositivos.

## Ampliación It-10 (2026-12-16): modo sin conexión completo

Decisiones detalladas en `docs/03-tasks/tareas-iteracion-10.md` (D10-1..D10-9):

- **Más tablas locales**: alimentos, recetas (documento con ingredientes y pasos), valoraciones de recetas, tipos y registros de deporte (`script-012.sql`). Recetas, tipos y registros de deporte pasan a **borrado lógico**. El trigger que ponía `updated_at` en recetas se retira: ahora lo pone el dispositivo.
- **Orden de subida** por dependencias: alimentos → fotos pendientes → recetas → valoraciones → tipos de deporte → deporte → comidas guardadas → diario → notas; luego se descarga cada recurso.
- **Nombres repetidos** (alimentos y deportes propios creados en dos dispositivos): el servidor añade un sufijo `(2)`… en vez de rechazar.
- **Rechazos**: un lote que falla por algo que no es la red se reintenta registro a registro; los que siguen fallando salen de la cola como *sync issues* (se conservan en el dispositivo y se reintentan si se vuelven a editar).
- **Fotos**: se guardan en Dexie (`pendingUploads`) con su ruta definitiva de Storage y se suben antes que las recetas; se ven desde la copia local mientras tanto.
- **Conexión**: `@capacitor/network` (eventos del navegador como respaldo). Se sincroniza al volver la red, al volver a la app, tras cada cambio y cada 60 s si hay pendientes. Sin red no se intenta.
- **Indicador** global bajo la cabecera y **entrada sin red** con el último usuario conocido cuando el token ha caducado (`session-provider.tsx`).
- Las funciones `gessalud-foods`, `gessalud-recipes`, `gessalud-recipe-ratings`, `gessalud-activity-types` y `gessalud-activity-logs` pasan a `GET ?since` + `PUT { items }` (helper `_shared/sync-resource.ts`); se retiran sus `POST`/`PATCH`/`DELETE`.

## Ampliación It-12 (2026-12-16): objetivos

- **Nuevo recurso** `nutritionGoals` (tabla local `nutritionGoals`, versión 4 de Dexie; función `gessalud-nutrition-goals`; `script-014.sql`): **un registro por usuario** con id local fijo `goals` (en el servidor la clave es `user_id`). Va el último en el orden de subida (no depende de nada ni nada depende de él). LWW como el resto.
- Los **informes** no son un recurso: se calculan en el dispositivo a partir de las tablas locales, así que funcionan sin conexión.

## Ampliación It-12 (2026-12-16): sincronización económica

Cada petición es una invocación de Edge Function, y el plan gratuito de Supabase (500.000 al mes) se comparte con otras apps del mismo proyecto. Una pasada completa son 9 descargas (una por recurso), y antes se lanzaba al volver a la app (cambio de pestaña o de foco), tras cada cambio y cada minuto. Sustituye a lo que dicen la sección 6 y la ampliación It-10 sobre *cuándo* se sincroniza:

- **Subida** (`requestSync`): tras cada cambio, al volver la red y cada 5 min mientras haya pendientes. Solo llama a los recursos con cambios; si no hay ninguno, no hace ninguna petición.
- **Pasada completa** (subida + descarga de todo, `refresh`; 9 descargas): **al abrir la app** (una vez por arranque) y con el botón **"Actualizar"** de la cabecera.
- **Volver a la app** (cambio de pestaña, foco, volver del segundo plano en Android) **no sincroniza nada**. Lo cambiado en otro dispositivo aparece al abrir la app de nuevo o al pulsar "Actualizar".
- En los módulos online (ADR-005), varios componentes que leen el mismo recurso a la vez comparten **una sola petición** (antes, p. ej., la página de agua y su contador pedían cada uno lo suyo).

## Ampliación It-16 (2026-12-17): histórico del escáner

- Versión 5 de Dexie: tabla **`scannedProducts`** (clave = código de barras) con el histórico de productos escaneados. **No es un recurso sincronizable** (no está en `SyncTable` ni pasa por la cola): vive solo en el móvil por decisión del propietario (ADR-009, D16-1).
- `gessalud_foods` gana `barcode` y viaja con la sincronización normal de alimentos (`script-016.sql`).

## Ampliación It-19 (2026-12-21): gimnasio

Detalle en ADR-010. Versión 6 de Dexie con tres recursos sincronizables nuevos (`gymExercises`, `gymRoutines`, `gymWorkouts`, tras `activityLogs` en el orden) y la tabla solo local `activeWorkout` (entrenamiento en curso, fuera de la cola). La pasada completa pasa de 9 a 12 descargas.

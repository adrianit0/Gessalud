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
- It-10: detección de conexión (`@capacitor/network`), reintento automático al volver la red, indicador "Sin conexión · N cambios pendientes" / "Sincronizado" y apertura de la app sin red con la sesión guardada.

## Consecuencias

- **Excepción a ADR-005** para nutrición: esas pantallas no usan `useResource`; la "caché" es Dexie y persiste entre sesiones.
- **ADR-006 se mantiene**: el cliente sigue sin acceder a PostgREST; solo cambia el contrato de los recursos sincronizables (`GET ?since` + `PUT` por lotes). `serveResource` pasa a entregar los parámetros de la URL (`query`) a los manejadores, sin afectar a las funciones existentes.
- Las **fotos de receta** (Storage) necesitan conexión; la receta se puede crear sin red y la foto se sube cuando haya conexión (It-10).
- Al cerrar sesión la base local del usuario se conserva (para volver a entrar sin red); el borrado de cuenta (It-14) la eliminará.

## Alternativas consideradas

- **SQLite nativo**: más robusto ante limpiezas de almacenamiento, pero rompe el desarrollo en navegador y obliga a mantener dos implementaciones.
- **Una función `gessalud-sync` única**: más sencilla en red, pero viola ADR-006 (una función por recurso).
- **Cola de operaciones (log de comandos)**: más fiel al orden, pero más compleja; con LWW por registro basta para un único usuario con pocos dispositivos.

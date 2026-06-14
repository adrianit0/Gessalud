# Tareas — Iteración 6: Lista de la compra

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-06-13).
> Objetivo de la iteración: **Lista de la compra** (HU-024). Desde una receta, el botón **"Enviar a comprar"** vuelca todos sus ingredientes y cantidades a la lista. En la lista se puede **eliminar** un ingrediente (arrastrar a la derecha), **modificar la cantidad** (arrastrar a la izquierda) y **marcar como comprado** (pulsar el check → se muestra tachado y en gris). El botón **"Compra completa"** archiva los ingredientes comprados (tachados) y mantiene los no comprados. Segundo bloque del dominio de Alimentación (módulo M2).
>
> **Estados posibles**: `Pending` · `Done` (todos los criterios comprobados; sin estados intermedios).
> Recordatorio §8.7: el desarrollo no se conecta a Supabase; toda verificación contra el backend real la ejecuta el propietario.
>
> **Depende de It-5**: alimentos (`gessalud_foods`) y recetas/ingredientes/pasos (`gessalud_recipes`, `gessalud_recipe_ingredients`, `gessalud_recipe_steps`) ya cerrados.
> **SQL**: requiere **`script-006.sql`** (lo aplica el propietario): `gessalud_shopping_items`, con RLS. (El `script-006.sql` corresponde al rediseño del recetario de It-5, no a esta iteración.)
>
> **Convención de datos (ADR-005)**: la lista usa la caché compartida (`useResource` + `useRegisterPageRefresh`); las acciones (añadir, eliminar, editar cantidad, marcar comprado, archivar) actualizan la caché con `setData` sin recargar.

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| V-06 | Verificaciones arrastradas de It-5 (alimentos, recetas, ingredientes, RLS) | Verificación | Pending (propietario) |
| T6-01 | `script-006.sql`: `gessalud_shopping_items` (RLS, índices) + Edge Function `gessalud-shopping` | Backend (SQL) | Pending (impl. completa; aplicación/despliegue del propietario) |
| T6-02 | "Enviar a comprar": volcar los ingredientes y cantidades de una receta a la lista (con fusión) | Frontend | Pending (impl. completa; verificación del propietario) |
| T6-03 | Página `/shopping`: lista con botones (editar cantidad, eliminar) y check de comprado (tachado/gris/texto) | Frontend | Pending (impl. completa; verificación del propietario) |
| T6-04 | "Compra completa": archivar los comprados y mantener los no comprados | Frontend | Pending (impl. completa; verificación del propietario) |
| T6-05 | Tests (esquemas, lógica de archivado/estado, volcado desde receta) | Testing | Done |
| T6-06 | Verificación RLS con dos cuentas (ítems de compra) | Verificación | Pending (propietario) |
| T6-07 | Cierre de iteración | Documentación | Pending |

---

## Verificación (propietario)

### V-06 · Verificaciones arrastradas de It-5

- **Estado**: `Pending`
- **Depende de**: —
- **Descripción**: verificación del propietario del código de It-5 (`script-004.sql` aplicado): catálogo de alimentos, recetas con ingredientes y RLS con dos cuentas.
- **Hecho cuando**:
  - [ ] Todo verificado; resultados anotados en `tareas-iteracion-05.md` e It-5 cerrada.

## Backend (SQL)

### T6-01 · `script-006.sql`: ítems de la lista de la compra

- **Estado**: `Pending`
- **Depende de**: —
- **Descripción**: preparar `supabase/sql/script-005.sql` (numerado; idempotente) con `gessalud_shopping_items`: `user_id`, `food_id` (FK `gessalud_foods`) y/o `name` (instantánea del nombre), `quantity numeric`, `unit text check (unit in ('ud','gr','ml'))`, `is_bought boolean default false`, `archived_at timestamptz` (nullable), `created_at`. RLS "solo propietario". Índice por `user_id` + estado para listar lo activo (no archivado).
- **Hecho cuando**:
  - [ ] `script-006.sql` revisado y **aplicado por el propietario**.

## Frontend

### T6-02 · "Enviar a comprar" desde una receta

- **Estado**: `Pending`
- **Depende de**: T6-01
- **Descripción**: en `/recipes`, botón **"Enviar a comprar"** que inserta en la lista un ítem por cada ingrediente de la receta con su cantidad y unidad. **Decisión del propietario (2026-06-14): fusionar cantidades** — si el alimento ya está en la lista activa con la misma unidad, se **suma** a la línea existente en vez de duplicar.
- **Hecho cuando**:
  - [ ] "Enviar a comprar" añade todos los ingredientes con sus cantidades (verificación del propietario); checks de calidad limpios.

### T6-03 · Página `/shopping` con gestos

- **Estado**: `Pending`
- **Depende de**: T6-01
- **Descripción**: crear `src/features/shopping/` y la página `/shopping` (entrada en "Más"): lista de ítems activos con:
  - **Arrastrar a la derecha** → eliminar el ítem.
  - **Arrastrar a la izquierda** → editar la cantidad.
  - **Pulsar el check** → marcar comprado: el ítem se muestra **tachado y en gris** (con apoyo textual/estado, no solo color — RAC-04).
  - **Decisión del propietario (2026-06-14): botones primero, swipe después.** Se implementan las acciones con **botones accesibles** (editar cantidad, eliminar, check de comprado) cumpliendo objetivos táctiles (RAC-01); el **swipe** (derecha = eliminar, izquierda = editar) queda como mejora posterior sobre esos mismos handlers.
- **Hecho cuando**:
  - [ ] Eliminar, editar cantidad y marcar/desmarcar comprado funcionan contra el backend real, por gesto y por alternativa accesible (verificación del propietario).

### T6-04 · "Compra completa": archivar comprados

- **Estado**: `Pending`
- **Depende de**: T6-03
- **Descripción**: botón **"Compra completa"** que archiva (marca `archived_at`) todos los ítems comprados (tachados) y mantiene en la lista los no comprados. Los archivados dejan de mostrarse en la lista activa.
- **Hecho cuando**:
  - [ ] Tras "Compra completa": los comprados se archivan y los no comprados permanecen (verificación del propietario); checks de calidad limpios.

## Testing

### T6-05 · Tests de la lista de la compra

- **Estado**: `Pending`
- **Depende de**: T6-02..T6-04
- **Descripción**: tests del esquema (cantidad > 0, unidad válida), de la lógica pura de archivado ("compra completa" deja solo los no comprados), del volcado de ingredientes desde una receta y de componente con la API mockeada.
- **Hecho cuando**:
  - [ ] `npm test` pasa con los casos nuevos.

## Verificación (propietario)

### T6-06 · Verificación RLS con dos cuentas

- **Estado**: `Pending`
- **Depende de**: T6-02..T6-04
- **Descripción**: con dos cuentas, ninguna ve los ítems de la lista de la otra.
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

## Documentación

### T6-07 · Cierre de iteración

- **Estado**: `Pending`
- **Depende de**: todas las anteriores
- **Descripción**: changelog, `docs/04-release/it-06.md`, HU-024 (lista de la compra) marcada con evidencia en `requisitos.md`, estados finales aquí y confirmación del plan de It-7 (Alimentación + Hidratación).
- **Hecho cuando**:
  - [ ] Los documentos actualizados y los criterios marcados con evidencia.

---

## Orden sugerido

1. **V-06** cuanto antes (cierra It-5).
2. **T6-01** (script SQL) para que el propietario lo aplique; en paralelo el frontend.
3. **T6-03 → T6-04**; **T6-02** (integración con receta) cuando la lista exista; **T6-05** en paralelo.
4. **T6-06** cuando haya CRUD real; **T6-07** al cierre.

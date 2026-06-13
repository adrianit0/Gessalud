# Tareas — Iteración 5: Alimentos + Recetario

> Documento de Fase 4 — Ejecución. Versión 0.2 (2026-06-13).
> Objetivo de la iteración: crear el **catálogo de alimentos reutilizable** (`gessalud_foods`, HU-023 base) y el **Recetario** (HU-023): crear recetas con ingredientes, donde cada ingrediente es un **alimento** (elegido o creado) con una **cantidad** y una **unidad** (Unidad `ud` / Peso `gr` / Líquido `ml`). Primer bloque del dominio de Alimentación (módulo M2), que se reparte en tres iteraciones (It-5 Alimentos + Recetario · It-6 Lista de la compra · It-7 Alimentación + Hidratación).
>
> **Estados posibles**: `Pending` · `Done` (todos los criterios comprobados; sin estados intermedios).
> Recordatorio §8.7: el desarrollo no se conecta a Supabase; toda verificación contra el backend real la ejecuta el propietario.
>
> **Decisiones de alcance (propietario, 2026-06-13)**:
> - El dominio de Alimentación crece a 4 submódulos (Alimentación, Recetario, Lista de la compra, Hidratación) y se reparte en **3 iteraciones** (It-5..It-7).
> - El **alimento** es un catálogo nuevo (`gessalud_foods`, global + propio), entidad reutilizable en ingredientes, recetas y (en It-7) comidas. Los "grupos de alimentos" (`gessalud_food_groups`, HU-022) **se aparcan**.
> - El azúcar líquido / bebidas (HU-021, `gessalud_drink_logs`) **se aparca**: la hidratación de It-7 será solo agua.
>
> **SQL**: requiere **`script-004.sql`** (lo aplica el propietario): `gessalud_foods`, `gessalud_recipes`, `gessalud_recipe_ingredients`, con RLS. Se prepara durante la iteración y no se toca Supabase desde el desarrollo.
>
> **Convención de datos (ADR-005)**: las páginas usan la caché compartida (`useResource` + `useRegisterPageRefresh`); no se hace `fetch` en `useEffect` propio. Cada recurso nuevo se añade como descriptor en `src/features/shared/resources.ts`, las mutaciones actualizan la caché con `setData`, y la página queda cubierta por el botón "Actualizar" de la cabecera.

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| V-05 | Verificaciones arrastradas de It-4 (sueño, deporte, dashboard "Completar noche", RLS) y V-03 si sigue pendiente | Verificación | Pending |
| T5-01 | `script-004.sql`: `gessalud_foods` + `gessalud_recipes` + `gessalud_recipe_ingredients` (RLS, índices) | Backend (SQL) | Pending |
| T5-02 | Catálogo de alimentos: CRUD de `gessalud_foods` (global + propio) y selector reutilizable con alta de alimento nuevo | Frontend | Pending |
| T5-03 | Recetario: CRUD de recetas con ingredientes (alimento + cantidad + unidad ud/gr/ml), página `/recipes` | Frontend | Pending |
| T5-04 | Tests (esquemas de alimento/receta/ingrediente, unidades y cantidades, componente de formulario) | Testing | Pending |
| T5-05 | Verificación RLS con dos cuentas (alimentos propios, recetas, ingredientes) | Verificación | Pending |
| T5-06 | Cierre de iteración | Documentación | Pending |

---

## Verificación (propietario)

### V-05 · Verificaciones arrastradas de It-4

- **Estado**: `Pending`
- **Depende de**: —
- **Descripción**: verificaciones del propietario contra el backend real del código cerrado en It-4 (`script-003.sql` ya aplicado): flujo de dos fases de sueño, deporte, aviso "Completar noche" del dashboard y RLS (T4-07). Si V-03 (cierre del MVP It-0..It-3) sigue pendiente, completarla también.
- **Hecho cuando**:
  - [ ] Todo verificado; resultados anotados en `tareas-iteracion-04.md`, criterios M1/M3/M4 actualizados en `requisitos.md` y, si procede, It-4 cerrada (T4-08) y MVP cerrado (V-03).

## Backend (SQL)

### T5-01 · `script-004.sql`: alimentos, recetas e ingredientes

- **Estado**: `Pending`
- **Depende de**: —
- **Descripción**: preparar `supabase/sql/script-004.sql` (numerado; no toca scripts anteriores; idempotente) con:
  - `gessalud_foods` — catálogo de alimentos (global + propio, patrón de catálogo: `user_id` nullable, `name`, `unique (user_id, name)`); seed global genérico opcional.
  - `gessalud_recipes` — recetas del usuario (`user_id`, `name`, `description` opcional, `servings` opcional).
  - `gessalud_recipe_ingredients` — ingredientes de receta: `recipe_id` (FK), `food_id` (FK `gessalud_foods`), `quantity numeric`, `unit text check (unit in ('ud','gr','ml'))`.
  - RLS: catálogo de alimentos con lectura global o propia y escritura propia; recetas "solo propietario"; ingredientes con acceso derivado de la propiedad de la receta (patrón de `gessalud_food_log_groups`). Índices habituales.
- **Hecho cuando**:
  - [ ] `script-004.sql` revisado y **aplicado por el propietario**; tablas y políticas creadas.

## Frontend

### T5-02 · Catálogo de alimentos

- **Estado**: `Pending`
- **Depende de**: T5-01
- **Descripción**: crear `src/features/foods/` sobre `gessalud_foods` (API CRUD + esquema zod). Selector de alimento reutilizable (global + propio) con **alta de alimento nuevo en línea**, replicando el patrón de los tipos de actividad y las etiquetas de sueño. Se usará en los ingredientes (T5-03) y, más adelante, en Alimentación (It-7).
- **Hecho cuando**:
  - [ ] Listado, alta de alimento propio y selección funcionan contra el backend real (verificación del propietario).
  - [ ] El catálogo muestra los alimentos globales (si hay seed) y los propios; checks de calidad limpios (lint, tsc, prettier, build).

### T5-03 · Recetario: recetas con ingredientes

- **Estado**: `Pending`
- **Depende de**: T5-01, T5-02
- **Descripción**: crear `src/features/recipes/` sobre `gessalud_recipes` y `gessalud_recipe_ingredients`. Página real `/recipes` (entrada en "Más"): listado de recetas, alta/edición/borrado, y gestión de **ingredientes** por receta — cada ingrediente = alimento (elegido del catálogo o creado al vuelo) + **cantidad** + **unidad** (`ud`/`gr`/`ml`, RM-03 con input numérico). El botón **"Enviar a comprar"** se implementa en It-6 (Lista de la compra); aquí se deja preparado el punto de entrada.
- **Hecho cuando**:
  - [ ] Alta, edición, borrado e historial de recetas funcionan contra el backend real, incluido añadir/quitar ingredientes con su cantidad y unidad (verificación del propietario).
  - [ ] Un mismo alimento es reutilizable en varias recetas; formulario completable con campos mínimos (CU-01); checks de calidad limpios.

## Testing

### T5-04 · Tests de alimentos y recetas

- **Estado**: `Pending`
- **Depende de**: T5-02, T5-03
- **Descripción**: tests de los esquemas zod (alimento, receta, ingrediente con unidad válida y cantidad > 0), de la lógica de cantidades/unidades y de componente de un formulario (alimento o ingrediente) con la API mockeada.
- **Hecho cuando**:
  - [ ] `npm test` pasa con los casos nuevos.

## Verificación (propietario)

### T5-05 · Verificación RLS con dos cuentas

- **Estado**: `Pending`
- **Depende de**: T5-02, T5-03
- **Descripción**: con dos cuentas, ninguna ve las recetas de la otra; los alimentos propios de una no aparecen en la otra y los globales aparecen en ambas; los ingredientes respetan la propiedad de su receta.
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

## Documentación

### T5-06 · Cierre de iteración

- **Estado**: `Pending`
- **Depende de**: todas las anteriores
- **Descripción**: changelog, `docs/04-release/it-05.md`, HU-023 (recetario) marcada con evidencia en `requisitos.md`, estados finales aquí y confirmación del plan de It-6 (Lista de la compra).
- **Hecho cuando**:
  - [ ] Los documentos actualizados y los criterios marcados con evidencia.

---

## Orden sugerido

1. **V-05** cuanto antes (cierra It-4).
2. **T5-01** (script SQL) lo antes posible para que el propietario lo aplique; en paralelo se desarrolla el frontend contra ese esquema.
3. **T5-02 → T5-03**; **T5-04** en paralelo con el desarrollo.
4. **T5-05** cuando haya CRUD real; **T5-06** al cierre.

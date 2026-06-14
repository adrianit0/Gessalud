# Tareas — Iteración 5: Alimentos + Recetario

> **Iteración cerrada (2026-06-14)**: backend aplicado/desplegado y **verificado** (incluida RLS/Storage con dos cuentas). Incluye el rediseño del recetario (wizard, pasos con foto, visor/cocina y valoraciones).
> Documento de Fase 4 — Ejecución. Versión 0.4 (2026-06-14).
> Objetivo: **catálogo de alimentos** reutilizable (con tipo de medición y calorías de referencia) y **Recetario** completo (recetas con info rica, foto, ingredientes con cantidad decimal, calorías autocalculadas y **borradores**). Primer bloque del dominio de Alimentación (M2), repartido en It-5 (alimentos + recetario) · It-6 (lista de la compra) · It-7 (alimentación + hidratación).
>
> **Estados posibles**: `Pending` · `Done` (todos los criterios comprobados; sin estados intermedios).
> Recordatorio §8.7: el desarrollo no se conecta a Supabase; toda verificación contra el backend real la ejecuta el propietario.
>
> **SQL**: requiere **`script-004.sql`** (lo aplica el propietario): `gessalud_foods`, `gessalud_recipes`, `gessalud_recipe_ingredients`, con RLS, y las **políticas de Storage del bucket `gessalud`** (fotos de receta).
> **Convención de datos (ADR-005)**: páginas con `useResource` + `useRegisterPageRefresh`; nada de `fetch` en `useEffect`; recursos nuevos como descriptores en `resources.ts`; mutaciones con `setData`.

## Decisiones del propietario (2026-06-13)

- **Alimento** (`gessalud_foods`, catálogo **creado vacío**, sin seed): `name`, **tipo de medición** (`ud` / `ml` / `gr`) y **calorías de referencia** por unidad / 100 ml / 100 gr (según el tipo). Las calorías son **opcionales**: un check **"Se pondrá más tarde"** permite guardarlo sin ellas y lo deja marcado. Un alimento **sin calorías** se muestra en **amarillo con aviso `(!)`** al final; al editarlo y añadir las calorías, el aviso desaparece.
- **Edición restringida del alimento**: una vez creado, **solo se pueden editar el `name` y las calorías**. El **tipo de medición es inmutable** (cambiarlo invalidaría las cantidades de las recetas que ya lo usan). Se aplica en la UI (campo de unidad bloqueado al editar).
- **Borrado lógico del alimento** (`deleted_at`): borrar un alimento **no lo elimina**; deja de aparecer en el catálogo y en los selectores, pero **las recetas que ya lo contienen lo siguen mostrando** (se resuelve su nombre aunque esté borrado).
- **Receta** (`gessalud_recipes`): toda la información posible — `name`, `description`, `servings` (raciones), `instructions` (pasos), `prep_minutes` (opcional) y **foto** (bucket `gessalud`, **privado**, URLs firmadas, ruta por usuario). Las **calorías se autocalculan** sumando las de los ingredientes y se muestran **por ración** (total ÷ `servings`; si no hay raciones, se toma 1). Si algún ingrediente no tiene calorías, el total queda desconocido y se muestra en **amarillo con aviso `(!)`** al final.
- **Ingrediente** (`gessalud_recipe_ingredients`): **alimento** (elegido o creado al vuelo) + **cantidad con decimales**. La **unidad la hereda del alimento** (su tipo de medición); no se elige aparte.
- **Borradores**: una receta puede guardarse como **borrador** (siempre disponible) o **definitiva** (solo si están los campos obligatorios). Un borrador se muestra en **rojo con aviso `(!!)`** — **prioridad mayor** que el aviso amarillo de calorías, porque la receta no está terminada. Las recetas en borrador **no aparecen en Alimentación** (It-7) al registrar lo que has comido.
- **Salida sin guardar**: si estás creando/editando una receta e intentas cambiar de sección, aparece un **popup**: "Si sales perderás la información de la receta" con dos opciones — **No salir** / **Guardar como borrador**.
- **Navegación ("Más")**: nuevas entradas **"Recetas"** (debajo de "Alimentación") y **"Catálogo de alimentos"** (debajo de "Recetas"). El alta de alimento al vuelo desde la receta se mantiene además del catálogo propio.

### Prioridad de avisos (de mayor a menor)
1. **`(!!)` rojo** — receta en borrador (sin finalizar).
2. **`(!)` amarillo** — faltan calorías (alimento sin calorías, o total de receta desconocido).

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| V-05 | Verificaciones arrastradas de It-4 (sueño, deporte, dashboard, RLS) y V-03 si sigue pendiente | Verificación | Done |
| T5-01 | `script-004.sql`: `gessalud_foods` + `gessalud_recipes` + `gessalud_recipe_ingredients` + políticas de Storage (bucket `gessalud`), con RLS. **Rediseño del recetario**: `script-005.sql` (pasos con foto) y `script-007.sql` (valoraciones); funciones `gessalud-foods`/`-recipes`/`-recipe-ratings` | Backend (SQL) | **Aplicado/desplegado (2026-06-14)**; queda verificación funcional/RLS (T5-07) |
| T5-02 | Catálogo de alimentos (`/foods`): CRUD con tipo de medición y calorías (+ check "Se pondrá más tarde"); aviso `(!)`; selector reutilizable con alta al vuelo | Frontend | Done |
| T5-03 | Recetario (`/recipes`): CRUD con info completa + foto + ingredientes (cantidad decimal, unidad heredada) + calorías autocalculadas (aviso `(!)`) | Frontend | Done |
| T5-04 | Borradores y guardado: borrador (siempre) / definitiva (si válida); aviso `(!!)`; popup de salida sin guardar (no salir / guardar borrador) | Frontend | Done |
| T5-05 | Navegación "Más": entradas "Recetas" y "Catálogo de alimentos" en el orden indicado | Frontend | Done |
| T5-06 | Tests (cálculo de calorías por unidad/100, total de receta, validación de borrador/definitiva, esquemas) | Testing | Done |
| T5-07 | Verificación RLS con dos cuentas (alimentos, recetas, ingredientes, fotos del bucket) | Verificación | Done |
| T5-08 | Cierre de iteración | Documentación | Done |

---

## Verificación (propietario)

### V-05 · Verificaciones arrastradas de It-4

- **Estado**: `Done`
- **Descripción**: verificar It-4 contra el backend real (flujo de dos fases de sueño, deporte, aviso "Completar noche", RLS T4-07). Si V-03 sigue pendiente, cerrarla.
- **Hecho cuando**:
  - [ ] Todo verificado; estados anotados en `tareas-iteracion-04.md` y criterios M1/M3/M4 en `requisitos.md`.

## Backend (SQL)

### T5-01 · `script-004.sql`: alimentos, recetas, ingredientes y Storage

- **Estado**: `Done`
- **Descripción**: `supabase/sql/script-004.sql` (numerado, idempotente):
  - `gessalud_foods` — `user_id` (catálogo propio; creado vacío, sin seed), `name`, `unit text check (unit in ('ud','ml','gr'))` (**inmutable** tras crear; se respeta en la UI), `calories_reference numeric` (kcal por unidad / 100 ml / 100 gr según `unit`, nullable), `calories_pending boolean default false`, `deleted_at timestamptz` (borrado lógico), `unique (user_id, name)`.
  - `gessalud_recipes` — `user_id`, `name`, `description`, `servings int`, `instructions text`, `prep_minutes int`, `image_path text` (ruta en bucket `gessalud`), `calories_override numeric` (opcional), `is_draft boolean not null default true`, `created_at`, `updated_at` (trigger `touch_updated_at`).
  - `gessalud_recipe_ingredients` — `recipe_id` (FK, on delete cascade), `food_id` (FK `gessalud_foods`), `quantity numeric not null check (quantity > 0)` (admite decimales). La unidad se deriva del alimento.
  - RLS "solo propietario" en recetas; catálogo de alimentos lectura global o propia (de momento solo propias) y escritura propia; ingredientes con acceso derivado de la propiedad de la receta.
  - **Storage**: políticas del bucket `gessalud` para que cada usuario suba/lea solo sus fotos (prefijo por `auth.uid()`); se documentan en el script para que las aplique el propietario.
- **Hecho cuando**:
  - [ ] `script-004.sql` revisado y **aplicado por el propietario**; tablas, políticas y reglas de Storage creadas.

## Frontend

### T5-02 · Catálogo de alimentos (`/foods`)

- **Estado**: `Done`
- **Depende de**: T5-01
- **Descripción**: `src/features/foods/` + página `/foods`. Alta de alimentos: `name`, **tipo de medición** (ud/ml/gr) y **calorías de referencia** (por unidad / 100 ml / 100 gr según el tipo), con check **"Se pondrá más tarde"**. **Edición** solo de `name` y calorías (unidad bloqueada). **Borrado lógico** (`deleted_at`): desaparece del catálogo y de los selectores, pero las recetas que lo usan lo siguen resolviendo. Lista con aviso **`(!)` amarillo** en los alimentos sin calorías. Selector reutilizable (con **alta al vuelo**, solo no borrados) para los ingredientes (T5-03).
- **Hecho cuando**:
  - [ ] Alta, edición (solo nombre/calorías), borrado lógico y selección funcionan contra el backend real, incluido crear al vuelo (verificación del propietario).
  - [ ] El alimento sin calorías muestra `(!)`; al añadirlas, desaparece; un alimento borrado no aparece en catálogo/selectores pero sí en recetas previas; checks de calidad limpios.

### T5-03 · Recetario (`/recipes`)

- **Estado**: `Done`
- **Depende de**: T5-01, T5-02
- **Descripción**: `src/features/recipes/` + página `/recipes`. CRUD de recetas con info completa (nombre, descripción, raciones, pasos, tiempo, **foto** al bucket `gessalud` **privado** con URL firmada) e **ingredientes** (alimento elegido/creado + **cantidad decimal**, coma admitida; unidad heredada del alimento). **Calorías autocalculadas** desde los ingredientes (función pura) y mostradas **por ración** (÷ raciones, 1 si no hay); si falta algún dato, total desconocido con aviso **`(!)`**.
- **Hecho cuando**:
  - [ ] Alta, edición, borrado e ingredientes funcionan contra el backend real, incluido subir/ver foto privada (verificación del propietario).
  - [ ] Las calorías por ración se calculan bien y muestran `(!)` cuando falta algún dato; un alimento es reutilizable entre recetas; checks de calidad limpios.

### T5-04 · Borradores, guardado y salida sin guardar

- **Estado**: `Done`
- **Depende de**: T5-03
- **Descripción**: dos acciones de guardado — **"Guardar como borrador"** (siempre disponible) y **"Guardar definitivamente"** (habilitada solo si están los campos obligatorios). Aviso **`(!!)` rojo** en las recetas en borrador (prioridad sobre el `(!)` de calorías). **Guard de navegación**: si hay una receta en edición con cambios e intentas cambiar de sección (enlaces de la app / recarga), popup con **No salir** / **Guardar como borrador**.
- **Hecho cuando**:
  - [ ] Guardar borrador siempre disponible; definitiva solo con los campos obligatorios; los borradores se ven en rojo con `(!!)`.
  - [ ] Al intentar salir con cambios sin guardar aparece el popup y sus dos opciones funcionan (verificación del propietario).

### T5-05 · Navegación en "Más"

- **Estado**: `Done`
- **Depende de**: T5-02, T5-03
- **Descripción**: añadir a "Más" las entradas **"Recetas"** (debajo de "Alimentación") y **"Catálogo de alimentos"** (debajo de "Recetas"), con sus iconos.
- **Hecho cuando**:
  - [ ] Las entradas aparecen en el orden indicado y navegan a `/recipes` y `/foods`; checks de calidad limpios.

## Testing

### T5-06 · Tests de alimentos y recetas

- **Estado**: `Done`
- **Depende de**: T5-02..T5-04
- **Descripción**: tests del **cálculo de calorías** (por unidad, por 100 ml, por 100 gr; total y **por ración**; con y sin datos → desconocido), de la **validación** (borrador siempre; definitiva solo si válida), de los esquemas zod (alimento, receta, ingrediente con decimales/coma) y de componente de un formulario con la API mockeada.
- **Hecho cuando**:
  - [ ] `npm test` pasa con los casos nuevos.

## Verificación (propietario)

### T5-07 · Verificación RLS con dos cuentas

- **Estado**: `Done`
- **Depende de**: T5-02, T5-03
- **Descripción**: con dos cuentas, ninguna ve los alimentos, recetas, ingredientes ni **fotos** de la otra (incluidas las reglas de Storage del bucket `gessalud`).
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

## Documentación

### T5-08 · Cierre de iteración

- **Estado**: `Done`
- **Depende de**: todas las anteriores
- **Descripción**: changelog, `docs/04-release/it-05.md`, HU-023 (recetario) con evidencia en `requisitos.md`, estados finales aquí y confirmación del plan de It-6 (Lista de la compra).
- **Hecho cuando**:
  - [ ] Documentos actualizados y criterios marcados con evidencia.

---

## Orden sugerido

1. **V-05** cuanto antes (cierra It-4).
2. **T5-01** (SQL + Storage) para que el propietario lo aplique; en paralelo el frontend.
3. **T5-02 → T5-03 → T5-04**; **T5-05** y **T5-06** durante el desarrollo.
4. **T5-07** cuando haya CRUD real; **T5-08** al cierre.

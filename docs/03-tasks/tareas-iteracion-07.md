# Tareas — Iteración 7: Alimentación + Hidratación

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-06-13).
> Objetivo de la iteración: cerrar el dominio de Alimentación con **Alimentación** (HU-020) e **Hidratación** (HU-025).
> - **Alimentación**: registrar qué se ha comido eligiendo una **receta** del recetario, o un **alimento** del catálogo, o una entrada libre con **calorías aproximadas**; con tipo de comida y fecha; historial por día.
> - **Hidratación** (solo agua): configurar **objetivo de agua diario** y **tamaño de vaso** (250/330/500 ml); la pantalla muestra tantos vasos vacíos como hagan falta para el objetivo; **"Beber"** marca un vaso como bebido (icono azul); el contador **se reinicia cada día**.
> Tercer y último bloque del dominio de Alimentación (módulo M2).
>
> **Estados posibles**: `Pending` · `Done` (todos los criterios comprobados; sin estados intermedios).
> Recordatorio §8.7: el desarrollo no se conecta a Supabase; toda verificación contra el backend real la ejecuta el propietario.
>
> **Depende de It-5/It-6**: alimentos y recetas ya cerrados (Alimentación los reutiliza).
> **SQL**: requiere **`script-006.sql`** (lo aplica el propietario): ampliar `gessalud_food_logs` (enlace a receta/alimento + calorías) y crear `gessalud_hydration_settings` + `gessalud_hydration_logs`, con RLS.
>
> **Convención de datos (ADR-005)**: comidas e hidratación usan la caché compartida (`useResource` + `useRegisterPageRefresh`); el contador de vasos y el alta de comidas actualizan la caché con `setData`. La tarjeta del dashboard lee de la misma caché.

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| V-07 | Verificaciones arrastradas de It-6 (lista de la compra, RLS) | Verificación | Pending |
| T7-01 | `script-006.sql`: `gessalud_food_logs` (recipe_id/food_id/calories) + `gessalud_hydration_settings` + `gessalud_hydration_logs` (RLS) | Backend (SQL) | Pending |
| T7-02 | Alimentación: registrar comida (receta / alimento / libre + calorías), tipo y fecha; CRUD e historial por día | Frontend | Pending |
| T7-03 | Dashboard: tarjeta de alimentación (última comida / calorías de hoy) | Frontend | Pending |
| T7-04 | Hidratación: configuración (objetivo diario + tamaño de vaso 250/330/500 ml) | Frontend | Pending |
| T7-05 | Hidratación: vasos del día (rejilla, botón "Beber", reinicio diario) + acceso en dashboard | Frontend | Pending |
| T7-06 | Tests (calorías/calc. de vasos, reinicio diario, esquemas, historial por día, componente) | Testing | Pending |
| T7-07 | Verificación RLS con dos cuentas (comidas, configuración e hidratación) | Verificación | Pending |
| T7-08 | Cierre de iteración (cierra módulo M2) | Documentación | Pending |

---

## Verificación (propietario)

### V-07 · Verificaciones arrastradas de It-6

- **Estado**: `Pending`
- **Depende de**: —
- **Descripción**: verificación del propietario del código de It-6 (`script-005.sql` aplicado): "Enviar a comprar", gestos de la lista, "Compra completa" y RLS.
- **Hecho cuando**:
  - [ ] Todo verificado; resultados anotados en `tareas-iteracion-06.md` e It-6 cerrada.

## Backend (SQL)

### T7-01 · `script-006.sql`: alimentación e hidratación

- **Estado**: `Pending`
- **Depende de**: —
- **Descripción**: preparar `supabase/sql/script-006.sql` (numerado; idempotente):
  - `gessalud_food_logs`: añadir `recipe_id` (FK `gessalud_recipes`, nullable), `food_id` (FK `gessalud_foods`, nullable) y `calories int` (nullable). Una comida referencia una receta **o** un alimento **o** una descripción libre; `meal_type`, `eaten_at` (solo fecha al mediodía local, como en deporte) y `note` se conservan. Las columnas no usadas de It-2 (hunger/satiety/anxiety/screen_time y la N:M de grupos) quedan aparcadas.
  - `gessalud_hydration_settings`: `user_id` (PK), `daily_goal_ml int`, `glass_size_ml int check (glass_size_ml in (250,330,500))`, `updated_at` (trigger `touch_updated_at`).
  - `gessalud_hydration_logs`: `user_id`, `day date`, `glasses int` (PK `(user_id, day)`); el día actual = fila de hoy (0 si no existe), de modo que el contador se reinicia solo al cambiar de día.
  - RLS "solo propietario" en todas; sin política de delete en settings (cascada al borrar cuenta).
- **Hecho cuando**:
  - [ ] `script-006.sql` revisado y **aplicado por el propietario**.

## Frontend

### T7-02 · Alimentación: registrar comida

- **Estado**: `Pending`
- **Depende de**: T7-01
- **Descripción**: en `src/features/food/` y la página `/food`, registrar una comida eligiendo: una **receta** del recetario (**solo recetas finalizadas; los borradores no se muestran**), **o** un **alimento** del catálogo, **o** una entrada libre con **calorías aproximadas**; con `meal_type` (desayuno/comida/cena/tentempié/otro), fecha y nota. CRUD e **historial por día**.
- **Hecho cuando**:
  - [ ] Alta, edición, borrado e historial por día funcionan contra el backend real con las tres modalidades (receta / alimento / libre+calorías) (verificación del propietario).
  - [ ] Formulario completable en < 30 s con campos mínimos (CU-01); checks de calidad limpios.

### T7-03 · Dashboard: tarjeta de alimentación

- **Estado**: `Pending`
- **Depende de**: T7-02
- **Descripción**: añadir al Resumen una tarjeta de alimentación (última comida y/o calorías aproximadas de hoy), navegable a `/food` en un toque, conservando las tarjetas existentes. Cubre el "alimentación reciente" de M1/HU-010.
- **Hecho cuando**:
  - [ ] Con datos: la tarjeta es correcta y navegable (verificación del propietario).
  - [ ] Sin datos de alimentación: el dashboard previo se mantiene tal cual.

### T7-04 · Hidratación: configuración

- **Estado**: `Pending`
- **Depende de**: T7-01
- **Descripción**: en `src/features/hydration/` y la página `/hydration` (entrada en "Más"), configurar el **objetivo de agua diario** y el **tamaño de vaso** (250/330/500 ml) sobre `gessalud_hydration_settings`.
- **Hecho cuando**:
  - [ ] La configuración se guarda y se recupera contra el backend real (verificación del propietario); checks de calidad limpios.

### T7-05 · Hidratación: vasos del día

- **Estado**: `Pending`
- **Depende de**: T7-01, T7-04
- **Descripción**: en `/hydration`, mostrar tantos **vasos vacíos** como hagan falta para el objetivo diario (objetivo ÷ tamaño de vaso, redondeo al alza); el botón **"Beber"** marca el siguiente vaso como bebido (icono de vaso **azul**); el contador del día se guarda en `gessalud_hydration_logs` y **se reinicia al cambiar de día**. Apoyo textual del progreso (p. ej. "3/8 vasos · 0,75 L de 2 L") además del color (RAC-04). Acceso/atajo desde el dashboard.
- **Hecho cuando**:
  - [ ] "Beber" incrementa el contador y pinta el vaso; al día siguiente el contador vuelve a 0 (verificación del propietario, con función pura de cálculo de vasos cubierta por tests).

## Testing

### T7-06 · Tests de alimentación e hidratación

- **Estado**: `Pending`
- **Depende de**: T7-02..T7-05
- **Descripción**: tests de la cantidad de vasos (objetivo ÷ tamaño, redondeo) y del reinicio diario (contador por `day`), de la agrupación del historial por día, de las calorías, de los esquemas zod nuevos y de componente de un formulario con la API mockeada.
- **Hecho cuando**:
  - [ ] `npm test` pasa con los casos nuevos.

## Verificación (propietario)

### T7-07 · Verificación RLS con dos cuentas

- **Estado**: `Pending`
- **Depende de**: T7-02, T7-04, T7-05
- **Descripción**: con dos cuentas, ninguna ve las comidas, la configuración ni el contador de hidratación de la otra.
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

## Documentación

### T7-08 · Cierre de iteración

- **Estado**: `Pending`
- **Depende de**: todas las anteriores
- **Descripción**: changelog, `docs/04-release/it-07.md`, criterios de M2 (HU-020/HU-023/HU-024/HU-025) marcados con evidencia en `requisitos.md` (y M1 "alimentación reciente"), estados finales aquí y redacción de `tareas-iteracion-08.md` (Dashboard completo + síntomas) según el roadmap.
- **Hecho cuando**:
  - [ ] Los documentos actualizados y los criterios marcados con evidencia; **módulo M2 cerrado**.

---

## Orden sugerido

1. **V-07** cuanto antes (cierra It-6).
2. **T7-01** (script SQL) para que el propietario lo aplique; en paralelo el frontend.
3. **T7-02 → T7-03** (Alimentación) y **T7-04 → T7-05** (Hidratación) en paralelo; **T7-06** durante el desarrollo.
4. **T7-07** cuando haya CRUD real; **T7-08** al cierre del módulo M2.

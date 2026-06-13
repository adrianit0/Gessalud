# Tareas — Iteración 5: Alimentación

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-06-13).
> Objetivo de la iteración: registrar **comidas** (HU-020) con grupos de alimentos configurables (HU-022), registrar **bebidas** (HU-021) con control del **azúcar líquido diario**, ver el **historial por día** y detectar **patrones** de grupos. Tercer módulo post-MVP (roadmap It-5, módulo M2).
>
> **Estados posibles**: `Pending` · `Done` (todos los criterios comprobados; sin estados intermedios).
> Recordatorio §8.7: el desarrollo no se conecta a Supabase; toda verificación contra el backend real la ejecuta el propietario.
>
> **Base de datos**: las tablas ya existen en `script-002.sql` (`gessalud_food_logs`, `gessalud_food_groups`, `gessalud_food_log_groups`, `gessalud_drink_logs`), con RLS y seed de grupos (pan, pasta, arroz, dulces, fruta, verdura, otro). **No se prevé SQL nuevo.** Si, como en It-4, el propietario decide reducir o cambiar campos, se preparará un `script-004.sql` numerado (lo aplica el propietario) y no se tocará Supabase desde el desarrollo.
>
> **Diseño**: formularios mínimos (CU-01 < 30 s, RF-01); campos obligatorios al mínimo y el resto opcional. El conjunto exacto de campos se confirmará con el propietario antes de construir (lección de It-4). Se reutiliza el patrón **catálogo (global + propio) + N:M** ya usado en sueño (`gessalud_sleep_tags`/`gessalud_sleep_log_tags`) y el de tipos de actividad.

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| V-05 | Verificaciones arrastradas de It-4 (sueño, deporte, dashboard "Completar noche", RLS de etiquetas/tipos) y V-03 si sigue pendiente | Verificación | Pending |
| T5-01 | Feature Comidas: catálogo de grupos (global + propio) + CRUD de `gessalud_food_logs` con grupos (N:M) | Frontend | Pending |
| T5-02 | Feature Bebidas: CRUD de `gessalud_drink_logs` con marca de azúcar | Frontend | Pending |
| T5-03 | Azúcar líquido diario: total de azúcar de las bebidas del día (función pura) | Frontend | Pending |
| T5-04 | Historial por día + patrones de grupos (frecuencia, 7 días) | Frontend | Pending |
| T5-05 | Dashboard: tarjeta de alimentación (azúcar líquido de hoy / última comida) | Frontend | Pending |
| T5-06 | Tests de alimentación | Testing | Pending |
| T5-07 | Verificación RLS con dos cuentas (comidas, bebidas, grupos propios, N:M) | Verificación | Pending |
| T5-08 | Cierre de iteración | Documentación | Pending |

---

## Verificación (propietario)

### V-05 · Verificaciones arrastradas de It-4

- **Estado**: `Pending`
- **Depende de**: —
- **Descripción**: verificaciones del propietario contra el backend real del código cerrado en It-4 (`script-003.sql` ya aplicado). Cierran las tareas T4-01/T4-03/T4-05 y T4-07. Si V-03 (cierre del MVP It-0..It-3) sigue pendiente, completarla también.
- **Pasos** (propietario):
  1. **T4-01/T4-02**: registrar una noche en `/sleep`; comprobar el flujo de dos fases (registrar al acostarse → aviso "Completar noche" en el dashboard → completar al despertar), la duración estimada y la media de 7 días con la gráfica.
  2. **T4-03/T4-04**: registrar actividad en `/activity` (tipo, fecha, estado, estrellas), crear un tipo propio y comprobar la frecuencia semanal de sesiones.
  3. **T4-05**: el Resumen muestra el aviso "Completar noche" (o el último sueño) y la actividad de la semana, navegables en un toque.
  4. **T4-07**: con dos cuentas, ninguna ve los registros ni las etiquetas/tipos propios de la otra (RLS de `gessalud_sleep_logs`, `gessalud_sleep_tags`, `gessalud_sleep_log_tags`, `gessalud_activity_logs`, `gessalud_activity_types`).
- **Hecho cuando**:
  - [ ] Todo verificado; resultados anotados en `tareas-iteracion-04.md`, criterios M1/M3/M4 actualizados en `requisitos.md` y, si procede, It-4 cerrada (T4-08) y MVP cerrado (V-03).

## Frontend

### T5-01 · Feature Comidas: catálogo de grupos + CRUD

- **Estado**: `Pending`
- **Depende de**: —
- **Descripción**: crear `src/features/food/` sobre `gessalud_food_logs` y el catálogo `gessalud_food_groups` (global + propio: lectura de filas `user_id is null` o propias; alta de grupo propio desde el formulario), con la relación N:M `gessalud_food_log_groups`. `/food` real: alta de comida (tipo `meal_type`: desayuno/comida/cena/tentempié/otro; fecha; grupos de alimentos; opcionales: descripción, hambre 1–5, saciedad 1–5, ansiedad 1–5, comer frente a pantalla; nota), historial con edición/borrado (HU-020/HU-022). Reutiliza el patrón catálogo + N:M de sueño/deporte.
- **Hecho cuando**:
  - [ ] Alta, edición, borrado e historial funcionan contra el backend real, incluido crear un grupo propio y asociar varios grupos a una comida (verificación del propietario).
  - [ ] El catálogo muestra los grupos globales del seed y los propios; formulario completable en < 30 s con campos mínimos obligatorios (CU-01); checks de calidad limpios (lint, tsc, prettier, build).

### T5-02 · Feature Bebidas: CRUD con marca de azúcar

- **Estado**: `Pending`
- **Depende de**: —
- **Descripción**: crear el registro de bebidas sobre `gessalud_drink_logs` (en `src/features/food/` o `src/features/drink/`, a decidir al construir). `/food` (o sección de bebidas): alta (tipo `drink_type`: agua/café/refresco/bebida energética/alcohol/zumo/otro; fecha; **marca de azúcar** `contains_sugar`; opcionales: `sugar_grams`, `quantity_ml`, nota), historial con edición/borrado (HU-021).
- **Hecho cuando**:
  - [ ] Alta, edición, borrado e historial de bebidas funcionan contra el backend real (verificación del propietario).
  - [ ] La marca de azúcar y los gramos se guardan correctamente; checks de calidad limpios.

### T5-03 · Azúcar líquido diario

- **Estado**: `Pending`
- **Depende de**: T5-02
- **Descripción**: total de azúcar líquido del día a partir de las bebidas (criterio M2, HU-021) como función pura (`dailyLiquidSugar`), con apoyo textual (RAC-04). Suma `sugar_grams` de las bebidas del día; define el criterio (todas las bebidas con `contains_sugar`, o todas las que tengan gramos) al construir.
- **Hecho cuando**:
  - [ ] Con registros: el total diario es correcto (tests de la función, incluidos días sin bebidas y bebidas sin gramos); visible en `/food`.

### T5-04 · Historial por día + patrones de grupos

- **Estado**: `Pending`
- **Depende de**: T5-01, T5-02
- **Descripción**: en `/food`, **historial agrupado por día** (comidas y bebidas de cada fecha, criterio M2 "historial por día") y **patrones de grupos**: frecuencia de los grupos de alimentos consumidos en los últimos 7 días (HU-022), como funciones puras con apoyo textual.
- **Hecho cuando**:
  - [ ] Con registros: el historial se agrupa por día correctamente y la frecuencia de grupos de 7 días se calcula bien (tests con días vacíos y cambios de mes); sin registros, mensaje claro.

### T5-05 · Dashboard: tarjeta de alimentación

- **Estado**: `Pending`
- **Depende de**: T5-01, T5-02
- **Descripción**: añadir al Resumen una tarjeta de alimentación (azúcar líquido de hoy y/o última comida), navegando a `/food` en un toque y conservando las tarjetas existentes (peso, sueño, actividad, hábito, hito). Con esto, el criterio M1 "alimentación reciente" queda cubierto.
- **Hecho cuando**:
  - [ ] Con datos: la tarjeta es correcta y navegable (verificación del propietario).
  - [ ] Sin datos de alimentación: el dashboard de It-4 se mantiene tal cual.

## Testing

### T5-06 · Tests de alimentación

- **Estado**: `Pending`
- **Depende de**: T5-01..T5-04
- **Descripción**: tests del azúcar líquido diario (días vacíos, bebidas sin gramos), de la frecuencia de grupos de 7 días, de la agrupación del historial por día, de los esquemas zod nuevos (comida, bebida, grupo) y de componente de un formulario (comida o bebida) con la API mockeada.
- **Hecho cuando**:
  - [ ] `npm test` pasa con los casos nuevos.

## Verificación (propietario)

### T5-07 · Verificación RLS con dos cuentas

- **Estado**: `Pending`
- **Depende de**: T5-01, T5-02
- **Descripción**: con dos cuentas, ninguna ve las comidas ni bebidas de la otra; los grupos de alimentos propios de una no aparecen en la otra y los globales aparecen en ambas; la N:M `gessalud_food_log_groups` respeta la propiedad del `food_log` (políticas por pertenencia).
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

## Documentación

### T5-08 · Cierre de iteración

- **Estado**: `Pending`
- **Depende de**: todas las anteriores
- **Descripción**: changelog, `docs/04-release/it-05.md`, criterio M2 marcado con evidencia en `requisitos.md` (y M1 "alimentación reciente"), estados finales aquí y redacción de `tareas-iteracion-06.md` (Dashboard completo + síntomas) según el roadmap.
- **Hecho cuando**:
  - [ ] Los documentos actualizados y los criterios marcados con evidencia.

---

## Orden sugerido

1. **V-05** cuanto antes (cierra It-4 y, si procede, el MVP).
2. **T5-01** y **T5-02** (comidas y bebidas son independientes entre sí).
3. **T5-03** tras T5-02; **T5-04** tras T5-01 y T5-02; **T5-06** en paralelo con el desarrollo.
4. **T5-05** tras T5-01 y T5-02; **T5-07** cuando haya CRUD real; **T5-08** al cierre.

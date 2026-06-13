# Tareas — Iteración 4: Sueño + Deporte

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-06-12).
> Objetivo de la iteración: registrar sueño completo (HU-040/041) con duración estimada calculada y media de 7 días, y registrar actividad física (HU-030/031) con catálogo de tipos y frecuencia semanal. Primeros módulos post-MVP (roadmap It-4).
>
> **Estados posibles**: `Pending` · `Done` (todos los criterios comprobados; sin estados intermedios).
> Recordatorio §8.7: el desarrollo no se conecta a Supabase; toda verificación contra el backend real la ejecuta el propietario.
>
> **Rediseño (2026-06-13, decisión del propietario)**: se reducen los campos de ambos módulos. Deporte: solo fecha (sin hora), estado de finalización (`Parcial`/`Completo`/`Excedido`), calidad de 1–5 estrellas y nota. Sueño: horas prefijadas editables (acostarse = hora actual, despertar = 08:00), duración estimada, checks de calidad **ampliables por el usuario** (etiquetas) y nota, con **flujo de dos fases** (registrar al acostarse → "Completar noche" en el dashboard → completar al despertar según la franja horaria).
> **`script-003.sql` aplicado por el propietario el 2026-06-13**: marca `is_complete`, catálogo `gessalud_sleep_tags` + N:M `gessalud_sleep_log_tags`, y en deporte `completion` + `quality` con `duration_minutes` opcional. El frontend ya es verificable contra el backend real; pendiente la verificación funcional del propietario (T4-01/T4-03/T4-05) y RLS (T4-07).

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| V-03 | Verificaciones pendientes de It-3 (hábitos, eventos, hitos, dashboard, RLS) | Verificación | Pending |
| T4-01 | Feature Sueño: CRUD de `gessalud_sleep_logs` con duración estimada | Frontend | Pending (código listo, `script-003.sql` aplicado; pendiente verificación del propietario) |
| T4-02 | Resumen de sueño: media de duración (7 días) + gráfica | Frontend | Done |
| T4-03 | Feature Deporte: catálogo de tipos + CRUD de `gessalud_activity_logs` | Frontend | Pending (código listo, `script-003.sql` aplicado; pendiente verificación del propietario) |
| T4-04 | Frecuencia semanal de actividad (sesiones, 4 semanas) | Frontend | Done |
| T4-05 | Dashboard: tarjetas de sueño y actividad | Frontend | Pending (código listo, `script-003.sql` aplicado; pendiente verificación del propietario) |
| T4-06 | Tests de sueño y deporte | Testing | Done |
| T4-07 | Verificación RLS con dos cuentas (sueño, actividad, tipos propios) | Verificación | Pending |
| T4-08 | Cierre de iteración | Documentación | Pending |

---

## Verificación (propietario)

### V-03 · Verificaciones arrastradas de It-3

- **Estado**: `Pending`
- **Depende de**: —
- **Descripción**: verificaciones del propietario contra el backend real del código cerrado en It-3. Al completarlas, el MVP (It-0..It-3) queda cerrado.
- **Pasos** (propietario):
  1. **T3-01**: crear y editar un hábito en `/habits`; los días acumulados son correctos; archivar y reactivar.
  2. **T3-02**: registrar riesgo (≤ 2 toques, con la motivación visible), recaída (reinicia o no según configuración) y nota; el historial se muestra.
  3. **T3-03**: CRUD de hitos en `/milestones` (entrada en "Más" encima de Perfil); destacar un hito des-destaca el anterior.
  4. **T3-04**: el Resumen muestra las tarjetas de hábito e hito destacado con navegación en un toque; sin datos se conserva el comportamiento de It-2.
  5. **T3-06**: con dos cuentas, ninguna ve los hábitos, eventos ni hitos de la otra (RLS de `gessalud_habit_trackers`, `gessalud_habit_events`, `gessalud_milestones`).
- **Hecho cuando**:
  - [ ] Todo verificado; resultados anotados en `tareas-iteracion-03.md`, criterios M1/M6 actualizados en `requisitos.md` y el MVP marcado como cerrado en el roadmap.

## Frontend

### T4-01 · Feature Sueño: CRUD con duración estimada

- **Estado**: `Pending` (código y tests listos; pendiente la verificación de backend del propietario)
- **Depende de**: —
- **Descripción**: crear `src/features/sleep/` sobre `gessalud_sleep_logs` (HU-040/041: `sleep_date`, `bedtime`, `estimated_sleep_time`, `wake_time`, `night_awakenings`, `nap_minutes`, `quality` 1–5, `daytime_sleepiness` 1–5, `snoring`, `note`). `/sleep` real: alta con inputs de hora (`type="time"`, RM-03), historial con edición/borrado. La **duración estimada se calcula automáticamente** a partir de hora de dormir y de despertar (función pura que cruza la medianoche) y se muestra antes de guardar (criterio M4).
- **Implementación (rediseño It-4)**: `schemas.ts` (mínimo: noche + horas + nota), `duration.ts` (`bedtime → wake_time` con cruce de medianoche), `phase.ts` (franja horaria y noche por defecto), `api.ts` (CRUD + catálogo de etiquetas `gessalud_sleep_tags` + N:M `gessalud_sleep_log_tags`), `sleep-form.tsx` (horas prefijadas editables, duración en vivo, checks de calidad ampliables), página `/sleep` con **flujo de dos fases** (registrar al acostarse / completar al despertar). Calidad por **etiquetas**, no numérica. **Requiere `script-003.sql`.**
- **Hecho cuando**:
  - [ ] Alta, edición, borrado e historial funcionan contra el backend real, incluido el flujo de dos fases (verificación del propietario; `script-003.sql` ya aplicado).
  - [x] La duración estimada se calcula sola (incluido el cruce de medianoche) y está cubierta por tests (`duration.test.ts`); la franja horaria también (`phase.test.ts`).
  - [x] Formulario completable en < 30 s con valores por defecto sensatos (CU-01); checks de calidad limpios (lint, tsc, prettier, build).

### T4-02 · Resumen de sueño: media de 7 días

- **Estado**: `Done`
- **Depende de**: T4-01
- **Descripción**: en `/sleep`, media de duración y de calidad de los últimos 7 días (criterio M4) como funciones puras, con apoyo textual; valorar gráfica con el envoltorio de Recharts (ADR-004) si aporta sin retrasar.
- **Implementación**: `stats.ts` (`sleepLogsInLastDays`, `averageSleepMinutes`) con apoyo textual y **gráfica de barras** `SleepBarChart` (envoltorio Recharts, ADR-004). Tras el rediseño, la calidad del sueño es por etiquetas (no numérica), por lo que el resumen muestra la **media de duración** + gráfica. Mensaje claro cuando no hay noches en el período.
- **Hecho cuando**:
  - [x] Con registros: media de duración de 7 días correcta (tests de las funciones en `stats.test.ts`); con < 1 registro en el período, mensaje claro.

### T4-03 · Feature Deporte: catálogo + CRUD

- **Estado**: `Pending` (código y tests listos; pendiente la verificación de backend del propietario)
- **Depende de**: —
- **Descripción**: crear `src/features/activity/` sobre `gessalud_activity_logs` y el catálogo `gessalud_activity_types` (global + propio: select de filas `user_id is null` o propias; alta de tipos propios desde el formulario). `/activity` real: alta (tipo, fecha/hora, duración, intensidad 1–10, fatiga 1–5, recuperación 1–5, progreso cardio 1–5, nota), historial con edición/borrado (HU-030).
- **Implementación (rediseño It-4)**: `schemas.ts` (tipo + **solo fecha** + `completion` `Parcial`/`Completo`/`Excedido` + calidad 1–5 estrellas + nota), `api.ts` (`listActivityTypes`/`addActivityType` + CRUD de logs), `activity-form.tsx` (select de tipos con alta propia, botones de estado tipo radio, estrellas), página `/activity`. Sin duración ni los 4 combos. **Requiere `script-003.sql`** (`completion`, `quality`, `duration_minutes` opcional).
- **Hecho cuando**:
  - [ ] Alta, edición, borrado e historial funcionan contra el backend real, incluido crear un tipo propio (verificación del propietario; `script-003.sql` ya aplicado).
  - [ ] El catálogo muestra los tipos globales del seed y los propios (verificación del propietario); checks de calidad limpios (lint, tsc, prettier, build). ✅ checks limpios

### T4-04 · Frecuencia semanal de actividad

- **Estado**: `Done`
- **Depende de**: T4-03
- **Descripción**: en `/activity`, frecuencia semanal de las últimas 4 semanas (criterio M3, HU-031), como funciones puras con apoyo textual (RAC-04). Tras el rediseño se eliminó la duración, por lo que la frecuencia cuenta **sesiones por semana** (sin minutos).
- **Implementación**: `frequency.ts` (`weeklyActivity`, sesiones por semana natural de lunes a domingo, aritmética en UTC) con apoyo textual en `/activity`.
- **Hecho cuando**:
  - [x] Las 4 semanas se calculan bien (tests con semanas vacías y cambios de mes en `frequency.test.ts`); sin registros, la sección no se muestra y la página mantiene su estado vacío.

### T4-05 · Dashboard: tarjetas de sueño y actividad

- **Estado**: `Pending` (código listo; pendiente la verificación de backend del propietario)
- **Depende de**: T4-01, T4-03
- **Descripción**: añadir al Resumen la tarjeta de último sueño (duración + calidad) y la de actividad de la semana (sesiones/minutos), navegando a su módulo en un toque y conservando las tarjetas existentes (peso, hábito, hito). Con esto, el criterio M1 de "peso + sueño + actividad + hábito" queda completo.
- **Implementación**: en `(app)/page.tsx` se cargan sueño y actividad junto al resto. Si hay una noche sin completar, la tarjeta de sueño se convierte en aviso **"Completar noche"** (enlace a `/sleep`); si no, muestra el último sueño completado. Tarjeta de actividad de la semana (sesiones, enlace a `/activity`). Todas condicionadas a que haya datos.
- **Hecho cuando**:
  - [ ] Con datos: tarjetas/aviso correctos y navegables, incluido el aviso "Completar noche" (verificación del propietario; `script-003.sql` ya aplicado).
  - [x] Sin datos de sueño/actividad: el dashboard de It-3 se mantiene tal cual (tarjetas condicionadas; condición de estado vacío ampliada sin alterar el comportamiento previo).

## Testing

### T4-06 · Tests de sueño y deporte

- **Estado**: `Done`
- **Depende de**: T4-01..T4-04
- **Descripción**: tests de la duración estimada de sueño (cruce de medianoche, valores límite), de las medias de 7 días, de la frecuencia semanal, de los esquemas zod nuevos y de componente de un formulario (sueño o actividad) con la API mockeada.
- **Implementación**: `sleep/duration.test.ts`, `sleep/stats.test.ts`, `sleep/schemas.test.ts`, `sleep/phase.test.ts`, `sleep/sleep-form.test.tsx` (componente con API mockeada: modos registro y completar), `activity/frequency.test.ts`, `activity/schemas.test.ts`.
- **Hecho cuando**:
  - [x] `npm test` pasa con los casos nuevos (17 ficheros, 98 tests en verde).

## Verificación (propietario)

### T4-07 · Verificación RLS con dos cuentas

- **Estado**: `Pending`
- **Depende de**: T4-01, T4-03
- **Descripción**: con dos cuentas, ninguna ve los registros de sueño/actividad de la otra; los tipos de actividad y las etiquetas de sueño propios de una no aparecen en la otra y los globales aparecen en ambas (políticas de catálogo de `gessalud_activity_types` y `gessalud_sleep_tags`, y N:M `gessalud_sleep_log_tags`).
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

## Documentación

### T4-08 · Cierre de iteración

- **Estado**: `Pending`
- **Depende de**: todas las anteriores
- **Descripción**: changelog, `docs/04-release/it-04.md`, criterios M1/M3/M4 marcados con evidencia en `requisitos.md`, estados finales aquí y redacción de `tareas-iteracion-05.md` (Alimentos + Recetario; el dominio de Alimentación se reparte en It-5..It-7 — ver roadmap) según el roadmap.
- **Hecho cuando**:
  - [ ] Los documentos actualizados y los criterios marcados con evidencia.

---

## Orden sugerido

1. **V-03** cuanto antes (cierra el MVP).
2. **T4-01 → T4-02** y **T4-03 → T4-04** (los dos módulos son independientes entre sí).
3. **T4-05** tras T4-01 y T4-03; **T4-06** en paralelo con el desarrollo.
4. **T4-07** cuando haya CRUD real; **T4-08** al cierre.

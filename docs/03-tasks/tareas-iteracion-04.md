# Tareas — Iteración 4: Sueño + Deporte

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-06-12).
> Objetivo de la iteración: registrar sueño completo (HU-040/041) con duración estimada calculada y media de 7 días, y registrar actividad física (HU-030/031) con catálogo de tipos y frecuencia semanal. Primeros módulos post-MVP (roadmap It-4).
>
> **Estados posibles**: `Pending` · `Done` (todos los criterios comprobados; sin estados intermedios).
> Recordatorio §8.7: el desarrollo no se conecta a Supabase; toda verificación contra el backend real la ejecuta el propietario.

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| V-03 | Verificaciones pendientes de It-3 (hábitos, eventos, hitos, dashboard, RLS) | Verificación | Pending |
| T4-01 | Feature Sueño: CRUD de `gessalud_sleep_logs` con duración estimada | Frontend | Pending (código listo; falta verificación de backend del propietario) |
| T4-02 | Resumen de sueño: media de duración y calidad (7 días) | Frontend | Done |
| T4-03 | Feature Deporte: catálogo de tipos + CRUD de `gessalud_activity_logs` | Frontend | Pending (código listo; falta verificación de backend del propietario) |
| T4-04 | Frecuencia semanal de actividad (sesiones y minutos, 4 semanas) | Frontend | Done |
| T4-05 | Dashboard: tarjetas de sueño y actividad | Frontend | Pending (código listo; falta verificación de backend del propietario) |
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
- **Implementación**: `schemas.ts`, `duration.ts` (cálculo `bedtime → wake_time` con cruce de medianoche, decisión del propietario), `api.ts` (CRUD), `sleep-form.tsx` (con duración estimada en vivo), página `/sleep`. Campos obligatorios mínimos: noche + ambas horas.
- **Hecho cuando**:
  - [ ] Alta, edición, borrado e historial funcionan contra el backend real (verificación del propietario).
  - [x] La duración estimada se calcula sola (incluido el cruce de medianoche) y está cubierta por tests (`duration.test.ts`).
  - [x] Formulario completable en < 30 s con valores por defecto sensatos (CU-01); checks de calidad limpios (lint, tsc, prettier, build).

### T4-02 · Resumen de sueño: media de 7 días

- **Estado**: `Done`
- **Depende de**: T4-01
- **Descripción**: en `/sleep`, media de duración y de calidad de los últimos 7 días (criterio M4) como funciones puras, con apoyo textual; valorar gráfica con el envoltorio de Recharts (ADR-004) si aporta sin retrasar.
- **Implementación**: `stats.ts` (`sleepLogsInLastDays`, `averageSleepMinutes`, `averageQuality`) con apoyo textual y, por decisión del propietario, **gráfica de barras** `SleepBarChart` (envoltorio Recharts, ADR-004). Mensaje claro cuando no hay noches en el período.
- **Hecho cuando**:
  - [x] Con registros: medias de 7 días correctas (tests de las funciones en `stats.test.ts`); con < 1 registro en el período, mensaje claro.

### T4-03 · Feature Deporte: catálogo + CRUD

- **Estado**: `Pending` (código y tests listos; pendiente la verificación de backend del propietario)
- **Depende de**: —
- **Descripción**: crear `src/features/activity/` sobre `gessalud_activity_logs` y el catálogo `gessalud_activity_types` (global + propio: select de filas `user_id is null` o propias; alta de tipos propios desde el formulario). `/activity` real: alta (tipo, fecha/hora, duración, intensidad 1–10, fatiga 1–5, recuperación 1–5, progreso cardio 1–5, nota), historial con edición/borrado (HU-030).
- **Implementación**: `schemas.ts`, `api.ts` (`listActivityTypes`/`addActivityType` + CRUD de logs), `datetime.ts`, `activity-form.tsx` (select de tipos + alta de tipo propio en línea), página `/activity`. Campos obligatorios mínimos: tipo + fecha/hora + duración.
- **Hecho cuando**:
  - [ ] Alta, edición, borrado e historial funcionan contra el backend real, incluido crear un tipo propio (verificación del propietario).
  - [ ] El catálogo muestra los tipos globales del seed y los propios (verificación del propietario); checks de calidad limpios (lint, tsc, prettier, build). ✅ checks limpios

### T4-04 · Frecuencia semanal de actividad

- **Estado**: `Done`
- **Depende de**: T4-03
- **Descripción**: en `/activity`, frecuencia semanal de las últimas 4 semanas: sesiones y minutos por semana (criterio M3, HU-031), como funciones puras con apoyo textual (RAC-04).
- **Implementación**: `frequency.ts` (`weeklyActivity`, semanas naturales de lunes a domingo, aritmética en UTC) con apoyo textual en `/activity`.
- **Hecho cuando**:
  - [x] Las 4 semanas se calculan bien (tests con semanas vacías y cambios de mes en `frequency.test.ts`); sin registros, la sección no se muestra y la página mantiene su estado vacío.

### T4-05 · Dashboard: tarjetas de sueño y actividad

- **Estado**: `Pending` (código listo; pendiente la verificación de backend del propietario)
- **Depende de**: T4-01, T4-03
- **Descripción**: añadir al Resumen la tarjeta de último sueño (duración + calidad) y la de actividad de la semana (sesiones/minutos), navegando a su módulo en un toque y conservando las tarjetas existentes (peso, hábito, hito). Con esto, el criterio M1 de "peso + sueño + actividad + hábito" queda completo.
- **Implementación**: en `(app)/page.tsx` se cargan sueño y actividad junto al resto; tarjeta de último sueño (enlace a `/sleep`) y tarjeta de actividad de la semana (sesiones/minutos, enlace a `/activity`), ambas condicionadas a que haya datos.
- **Hecho cuando**:
  - [ ] Con datos: ambas tarjetas correctas y navegables (verificación del propietario).
  - [x] Sin datos de sueño/actividad: el dashboard de It-3 se mantiene tal cual (tarjetas condicionadas; condición de estado vacío ampliada sin alterar el comportamiento previo).

## Testing

### T4-06 · Tests de sueño y deporte

- **Estado**: `Done`
- **Depende de**: T4-01..T4-04
- **Descripción**: tests de la duración estimada de sueño (cruce de medianoche, valores límite), de las medias de 7 días, de la frecuencia semanal, de los esquemas zod nuevos y de componente de un formulario (sueño o actividad) con la API mockeada.
- **Implementación**: `sleep/duration.test.ts`, `sleep/stats.test.ts`, `sleep/schemas.test.ts`, `sleep/sleep-form.test.tsx` (componente con API mockeada), `activity/frequency.test.ts`, `activity/schemas.test.ts`.
- **Hecho cuando**:
  - [x] `npm test` pasa con los casos nuevos (16 ficheros, 93 tests en verde).

## Verificación (propietario)

### T4-07 · Verificación RLS con dos cuentas

- **Estado**: `Pending`
- **Depende de**: T4-01, T4-03
- **Descripción**: con dos cuentas, ninguna ve los registros de sueño/actividad de la otra; los tipos de actividad propios de una no aparecen en la otra y los globales aparecen en ambas (políticas de catálogo).
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

## Documentación

### T4-08 · Cierre de iteración

- **Estado**: `Pending`
- **Depende de**: todas las anteriores
- **Descripción**: changelog, `docs/04-release/it-04.md`, criterios M1/M3/M4 marcados con evidencia en `requisitos.md`, estados finales aquí y redacción de `tareas-iteracion-05.md` (Alimentación) según el roadmap.
- **Hecho cuando**:
  - [ ] Los documentos actualizados y los criterios marcados con evidencia.

---

## Orden sugerido

1. **V-03** cuanto antes (cierra el MVP).
2. **T4-01 → T4-02** y **T4-03 → T4-04** (los dos módulos son independientes entre sí).
3. **T4-05** tras T4-01 y T4-03; **T4-06** en paralelo con el desarrollo.
4. **T4-07** cuando haya CRUD real; **T4-08** al cierre.

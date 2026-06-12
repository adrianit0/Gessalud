# Tareas — Iteración 3: Hábitos e hitos

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-06-12).
> Objetivo de la iteración: seguir un hábito con racha visible (días acumulados), registrar recaídas y riesgos con notas, registrar hitos importantes y estrenar su contador en el dashboard. Cierra el MVP del roadmap (It-0..It-3).
>
> **Estados posibles**: `Pending` · `Done` (todos los criterios comprobados; sin estados intermedios).
> Recordatorio §8.7: el desarrollo no se conecta a Supabase; toda verificación contra el backend real la ejecuta el propietario.

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| V-02 | Verificaciones pendientes de It-1/It-2 (sesión APK, perfil, peso, RLS) | Verificación | Done |
| T3-01 | Feature Hábitos: CRUD de `gessalud_habit_trackers` + días acumulados | Frontend | Pending¹ |
| T3-02 | Eventos de hábito: recaídas, riesgos y notas (`gessalud_habit_events`) | Frontend | Pending¹ |
| T3-04 | Dashboard: tarjeta de hábito principal + contador de hito destacado | Frontend | Pending¹ |
| T3-03 | Hitos (`gessalud_milestones`): página propia en "Más", destacado y línea temporal | Frontend | Pending¹ |
| T3-05 | Tests de hábitos e hitos | Testing | Done |
| T3-06 | Verificación RLS con dos cuentas (hábitos, eventos, hitos) | Verificación | Pending |
| T3-07 | Cierre de iteración | Documentación | Done |

¹ Implementación completa (2026-06-12) con checks de calidad limpios; `Pending` solo por los criterios de verificación del propietario contra el backend real (§8.7), agrupados como V-03 en `tareas-iteracion-04.md`.

> Decisión del propietario (2026-06-12): los hitos tienen **página propia** (`/milestones`) accesible desde "Más", justo encima de Perfil; son la prioridad más baja de la iteración (final del backlog). El contador de hito destacado del dashboard (parte de T3-04) se hace cuando exista T3-03.

---

## Verificación (propietario)

### V-02 · Verificaciones arrastradas de It-1/It-2

- **Estado**: `Done` (2026-06-12)
- **Depende de**: —
- **Descripción**: bloque de verificaciones del propietario contra el backend real que quedaron abiertas al cerrar el código de It-2.
- **Pasos** (propietario):
  1. **V-01 (It-1)**: ciclo de sesión completo en APK (registro → confirmación de email → login → cerrar/reabrir manteniendo sesión → logout).
  2. **T2-02**: guardar y reeditar altura, peso inicial, objetivos y unidades en `/profile`; persisten tras recargar.
  3. **T2-03**: alta, edición y borrado de pesos en `/health`; historial correcto.
  4. **T2-04/T2-05**: gráfica legible en 360×800 y en el APK; dashboard con tarjetas y navegación de un toque.
  5. **T2-06**: con dos cuentas, ninguna ve el perfil ni los pesos de la otra (RLS).
- **Hecho cuando**:
  - [x] Todo lo anterior verificado por el propietario (confirmado al inicio de It-3, 2026-06-12); resultados anotados en `tareas-iteracion-02.md` (y `tareas-iteracion-01.md` para V-01) y criterios M0/M1/M5/M7 actualizados en `requisitos.md`. It-1 e It-2 quedan cerradas al completo.

## Frontend

### T3-01 · Feature Hábitos: CRUD y días acumulados

- **Estado**: `Pending`
- **Depende de**: —
- **Descripción**: crear `src/features/habits/` sobre `gessalud_habit_trackers` (nombre, descripción, fecha de inicio, motivación, `reset_on_relapse`, `is_active`). Página `/habits` real: lista de hábitos activos con días acumulados (HU-060) calculados en cliente como función pura (días desde `started_at` o desde la última recaída si `reset_on_relapse`; ver modelo de datos §Cálculos derivados), formulario de alta y edición, y archivado (`is_active = false`) en lugar de borrado si tiene eventos.
- **Pasos**:
  1. API del feature (`features/habits/api.ts`): `listHabits`, `addHabit`, `updateHabit`, `archiveHabit` (+ borrado solo sin eventos).
  2. Esquema zod (nombre obligatorio, fecha de inicio no futura) y función pura `habitDays` (con y sin recaídas).
  3. UI en `/habits` con los patrones de It-2 (carga/reintento, formulario reutilizable, estados vacíos).
- **Hecho cuando**:
  - [ ] Puedo crear y editar un hábito y ver sus días acumulados (verificación del propietario contra el backend real → V-03).
  - [x] `habitDays` cubierta por tests (sin recaídas, con recaída y `reset_on_relapse` true/false, eventos no-recaída, recaída anterior al inicio, nunca negativo).
  - [x] Checks de calidad limpios (2026-06-12).
- **Notas de implementación** (2026-06-12): `features/habits/` con `api.ts` (CRUD + `setHabitActive` + eventos), `streak.ts` (`habitDays` pura sobre `lib/dates.ts`), `schemas.ts` y `habit-form.tsx`. `/habits`: lista de activos con días y expansión por tarjeta, archivado con confirmación (borrado duro solo sin eventos), sección de archivados con reactivar.

### T3-02 · Eventos de hábito: recaídas, riesgos y notas

- **Estado**: `Pending`
- **Depende de**: T3-01
- **Descripción**: registrar eventos sobre `gessalud_habit_events` (`relapse`/`risk`/`note`) con fecha y nota contextual (HU-061, CU-03). Una recaída reinicia el contador si el hábito tiene `reset_on_relapse`; si no, queda anotada sin reiniciar. Historial de eventos del hábito (más reciente primero) con la motivación del hábito visible para el momento de riesgo (CU-03). Sin textos culpabilizadores: una recaída se registra como dato, no como juicio (constitución §4).
- **Hecho cuando**:
  - [ ] Puedo registrar recaída/riesgo/nota desde la ficha del hábito y ver el historial (verificación del propietario → V-03).
  - [x] La recaída reinicia (o no) los días según la configuración del hábito; cubierto por tests de `habitDays`.
  - [x] Registrar un riesgo cuesta ≤ 2 toques desde la lista de hábitos (CU-03): botón "Riesgo" en cada tarjeta (toque 1) → nota opcional con la motivación visible → "Guardar" (toque 2).
- **Notas de implementación** (2026-06-12): los tres tipos de evento comparten el mismo formulario inline con la motivación del hábito mostrada (CU-03); historial dentro de la tarjeta expandida con etiqueta textual + color (RAC-04). Texto no culpabilizador al pie de la página (constitución §4).

### T3-03 · Hitos: página propia, destacado y línea temporal

- **Estado**: `Pending`
- **Depende de**: — (prioridad más baja de la iteración: se hace al final del backlog)
- **Descripción**: `src/features/milestones/` sobre `gessalud_milestones` (fecha, título, descripción, `is_featured`). **Página propia `/milestones`** enlazada desde "Más" justo encima de Perfil (decisión del propietario, 2026-06-12). Alta/edición/borrado y vista de línea temporal (HU-062). Solo un hito destacado a la vez (al destacar uno se des-destaca el anterior); el destacado alimenta el contador del dashboard (HU-011).
- **Hecho cuando**:
  - [ ] CRUD de hitos y línea temporal funcionan en `/milestones` (verificación del propietario → V-03); entrada visible en "Más" encima de Perfil (implementada).
  - [ ] Destacar un hito des-destaca el anterior. *Implementado en `setFeaturedMilestone` (limpia el destacado previo y fija el nuevo) y reflejado en la UI; sin test unitario por requerir mock del cliente supabase — queda cubierto por la verificación del propietario en V-03.*
- **Notas de implementación** (2026-06-12): `features/milestones/` (api, schemas, milestone-form) y página `/milestones` con línea temporal (más reciente arriba), estrella de destacado con `aria-pressed` y contador "Destacado · X días". Entradas añadidas en "Más" (encima de Perfil), título de cabecera y resaltado de pestaña.

### T3-04 · Dashboard: hábito principal e hito destacado

- **Estado**: `Pending`
- **Depende de**: T3-01 (la parte de hito destacado, además de T3-03)
- **Descripción**: añadir al Resumen la tarjeta del **hábito con más días acumulados** y el contador "X días desde [hito destacado]" (HU-011), conservando las tarjetas de peso de It-2 y el patrón de navegación en un toque (criterio M1). La parte de hito destacado se incorpora cuando T3-03 esté hecha (final del backlog).
- **Hecho cuando**:
  - [ ] Con hábito: tarjeta con días acumulados, navega a `/habits` en un toque (verificación del propietario → V-03).
  - [ ] Con hito destacado: contador de días, navega a `/milestones` en un toque (verificación del propietario → V-03).
  - [x] Sin hábitos ni hitos: el dashboard de It-2 se mantiene tal cual (tarjetas de peso y CTA; estado vacío solo cuando no hay peso, hábitos activos ni hito destacado).
- **Notas de implementación** (2026-06-12): hábito principal = activo con más días acumulados; tarjetas "Hábito" e "Hito destacado" con el mismo patrón visual que las de peso.

## Testing

### T3-05 · Tests de hábitos e hitos

- **Estado**: `Done` (2026-06-12)
- **Depende de**: T3-01, T3-02, T3-03
- **Descripción**: tests de las funciones puras de racha (`habitDays` con/sin recaídas, límites de fecha), de los esquemas zod nuevos y de componente del formulario de hábito (validación, envío, error sin perder datos) con la API mockeada, ampliando la base de It-2.
- **Hecho cuando**:
  - [x] `npm test` pasa con los casos nuevos: 56 tests en 10 archivos (21 nuevos — `habits/streak.test.ts`, `habits/schemas.test.ts`, `habits/habit-form.test.tsx`, `milestones/schemas.test.ts`).

## Verificación (propietario)

### T3-06 · Verificación RLS con dos cuentas

- **Estado**: `Pending`
- **Depende de**: T3-01, T3-02, T3-03
- **Descripción**: con dos cuentas de prueba, comprobar que ninguna ve los hábitos, eventos ni hitos de la otra (RLS de `gessalud_habit_trackers`, `gessalud_habit_events`, `gessalud_milestones`), siguiendo el patrón de mitigación de RT-03 (prueba en cada iteración).
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

## Documentación

### T3-07 · Cierre de iteración

- **Estado**: `Done` (2026-06-12)
- **Depende de**: todas las anteriores
- **Descripción**: changelog, `docs/04-release/it-03.md`, criterios M1/M6 marcados con evidencia en `requisitos.md`, estados finales aquí, y redacción de `tareas-iteracion-04.md` (Sueño + Deporte) según el roadmap. Con It-3 cerrada, anotar en el roadmap que el MVP queda completo.
- **Hecho cuando**:
  - [x] Los documentos actualizados y los criterios marcados con evidencia (2026-06-12). Las verificaciones del propietario (T3-01..T3-04 y T3-06) se agrupan como **V-03** en `tareas-iteracion-04.md`; el roadmap anota el MVP como completo en código a falta de V-03.

---

## Orden sugerido

1. ~~**V-02**~~ hecha al inicio de la iteración.
2. **T3-01 → T3-02** (los eventos dependen del hábito).
3. **T3-04** (tarjeta de hábito) tras T3-01; **T3-05** en paralelo con el desarrollo.
4. **T3-03** (hitos) al final del backlog; al terminarla, completar la parte de hito destacado de T3-04.
5. **T3-06** cuando haya CRUD real; **T3-07** al cierre.

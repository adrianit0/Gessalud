# Tareas — Iteración 17: Racha del diario de comida

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-12-18).
> Objetivo: motivar a no saltarse el diario de comida con una racha de días seguidos registrando, visible al abrir la app (el Diario es la página de inicio).
>
> **Estados posibles**: `Pending` · `Done`. Sin cambios de backend: no hay SQL ni funciones que aplicar.

## Decisiones (2026-12-18)

- **D17-1**: un día cuenta cuando tiene **al menos una entrada viva** en el diario de comida (la misma regla que el check de la tira semanal). Ni la actividad física ni las notas cuentan. Los días posteriores a hoy no cuentan.
- **D17-2**: la racha sigue viva **hasta que acaba el día**: si hoy aún no hay nada, se cuenta hasta ayer y se avisa «en riesgo».
- **D17-3**: **solo ayer se puede recuperar**: si ayer quedó vacío y anteayer no, la tarjeta ofrece «Completar ayer» (abre ayer en el diario). Rellenar días pasados completa el diario, que es lo que se busca; con dos días vacíos la racha empieza de cero.
- **D17-4**: se calcula **en el móvil** desde Dexie (fechas de `diaryEntries`), sin backend: funciona sin conexión, no gasta invocaciones de Edge Functions y, tras sincronizar, es la misma en todos los dispositivos.
- **D17-5**: hitos en 3, 7, 14, 30, 60, 100, 180 y 365 días (conseguidos según la mejor racha).
- **D17-6**: mensajes siempre con una acción para hoy, nunca de culpa. Celebración arriba de la pantalla cuando el primer registro de hoy alarga la racha (no tapa el «Deshacer» de abajo).
- **D17-7**: color nuevo `streak` (`#FFB27A`, AA sobre tarjetas), añadido al ADR-002.

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| T17-01 | Cálculo puro (`features/diary/streak.ts`): racha actual, mejor, en riesgo, recuperable, total, siguiente hito, calendario de 4 semanas y mensajes | Frontend (datos) | Done (tests) |
| T17-02 | `useDiaryStreak(today)` en `local-hooks.ts` (lectura reactiva de Dexie) | Frontend (datos) | Done |
| T17-03 | Tarjeta «Racha del diario» bajo la tira semanal: llama, días, récord, mensaje, barra al siguiente hito y «Completar ayer» | Frontend | Done (tests) |
| T17-04 | Hoja «Ver racha»: racha actual, mejor racha, días registrados, últimas 4 semanas e hitos | Frontend | Done (tests) |
| T17-05 | Aviso de celebración al alargar la racha (hito con mensaje propio) | Frontend | Done |
| T17-06 | Token `streak` en `globals.css` + ADR-002 | Diseño | Done |
| T17-07 | Tests: 337 en total (20 nuevos) | Testing | Done |
| T17-08 | Verificación del propietario | Verificación | Pending |

## Verificación (propietario) — T17-08

1. Generar la APK (no hay SQL ni funciones nuevas).
2. Abrir la app con días seguidos registrados: la tarjeta «Racha del diario» muestra los días, el récord y la barra al siguiente hito; la llama está encendida si hoy ya hay algo.
3. Un día sin registrar aún: llama apagada en naranja y aviso amarillo «Registra algo hoy para no perder tu racha…». Registrar un alimento → aparece arriba «¡Racha de N días!» (o el hito) y la llama se enciende.
4. Deshacer ese registro → vuelve el aviso «en riesgo».
5. Con ayer vacío: «Completar ayer» abre ayer; al registrar algo allí la racha se suma de nuevo.
6. «Ver racha»: calendario de 4 semanas con los días registrados en naranja, hoy con anillo, e hitos conseguidos marcados.
7. Modo avión: todo lo anterior funciona igual.
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

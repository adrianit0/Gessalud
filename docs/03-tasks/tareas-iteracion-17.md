# Tareas — Iteración 17: Racha del diario de comida

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-12-18).
> Objetivo: motivar a no saltarse el diario de comida con una racha de días seguidos registrando, siempre a la vista en la cabecera.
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
- **D17-8** (propietario, 2026-12-18): el Diario solo muestra información del diario. La tarjeta de racha va **arriba de «Resumen»**, y en la **cabecera de todas las páginas** hay una llama con los días de racha, a la izquierda de «Actualizar» (lleva a Resumen). La celebración sale desde la cabecera, así funciona registre donde registre.

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| T17-01 | Cálculo puro (`features/diary/streak.ts`): racha actual, mejor, en riesgo, recuperable, total, siguiente hito, calendario de 4 semanas y mensajes | Frontend (datos) | Done (tests) |
| T17-02 | `useDiaryStreak(today)` en `local-hooks.ts` (lectura reactiva de Dexie) | Frontend (datos) | Done |
| T17-03 | Tarjeta «Racha del diario» arriba de Resumen: llama, días, récord, mensaje, barra al siguiente hito y «Completar ayer» (abre ayer en el Diario) | Frontend | Done (tests) |
| T17-09 | Llama con los días en la cabecera, a la izquierda de «Actualizar», enlazando a Resumen; celebración desde la cabecera | Frontend | Done (tests) |
| T17-04 | Hoja «Ver racha»: racha actual, mejor racha, días registrados, últimas 4 semanas e hitos | Frontend | Done (tests) |
| T17-05 | Aviso de celebración al alargar la racha (hito con mensaje propio) | Frontend | Done |
| T17-06 | Token `streak` en `globals.css` + ADR-002 | Diseño | Done |
| T17-07 | Tests: 341 en total (24 nuevos) | Testing | Done |
| T17-08 | Verificación del propietario | Verificación | Pending |

## Verificación (propietario) — T17-08

1. Generar la APK (no hay SQL ni funciones nuevas).
2. Abrir la app con días seguidos registrados: en la cabecera, a la izquierda de «Actualizar», aparece la llama con los días (rellena si hoy ya hay algo). El Diario no muestra nada de la racha.
3. Pulsar la llama → «Resumen», con la tarjeta «Racha del diario» arriba: días, récord y barra al siguiente hito.
4. Un día sin registrar aún: llama solo con contorno y, en Resumen, aviso amarillo «Registra algo hoy para no perder tu racha…». Registrar un alimento (desde el Diario o el Escáner) → aparece arriba «¡Racha de N días!» (o el hito) y la llama se rellena. Deshacer → vuelve el contorno.
5. Con ayer vacío: en Resumen, «Completar ayer» abre el Diario en ayer; al registrar algo allí la racha se suma de nuevo.
6. «Ver racha»: calendario de 4 semanas con los días registrados en naranja, hoy con anillo, e hitos conseguidos marcados.
7. Modo avión: todo lo anterior funciona igual.
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

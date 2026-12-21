# Tareas — Iteración 19: Gimnasio (entrenamiento de fuerza)

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-12-21).
> Objetivo: rutinas propias por días, entrenar desde el móvil sin conexión viendo la última vez, registrar series en pocos toques, sustituir ejercicios, ver la progresión y registrar la sesión en Deporte.
> Encargo: `docs/01-specs/prompt-gimnasio.md` (DG-1..DG-10). Especificación: `docs/01-specs/gimnasio.md`. ADR-010.
>
> **Estados posibles**: `Pending` · `Done`. Backend: `script-017.sql` y tres Edge Functions nuevas, que **aplica y despliega el propietario**.

## Decisiones de la sesión (2026-12-21)

Las del propietario son DG-1..DG-10 (`prompt-gimnasio.md` §11). Detalles de implementación:

- **D19-1**: el «Finalizar» guarda el entrenamiento **en el paso 1** (fecha y duración confirmadas) y borra el borrador en la misma transacción; el paso 2 solo crea, si se quiere, el registro de Deporte y lo enlaza. Así, cerrar la app en el paso 2 no pierde nada. La subida se pide al terminar el paso 2 (o al salir): 1 invocación sin Deporte, 2 con Deporte.
- **D19-2**: lo que se escribe en la rutina durante un entrenamiento («Cambiar también en la rutina» al sustituir) se guarda en el móvil al momento y **se sube con el entrenamiento** al finalizar, para mantener 0 invocaciones durante la sesión. Igual con «Actualizar la rutina con los pesos de hoy» (DG-6), que es una casilla del paso 1, desmarcada por defecto; guarda el mayor peso hecho de cada ejercicio superado (también si la rutina no tenía peso).
- **D19-3**: el editor de una rutina guarda cada cambio en el móvil y **sube una sola vez al cerrarlo** («Listo», «Mis rutinas» o salir de la página). Crear, borrar o reordenar rutinas y crear o editar ejercicios suben al momento (1 invocación).
- **D19-4**: los valores de las series se guardan **tal como se escriben** (coma decimal incluida) en el borrador; un peso vacío es peso corporal (0) y una serie solo se marca con repeticiones 1–100 y peso 0–500. «Quitar la última» deja siempre una serie en el entrenamiento en curso; «Añadir serie» copia la anterior, hasta 20.
- **D19-5**: en la rutina el peso es opcional (vacío = sin fijar, 0 = peso corporal); un ejercicio añadido a un día empieza en 3 × 10 sin peso.
- **D19-6**: «Siguiente» con el ejercicio sin empezar o incompleto pide confirmación; en el último ejercicio el botón es «Finalizar entrenamiento» y abre la hoja directamente (el resumen ya dice cuántas series se hicieron).
- **D19-7**: sustituir conserva las series y repeticiones previstas y toma como peso el de la mejor serie de su última vez; si ya había series hechas del original, se pide confirmación y se quitan. Volver al ejercicio original deja de contar como sustitución.
- **D19-8**: deporte preseleccionado al registrar (DG-5): el del último entrenamiento registrado; si no, un deporte propio cuyo nombre contenga «gimnasio» o «gym»; si no, el «Gimnasio» global (sin kcal: aviso y enlace a «Mis deportes»).
- **D19-9**: editar un entrenamiento terminado (series, fecha, duración) **no cambia** su registro de Deporte (se avisa: se edita allí). Borrarlo pregunta si se borra también su actividad; «Deshacer» restaura ambos.
- **D19-10**: el nombre de un ejercicio propio no puede repetir el de otro ejercicio vivo (global o propio) en el móvil; en el servidor el choque entre propios recibe sufijo ` (2)`.
- **D19-11**: «Última vez» y el historial salen de `gymWorkouts` en el móvil; la mejor serie es la de más peso y, a igualdad, más repeticiones.

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| T19-01 | Especificación `gimnasio.md`, ADR-010, requisitos (M9, HU-100..HU-109), roadmap, modelo de datos, ampliación de ADR-007 | Documentación | Done |
| T19-02 | `script-017.sql`: 3 tablas, triggers, RLS, índices, upserts y semilla de 63 ejercicios | Backend (SQL) | Done (código) · aplicar: propietario |
| T19-03 | Edge Functions `gessalud-gym-exercises`, `gessalud-gym-routines`, `gessalud-gym-workouts` (`GET ?since` + `PUT { items }`) | Backend (funciones) | Done (código) · desplegar: propietario |
| T19-04 | Dexie v6 (`gymExercises`, `gymRoutines`, `gymWorkouts`, `activeWorkout` solo local), `SYNC_ORDER`, `features/gym/api.ts` | Frontend (datos) | Done (tests) |
| T19-05 | Lógica pura: borrador, series, estados, cómo terminó, duración propuesta, sustitución, pesos de hoy (`active-workout.ts`); historial (`history.ts`); sugerencias y filtros (`selection.ts`) | Frontend (datos) | Done (tests) |
| T19-06 | Repositorio local (`repository.ts`) y esquemas zod | Frontend (datos) | Done (tests) |
| T19-07 | `/gym-routines`: lista, ↑ ↓, borrar con deshacer, editor de días y ejercicios | Frontend | Done |
| T19-08 | `/gym-exercises`: catálogo con búsqueda y filtros, ejercicios propios, historial | Frontend | Done |
| T19-09 | `/gym` y `/gym-workout`: comenzar, series, Anterior · Lista · Siguiente, sustituir, finalizar en dos pasos y registro en Deporte; aviso de entrenamiento abierto | Frontend | Done (tests de componentes) |
| T19-10 | Navegación: «Gimnasio» en Más (con «En curso» y aviso), «Mis deportes» con icono nuevo, enlace en Deporte, títulos | Frontend | Done |
| T19-11 | Tests: 415 en total (46 nuevos); lint, formato y build estático limpios | Testing | Done |
| T19-12 | Aplicar SQL, desplegar funciones, APK y verificación del propietario | Verificación | Pending |

## Verificación (propietario) — T19-12

1. Aplicar `supabase/sql/script-017.sql` **antes** de desplegar las funciones.
2. Desplegar `gessalud-gym-exercises`, `gessalud-gym-routines` y `gessalud-gym-workouts`. Generar la APK (no hay plugins nativos nuevos).
3. Abrir la app con conexión: «Más → Gimnasio → Ejercicios» muestra los 63 ejercicios. Crear uno propio, editarlo y buscarlo por nombre, grupo muscular y material.
4. «Mis rutinas»: crear una rutina con tres días con nombre propio, añadir ejercicios, reordenar días y ejercicios con ↑ ↓, fijar series, repeticiones y peso (con coma decimal). Borrar una rutina y deshacer.
5. «Gimnasio»: la rutina y el día sugeridos están elegidos; «Comenzar entrenamiento» abre el primer ejercicio con su objetivo y «Última vez».
6. Registrar series con − / + y ✓ (menos de 5 s por serie), corregir y desmarcar una, añadir y quitar la última. «Siguiente» con un ejercicio incompleto pide confirmación; «Lista» muestra pendiente / incompleto / completo.
7. «Hacer un ejercicio diferente»: el selector abre filtrado por los músculos del original; elegir otro con y sin «Cambiar también en la rutina» y comprobar la rutina.
8. Modo avión a mitad del entrenamiento y cerrar la app: al volver, «Tienes un entrenamiento sin terminar (día hh:mm)» en Gimnasio y en Más, con Continuar · Finalizar · Descartar; todo sigue ahí.
9. Finalizar: fecha y duración propuestas; con un entrenamiento abierto más de 3 h después de la última serie, aviso y duración hasta esa serie. Si se superó el peso de la rutina, la casilla «Actualizar la rutina con los pesos de hoy».
10. «Sí, registrar»: formulario de Deporte con el deporte de gimnasio, duración y kcal proporcionales (sin «Mis deportes» configurado: kcal vacías y enlace); guardar y ver la actividad en Deporte y sus kcal en el objetivo del día del Diario. Otro entrenamiento con «Ahora no» y registrarlo después desde su detalle.
11. Historial de un ejercicio (desde la pantalla del ejercicio y desde «Ejercicios»): fecha, series, peso, repeticiones, mejor serie, también por sustitución.
12. Editar un entrenamiento terminado (series, fecha, duración); borrarlo eligiendo borrar también su actividad y deshacer.
13. RLS con dos cuentas (usuario-prueba-t01 y usuario-prueba-t02): ninguna ve rutinas, entrenamientos ni ejercicios propios de la otra; ambas ven los globales y no pueden modificarlos.
14. Durante el entrenamiento no hay invocaciones de Edge Functions (panel de Supabase); al finalizar, 1 (o 2 con Deporte).
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

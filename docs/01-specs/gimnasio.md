# Especificación — Módulo Gimnasio (M9, It-19)

> Documento de Fase 2 — Especificación. Versión 1.0 (2026-12-21).
> Parte del encargo cerrado `docs/01-specs/prompt-gimnasio.md` (decisiones DG-1..DG-10 del propietario, 2026-12-21). Modelo de datos en ADR-010 y `script-017.sql`; tareas en `docs/03-tasks/tareas-iteracion-19.md`.

## 1. Objetivo

Entrenamiento de fuerza desde el móvil: rutinas propias por días, entrenar viendo la última vez, registrar series en pocos toques, sustituir ejercicios, ver la progresión de cada ejercicio y, al terminar, **registrar la sesión en el Deporte que ya existe** (sus kcal se suman al objetivo del día en el Diario).

Prioridades: sencillez, rapidez (una serie en menos de 5 s), no perder nunca datos y funcionar sin conexión.

## 2. Alcance

| Incluido (It-19) | Fuera de alcance (primera versión) |
|---|---|
| Catálogo de ejercicios global (~60) + propios, con grupos musculares y material | Horas de inicio y fin guardadas (DG-3) |
| Rutinas ilimitadas con días y ejercicios (series, repeticiones, peso) | Gráfica de progresión (DG-10) |
| Entrenamiento en curso solo en el móvil (DG-2) | Temporizador de descanso, superseries, circuitos |
| Sustituir un ejercicio (opcionalmente también en la rutina) | Ejercicios por tiempo o distancia, RPE, notas por serie, 1RM |
| Historial por ejercicio (tabla) y «Última vez» | Compartir rutinas, CSV del gimnasio |
| Finalizar con fecha + duración y registro opcional en Deporte | Entrenar en varios móviles a la vez, notificaciones |
| Editar y borrar (con deshacer) entrenamientos terminados | Clasificación aeróbico / anaeróbico, acceso desde el «+» (DG-9) |

## 3. Modelo de datos

Ver ADR-010. Resumen:

- `gessalud_gym_exercises`: `user_id` nullable (null = global, solo lectura), `name` (1–60), `primary_muscles text[]` (≥ 1), `secondary_muscles text[]`, `equipment` opcional.
- `gessalud_gym_routines`: `name` (1–60), `position`, `days jsonb` = `[{ id, name, exercises: [{ id, exerciseId, sets, reps, weightKg }] }]`.
- `gessalud_gym_workouts`: `routine_id?`, `day_id?`, copias `routine_name`, `day_name`, `performed_on date`, `duration_minutes` (1–1440), `exercises jsonb` = `[{ exerciseId, exerciseName, replacedExerciseId, planned: { sets, reps, weightKg }, sets: [{ weightKg, reps }] }]`, `activity_log_id?`.
- Todas sincronizables (ADR-007): `id` del dispositivo, `updated_at` del dispositivo (LWW), `synced_at` por trigger, `deleted_at` (borrado lógico), RLS de propietario, `gessalud_upsert_gym_<recurso>(jsonb)`.

Listas cerradas (SQL `check` + constante en `features/gym/catalog.ts`):

| Grupo muscular | Clave | | Material | Clave |
|---|---|---|---|---|
| Pecho | `chest` | | Barra | `barbell` |
| Espalda | `back` | | Mancuernas | `dumbbell` |
| Hombros | `shoulders` | | Máquina | `machine` |
| Bíceps | `biceps` | | Polea | `cable` |
| Tríceps | `triceps` | | Peso corporal | `bodyweight` |
| Antebrazos | `forearms` | | Otro | `other` |
| Abdomen | `abs` | | | |
| Lumbares | `lower_back` | | | |
| Glúteos | `glutes` | | | |
| Cuádriceps | `quads` | | | |
| Isquiotibiales | `hamstrings` | | | |
| Gemelos | `calves` | | | |
| Aductores | `adductors` | | | |

Límites: series 1–20, repeticiones 1–100, peso 0–500 kg con decimales (0 = peso corporal; en la rutina el peso puede quedar vacío), nombres 1–60 caracteres, duración 1–1440 min.

## 4. Datos en el móvil y coste

- Dexie versión 6: `gymExercises`, `gymRoutines`, `gymWorkouts` (sincronizan) y `activeWorkout` (**solo local**, un registro `current`; DG-2).
- `SYNC_ORDER`: … `activityTypes`, `activityLogs`, `gymExercises`, `gymRoutines`, `gymWorkouts`, `savedMeals` …
- Edge Functions: `gessalud-gym-exercises`, `gessalud-gym-routines`, `gessalud-gym-workouts` (`GET ?since` + `PUT { items }`).

| Acción | Invocaciones |
|---|---|
| Pasada completa (abrir la app, «Actualizar») | 12 descargas (antes 9) |
| Durante el entrenamiento | **0** |
| Finalizar sin registrar en Deporte | 1 subida (entrenamientos) |
| Finalizar registrando en Deporte | 2 subidas (Deporte + entrenamientos) |
| Editar una rutina (desde que se abre hasta «Listo») | 1 subida |
| Crear, borrar o reordenar rutinas; crear o editar un ejercicio | 1 subida |

## 5. Pantallas

| Ruta | Contenido |
|---|---|
| `/gym` | Aviso de entrenamiento en curso (Continuar · Finalizar · Descartar), rutina y día sugeridos, «Comenzar entrenamiento», últimos entrenamientos (ver, editar, registrar en el diario, borrar con deshacer), enlaces a «Mis rutinas» y «Ejercicios» |
| `/gym-routines` | Lista de rutinas (crear, ↑ ↓, borrar con deshacer) y editor de una rutina (nombre, días con ↑ ↓, ejercicios con ↑ ↓ y series × repeticiones · peso) |
| `/gym-exercises` | Catálogo con búsqueda, filtro por grupo muscular y material; crear, editar y borrar ejercicios propios; historial de cada ejercicio |
| `/gym-workout` | Entrenamiento activo y finalización en dos pasos |

Más: entrada «Gimnasio» (icono `Dumbbell`, «En curso» si hay un entrenamiento abierto, y el mismo aviso arriba); «Mis deportes» pasa al icono `SlidersHorizontal`. Deporte: enlace «Gimnasio» junto a «Mis deportes». Sin rutas dinámicas: los detalles se abren con estado de la página.

## 6. Historias de usuario

- **HU-100** Rutinas: crear, renombrar, borrar (con deshacer) y reordenar rutinas ilimitadas; una rutina nueva trae un «Día 1» vacío.
- **HU-101** Días y ejercicios: días ilimitados con nombre libre, reordenables; en cada día añadir ejercicios del catálogo, reordenarlos y fijar series, repeticiones y peso inicial.
- **HU-102** Comenzar: con la rutina usada la última vez y el día siguiente al último hecho preseleccionados, empezar con un toque; un solo entrenamiento en curso.
- **HU-103** Registrar series: ver objetivo y «Última vez», ajustar peso (± 2,5 kg) y repeticiones (± 1), marcar ✓, corregir o desmarcar cualquier serie, añadir o quitar la última; todo se guarda en el móvil en cada cambio.
- **HU-104** Navegar: Anterior · Lista · Siguiente; la lista muestra pendiente / incompleto / completo; pasar un ejercicio incompleto pide confirmación; entrenamiento olvidado: Continuar · Finalizar · Descartar.
- **HU-105** Sustituir: elegir otro ejercicio con los grupos musculares del original preseleccionados; misma posición, mismas series y repeticiones, peso de su última vez; opcionalmente también en la rutina.
- **HU-106** Historial: por ejercicio, cada día con sus series y la mejor serie, también cuando entró por sustitución.
- **HU-107** Finalizar: confirmar fecha (nunca futura) y duración propuesta (corregida si se olvidó finalizar); no se guarda ninguna hora.
- **HU-108** Registrar en Deporte: formulario de Deporte prellenado (deporte de gimnasio, fecha, duración, kcal proporcionales, cómo terminó sugerido) o «Ahora no» y registrarlo después desde el detalle.
- **HU-109** Después: abrir, editar (series, fecha, duración) y borrar con deshacer un entrenamiento; al borrar se pregunta si se borra también su actividad.

## 7. Reglas de cálculo (lógica pura, `features/gym/`)

- **Estado de un ejercicio**: series hechas = 0 → pendiente; < previstas → incompleto; ≥ previstas → completo.
- **Cómo terminó sugerido**: total de series hechas frente a previstas: iguales → Completo; menos → Parcial; más → Excedido.
- **Duración propuesta**: ahora − inicio (redondeo al minuto, 1–1440). Si han pasado **más de 3 h desde la última serie marcada**, última serie − inicio y aviso visible (DG-7).
- **Día sugerido**: el siguiente (en orden circular) al último día hecho de esa rutina; si no hay ninguno o ya no existe, el primero.
- **Rutina preseleccionada**: la del entrenamiento más reciente si sigue existiendo; si no, la primera de la lista.
- **Historial**: entrenamientos no borrados que contienen el ejercicio con al menos una serie; más reciente arriba (fecha y, a igualdad, creación). Mejor serie = mayor peso y, a igualdad, más repeticiones.
- **Última vez** = primera fila del historial (el entrenamiento en curso nunca está en `gymWorkouts`).
- **Deporte preseleccionado** (DG-5): el del último entrenamiento registrado en Deporte si sigue vivo; si no, un deporte propio cuyo nombre contenga «gimnasio» o «gym»; si no, el «Gimnasio» global. kcal = `caloriesForDuration` de ese deporte; sin kcal configuradas, vacías y enlace «Configura duración y kcal en Mis deportes».
- **Actualizar la rutina con los pesos de hoy** (DG-6): se ofrece al finalizar si algún ejercicio que sigue en la rutina tiene una serie hecha con más peso que el de la rutina; se guarda el mayor peso hecho.

## 8. Criterios de aceptación

Los de `prompt-gimnasio.md` §13, copiados en `requisitos.md` (M9 Gimnasio) y verificados en T19-12.

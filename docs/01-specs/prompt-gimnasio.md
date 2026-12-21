# Prompt — Módulo Gimnasio (entrenamiento de fuerza)

> Versión cerrada 2026-12-21. Adaptación del prompt genérico «Módulo de Entrenamiento Anaeróbico – Gimnasio» a Gessalud. El propietario cerró todas las decisiones (§11) el 2026-12-21: este texto es el encargo para la sesión que desarrolle el módulo.

---

## 0. Cómo trabajar (reglas del proyecto)

1. **Lee antes de nada**: `docs/00-constitution/constitucion.md`, `arquitectura.md`, ADR-002 (paleta), ADR-005 (caché), ADR-006 (una Edge Function por recurso), ADR-007 (offline-first con Dexie) y este documento.
2. **Spec Driven Development** (constitución §11). Antes del código se entregan:
   - Especificación `docs/01-specs/gimnasio.md` (a partir de este prompt, con las decisiones ya resueltas).
   - **ADR-010** — modelo de datos del gimnasio y ampliación de ADR-007 (3 recursos nuevos + borrador local).
   - `requisitos.md`: módulo **M9 Gimnasio**, historias **HU-100..HU-109** y criterios de aceptación.
   - `roadmap.md`: el módulo entero en **una sola iteración, It-19** (DG-1).
   - `modelo-de-datos.md`, `docs/03-tasks/tareas-iteracion-19.md` (decisiones `D19-n`, tareas `T19-nn`, verificación del propietario) y `docs/changelog/CHANGELOG.md`.
3. **Prohibido conectar a Supabase** (constitución §8.7): ni SQL, ni despliegues, ni invocaciones. Se entrega `supabase/sql/script-017.sql` (nuevo; no se tocan los anteriores) y las funciones `supabase/functions/gessalud-gym-*`. **El propietario aplica el SQL, despliega, verifica y hace los commits.**
4. **Frontend**: seguir la skill `modern-front`. Next.js 16 con cambios incompatibles: leer `app/node_modules/next/dist/docs/` antes de escribir código. Export estático: **sin rutas dinámicas** (el detalle se abre con estado de la página, como en Recetas). Tokens de color de `globals.css` (ADR-002), botones de al menos `min-h-11`, mobile first.
5. Documentación y textos de la interfaz en **español**; identificadores y código en **inglés**. Tests con **Vitest** (+ `fake-indexeddb` para Dexie).
6. **Repo público**: ejemplos y semillas con datos ficticios y genéricos.
7. **Cuota de Edge Functions** (500.000/mes compartidas): contar las invocaciones de cada acción. Nada de sincronizar por foco, visibilidad o intervalos nuevos.

## 1. Objetivo

Añadir a Gessalud un módulo **Gimnasio** para entrenamiento de fuerza: crear rutinas propias organizadas por días, entrenar con ellas desde el móvil viendo lo que se hizo la última vez, registrar series (peso y repeticiones) en pocos toques, sustituir ejercicios, consultar la progresión de cada ejercicio y, al terminar, **registrar la sesión en el Deporte que ya existe** (y por tanto sumar sus kcal al objetivo del día en el Diario).

Prioridades, por este orden: **sencillez, rapidez en el gimnasio (registro de una serie < 5 s), no perder nunca datos, funcionar sin conexión** (en muchos gimnasios no hay cobertura).

## 2. Encaje con lo que ya existe (reutilizar, no duplicar)

| Lo que pide el módulo | Lo que ya hay en Gessalud | Cómo se usa |
|---|---|---|
| Registrar la sesión en el diario de actividad física | `gessalud_activity_logs`, `ActivityForm`, `createActivityLog` (`features/activity/`) | Se crea **un registro de Deporte** con el formulario existente, prellenado. Nada de tablas ni formularios paralelos. |
| «Tipo: Anaeróbico · Categoría: Gimnasio» | No existe tipo ni categoría: un registro tiene un **deporte** (`gessalud_activity_types`). Ya hay un deporte global **«Gimnasio»** (semilla de `script-002.sql`) | El registro se hace con el deporte «Gimnasio» (ver DG-4). |
| Calorías predeterminadas «de los ajustes» | **«Mis deportes»**: cada deporte propio guarda duración y kcal de una sesión; `caloriesForDuration` las escala por minutos. Los deportes globales no tienen kcal | Las kcal salen del deporte elegido, proporcionales a la duración (ver DG-5). |
| Fecha y hora de inicio y fin | El registro de Deporte **solo guarda el día** (`performed_at` al mediodía local) y la duración | **No se guardan horas en ningún sitio** (DG-3): ni el entrenamiento ni Deporte. Se guardan el **día** y la **duración en minutos**. La hora de inicio solo existe en el borrador local mientras se entrena, para el cronómetro y para proponer la duración. |
| Forma en que terminó | `completion`: Parcial / Completo / Excedido | Se **sugiere** según las series hechas frente a las previstas; el usuario puede cambiarla. |
| Calidad 1–5 estrellas y nota | `quality`, `note` | Igual que en Deporte. |
| Conservar datos aunque se cierre la app | Dexie por usuario (`features/diary/local-db.ts`), cola de sincronización, LWW (ADR-007) | Tablas locales nuevas; el entrenamiento en curso vive en el móvil (ver DG-2). |
| Componentes | `BottomSheet`, `EmptyState`, `FormField`, `UndoToast`, Recharts (ADR-004) | Se reutilizan; nada de librerías nuevas (tampoco *drag & drop*: se reordena con botones ↑ ↓). |
| Navegación | Pestaña «Más» y `moreSection` de `bottom-nav.tsx` | Entrada «Gimnasio» en Más y enlace desde Deporte. |
| Unidades | La app trabaja en kg (la preferencia `unitSystem` del perfil no se usa en ningún módulo) | Pesos en **kg** con decimales (coma o punto). |

## 3. Modelo de datos (`script-017.sql`)

Tres tablas nuevas, con el patrón de los recursos sincronizables de ADR-007: `id` generado en el dispositivo, `updated_at` (lo pone el dispositivo, decide conflictos), `synced_at` (trigger, cursor de descarga), `deleted_at` (borrado lógico), RLS de propietario y función `gessalud_upsert_<recurso>(jsonb)` (`security invoker`, `user_id` desde `auth.uid()`).

### 3.1 `gessalud_gym_exercises` — catálogo de ejercicios (global + propio)
- `user_id` nullable (**null = global, solo lectura**, como `gessalud_activity_types`), `name`, `primary_muscles text[]` (al menos uno), `secondary_muscles text[]`, `equipment text` opcional.
- Grupos musculares (lista cerrada, `check` en SQL y constante en el cliente): `chest` Pecho, `back` Espalda, `shoulders` Hombros, `biceps` Bíceps, `triceps` Tríceps, `forearms` Antebrazos, `abs` Abdomen, `lower_back` Lumbares, `glutes` Glúteos, `quads` Cuádriceps, `hamstrings` Isquiotibiales, `calves` Gemelos, `adductors` Aductores.
- Material: `barbell` Barra, `dumbbell` Mancuernas, `machine` Máquina, `cable` Polea, `bodyweight` Peso corporal, `other` Otro.
- **Semilla global** de unos 60 ejercicios habituales en español (ver DG-8). Nombre repetido en ejercicios propios: sufijo ` (2)` como en deportes.

### 3.2 `gessalud_gym_routines` — rutinas (configuración)
- `name`, `position` (orden de la lista), `days jsonb` y borrado lógico.
- `days`: `[{ id, name, exercises: [{ id, exerciseId, sets, reps, weightKg }] }]` en orden. Se sincroniza **como un único registro**, igual que los ítems de las comidas guardadas. Sin límite de días ni de ejercicios.
- Límites de validación: series 1–20, repeticiones 1–100, peso 0–500 kg (0 = peso corporal), nombres de 1 a 60 caracteres.

### 3.3 `gessalud_gym_workouts` — entrenamientos realizados (resultados)
- `routine_id`, `day_id` (referencias sin clave foránea: la rutina puede borrarse o cambiar) y **copias** `routine_name`, `day_name` (el histórico no cambia si se edita la rutina, como el diario con HU-085).
- `performed_on date` (día del entrenamiento) y `duration_minutes` (1–1440, la confirmada por el usuario). **Sin horas** (DG-3).
- `exercises jsonb`: `[{ exerciseId, exerciseName (copia), replacedExerciseId?, planned: { sets, reps, weightKg }, sets: [{ weightKg, reps }] }]` en el orden de la sesión (solo las series marcadas como hechas).
- `activity_log_id` nullable: el registro de Deporte creado al finalizar (sin clave foránea, para que la sincronización no dependa del orden). Evita duplicados: un entrenamiento tiene como mucho un registro de Deporte.
- **Configuración y resultados quedan separados**: cambiar una rutina nunca toca entrenamientos pasados.

## 4. Datos en el móvil y sincronización

- **Dexie versión 6**: tablas `gymExercises`, `gymRoutines`, `gymWorkouts` (nuevos `SyncTable`) y `activeWorkout` (**solo local**, no sincroniza, como `scannedProducts`; DG-2). El borrador guarda la hora de inicio y la hora de cada serie marcada solo para el cronómetro y para proponer la duración; al finalizar se descartan.
- `SYNC_ORDER`: `… activityTypes, activityLogs, gymExercises, gymRoutines, gymWorkouts, savedMeals …`.
- Edge Functions nuevas (`_shared/sync-resource.ts`, `GET ?since` + `PUT { items }`): `gessalud-gym-exercises`, `gessalud-gym-routines`, `gessalud-gym-workouts`.
- **Coste en invocaciones**: la pasada completa (al abrir la app o «Actualizar») pasa de 9 a 12 descargas. Durante el entrenamiento: **0 invocaciones** (DG-2). Al finalizar: 1 subida de entrenamientos + 1 de Deporte si se registra en el diario. Editar una rutina: 1 subida.
- Las pantallas leen con `useLiveQuery` (hooks en `features/diary/local-hooks.ts` o en `features/gym/`), no con `useResource`.

## 5. Pantallas

Nuevo módulo `app/src/features/gym/` y cuatro rutas, todas en la sección «Más»:

| Ruta | Contenido |
|---|---|
| `/gym` | Inicio: aviso de entrenamiento en curso, elegir rutina y día, **«Comenzar entrenamiento»**, últimos entrenamientos (ver, editar, borrar con deshacer), enlaces a «Mis rutinas» y «Ejercicios». |
| `/gym-routines` | Crear, editar, borrar y reordenar rutinas; días dentro de cada rutina; ejercicios de cada día con series, repeticiones y peso. |
| `/gym-exercises` | Catálogo con búsqueda y filtro por grupo muscular y material; crear y editar ejercicios propios; abrir el historial de un ejercicio. |
| `/gym-workout` | Entrenamiento activo y finalización. |

Más: entrada «Gimnasio» (icono `Dumbbell`; «Mis deportes» pasa a otro icono) que muestra «En curso» si hay un entrenamiento abierto. Deporte: enlace «Gimnasio» junto a «Mis deportes». Estados vacíos cuidados en cada pantalla («Crea tu primera rutina…»).

## 6. Rutinas (HU-100, HU-101)

- Rutinas ilimitadas con nombre propio; editar, borrar (lógico, con deshacer) y reordenar (↑ ↓).
- Días o sesiones ilimitados con nombre libre («Día A · Pecho y tríceps»), reordenables.
- En cada día, añadir ejercicios desde el catálogo (mismo selector que la sustitución, §8), reordenarlos y fijar **series, repeticiones objetivo y peso inicial** de cada uno.
- Nada obligatorio salvo el nombre: una rutina recién creada ya tiene un «Día 1» vacío para empezar a añadir ejercicios.

## 7. Entrenar (HU-102..HU-104)

### 7.1 Comenzar
- En `/gym`: rutina (la última usada, preseleccionada) → día (chips; se sugiere el siguiente al último hecho de esa rutina) → «Comenzar entrenamiento». **Un solo toque** en el caso habitual.
- Al comenzar se copia el plan del día en `activeWorkout` y se anota la hora de inicio (solo en el borrador). Se abre el primer ejercicio.
- Solo puede haber **un entrenamiento en curso**; si ya hay uno, «Comenzar» ofrece continuarlo.

### 7.2 Pantalla del ejercicio
- Cabecera: rutina · día, tiempo transcurrido, «Ejercicio 2 de 6».
- Nombre del ejercicio y objetivo («3 × 10 · 40 kg»).
- **Última vez** (fecha y series: «12 dic · 40×10 · 40×9 · 40×8») y botón «Ver historial» (hoja con el historial completo, §9).
- **Series** en filas: número, peso (campo decimal con − / + de 2,5 kg), repeticiones (− / + de 1) y botón ✓ «hecha». Valores iniciales: los de la rutina (DG-6). Marcar ✓ anota la hora en el borrador (para proponer la duración, §10). Cualquier serie se puede editar o desmarcar en cualquier momento; «Añadir serie» y quitar la última.
- Los cambios **no tocan la rutina** (salvo lo que diga DG-6 al finalizar).
- Todo se guarda en `activeWorkout` en cada cambio: cerrar la app, cambiar de pantalla o quedarse sin batería no pierde nada.

### 7.3 Navegación
- Barra fija inferior: **Anterior · Lista · Siguiente**.
- «Lista»: hoja con todos los ejercicios y su estado (pendiente / incompleto / completo, calculado: series hechas frente a previstas). Tocar uno lo abre con sus series editables; así se cubre también «modificar ejercicio».
- «Siguiente» con el ejercicio actual sin empezar o incompleto: confirmación «Este ejercicio está incompleto. ¿Pasar al siguiente?» (mismo patrón de confirmación que el resto de la app). Lo registrado se conserva.
- En el último ejercicio, «Siguiente» se convierte en «Finalizar entrenamiento». «Finalizar» también está siempre disponible en la cabecera.

### 7.4 Entrenamientos abiertos por error
- Al entrar en `/gym` (o en «Más») con un entrenamiento abierto: «Tienes un entrenamiento sin terminar (lunes 18:05)» → **Continuar · Finalizar · Descartar** (descartar pide confirmación).

## 8. Sustituir un ejercicio (HU-105)

- Botón «Hacer un ejercicio diferente» en la pantalla del ejercicio.
- Selector en hoja inferior: filtros preseleccionados con los **grupos musculares principales** del ejercicio original; se pueden quitar o cambiar, filtrar por material y buscar por nombre. Un toque elige.
- El nuevo ejercicio ocupa **la misma posición**; conserva las series y repeticiones previstas del original y toma como peso el de su última vez (o vacío). Se guarda `replacedExerciseId` y, si ya había series hechas del original, se pide confirmación.
- Casilla «Cambiar también en la rutina» (desmarcada por defecto): si se marca, la rutina guardada se actualiza al momento.

## 9. Historial y progresión (HU-106)

- Calculado **en el móvil** a partir de `gymWorkouts` (sin backend, funciona sin conexión).
- Por ejercicio: lista por fecha (más reciente arriba) con cada serie (número, peso, repeticiones) y la **mejor serie** de cada día. Incluye los entrenamientos donde entró por sustitución. Solo cuentan las series marcadas como hechas.
- «Última vez» = el entrenamiento finalizado más reciente que contiene el ejercicio (sin contar el actual).
- Accesible desde la pantalla del ejercicio («Ver historial») y desde `/gym-exercises`. Gráfica opcional (DG-10).

## 10. Finalizar y registrar en el diario (HU-107..HU-109)

Una hoja en dos pasos, sin pantallas intermedias:

**Paso 1 — «¡Entrenamiento completado!»** con un resumen (ejercicios, series hechas) y dos datos a confirmar (DG-3: sin horas):
- **Fecha**: el día en que se empezó; editable, nunca futura.
- **Duración en minutos**: se propone ahora − inicio. Si han pasado más de 3 h desde la última serie marcada (se olvidó finalizar), se propone en su lugar última serie − inicio, con un aviso visible (DG-7). Siempre editable; 1–1440 min.
- Lo que se guarda es **lo confirmado**, no el tiempo transcurrido hasta pulsar el botón.

**Paso 2 — «¿Registrar en tu actividad física?»**
- **Sí**: se muestra el `ActivityForm` existente prellenado: deporte «Gimnasio» (DG-4/DG-5), fecha y duración del paso 1, kcal proporcionales a la duración (editables), cómo terminó sugerido (todas las series previstas → Completo; menos → Parcial; más → Excedido), calidad y nota.
- **Ahora no**: el entrenamiento se guarda igual en el historial del gimnasio. Desde su detalle queda «Registrar en el diario» mientras no tenga registro de Deporte.
- Al guardar: `activeWorkout` pasa a `gymWorkouts` (y el registro de Deporte, si lo hay, con su id en `activity_log_id`). Un registro de Deporte borrado en Deporte deja el entrenamiento como «no registrado».

**Después**: un entrenamiento terminado se puede abrir y editar (series, fecha, duración). Borrarlo (con deshacer) pregunta si se borra también su actividad del diario.

## 11. Decisiones del propietario (todas cerradas, 2026-12-21)

| ID | Decisión | Estado |
|---|---|---|
| **DG-1** | ¿Una iteración o varias? | ✅ **Una sola iteración, It-19** (propietario, 2026-12-21). |
| **DG-2** | ¿El entrenamiento en curso se sincroniza en cada cambio o vive solo en el móvil hasta finalizar? | ✅ **Solo en el móvil** (propietario, 2026-12-21): 0 invocaciones durante la sesión. Asumido: no se continúa en otro móvil y se pierde si el móvil se rompe a mitad. |
| **DG-3** | ¿Dónde viven la hora de inicio y fin? | ✅ **No se guardan horas, solo el día** (propietario, 2026-12-21). Entrenamiento y Deporte guardan día + duración; las tablas de Deporte no cambian. |
| **DG-4** | «Anaeróbico / Gimnasio» | ✅ **Deporte «Gimnasio»**, sin clasificación nueva (propietario, 2026-12-21). |
| **DG-5** | kcal por defecto (el «Gimnasio» global no tiene kcal) | ✅ **De «Mis deportes»** (propietario, 2026-12-21): se usa el deporte propio de gimnasio con sus kcal proporcionales a la duración; si no lo hay, kcal vacías y enlace «Configura duración y kcal en Mis deportes». El último deporte usado para el gimnasio queda preseleccionado. |
| **DG-6** | Valores iniciales de las series y progresión | ✅ **Los de la rutina** (propietario, 2026-12-21), con «Última vez» visible. Al finalizar, si se ha superado el peso de la rutina, ofrecer «Actualizar la rutina con los pesos de hoy». |
| **DG-7** | Duración sugerida si se olvidó finalizar | ✅ **Sí** (propietario, 2026-12-21): más de 3 h sin series → duración = última serie marcada − inicio. |
| **DG-8** | Catálogo inicial | ✅ **Semilla global de unos 60 ejercicios** en `script-017.sql` + ejercicios propios (propietario, 2026-12-21). |
| **DG-9** | Accesos | ✅ (propietario, 2026-12-21) Más → «Gimnasio» y enlace desde Deporte; **sin** «Entrenar» en el botón «+» en la primera versión. |
| **DG-10** | Gráfica de progresión | ✅ **Solo la tabla** (propietario, 2026-12-21) del historial, para no agrandar la iteración única; la gráfica queda fuera de alcance. |

## 12. Fuera de alcance (primera versión)

Horas de inicio y fin guardadas (DG-3), gráfica de progresión (DG-10), temporizador de descanso, superseries y circuitos, ejercicios por tiempo o distancia (plancha, cardio), RPE y notas por serie, 1RM estimado, compartir rutinas, importar/exportar CSV del gimnasio, entrenamiento en curso en varios móviles, notificaciones, clasificación aeróbico/anaeróbico.

## 13. Criterios de aceptación (resumen)

- [ ] Creo una rutina con tres días con nombre propio, añado ejercicios del catálogo, los reordeno y fijo series, repeticiones y peso.
- [ ] Desde «Gimnasio» empiezo el día sugerido con un toque y veo el ejercicio, su objetivo y lo que hice la última vez.
- [ ] Registro una serie (peso, repeticiones, ✓) en menos de 5 segundos y puedo corregir cualquier serie después.
- [ ] Navego con Anterior / Lista / Siguiente; pasar un ejercicio incompleto pide confirmación y no borra nada.
- [ ] Sustituyo un ejercicio por otro del mismo grupo muscular sin perder la posición; la rutina solo cambia si lo marco.
- [ ] Cierro la app a mitad del entrenamiento (o en modo avión) y al volver todo sigue ahí; puedo continuar, finalizar o descartar un entrenamiento olvidado.
- [ ] Al finalizar confirmo la fecha y la duración propuesta (corregida si olvidé finalizar a tiempo); no se guarda ninguna hora.
- [ ] Si acepto, se crea **un** registro en Deporte (deporte «Gimnasio», duración, kcal editables, cómo terminó, estrellas, nota) y sus kcal se suman al objetivo del día en el Diario; si no acepto, el entrenamiento queda solo en el historial del gimnasio.
- [ ] El historial de un ejercicio muestra fecha, serie, peso y repeticiones, también de cuando entró por sustitución.
- [ ] Todo funciona sin conexión y se sincroniza al volver la red o con «Actualizar»; durante el entrenamiento no se hace ninguna petición.
- [ ] RLS comprobada con dos cuentas; tests de la lógica pura (estado de ejercicios, sugerencia de «cómo terminó», duración, historial, última vez) y de los repositorios.

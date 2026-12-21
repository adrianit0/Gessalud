# Modelo de datos inicial (Supabase / Postgres)

> Documento de Fase 2. Versión 0.8 (2026-06-14).
> `script-001.sql` documenta el esquema **preexistente** (referencia, no re-ejecutable); `script-002.sql` crea las tablas nuevas del proyecto; `script-003.sql` ajusta los campos de Sueño y Deporte (It-4) y añade el catálogo de etiquetas de sueño; **`script-004.sql` (It-5)** crea `gessalud_foods`, `gessalud_recipes` y `gessalud_recipe_ingredients` y las políticas del bucket privado `gessalud` (Storage); **`script-005.sql` (It-5, rediseño del recetario)** crea `gessalud_recipe_steps` (pasos con foto) y deja en desuso `gessalud_recipes.instructions` e `image_path`; **`script-006.sql` (It-6)** crea `gessalud_shopping_items` (lista de la compra); **`script-007.sql` (It-5, modo cocina)** crea `gessalud_recipe_ratings` (valoraciones tras cocinar); **`script-008.sql` (It-7)** amplía `gessalud_food_logs` (comida desde receta/alimento/libre + calorías instantánea) y crea `gessalud_hydration_settings` + `gessalud_hydration_logs`. Cierra el módulo M2 — ver la sección final.

## Principios

- **Toda tabla nueva del proyecto lleva el prefijo `gessalud_`** (p. ej. `gessalud_food_logs`). Las tablas preexistentes (`profiles`, `rol`, `profile_rol`) conservan su nombre y **no se modifican**.
- Todas las tablas de datos de usuario llevan `user_id uuid not null references auth.users(id) on delete cascade`.
- Todas tienen `id uuid primary key default gen_random_uuid()` y `created_at timestamptz default now()` (salvo las 1:1 o N:M, que usan su clave natural).
- **RLS habilitado en todas las tablas nuevas**, con políticas por operación limitadas a `auth.uid() = user_id`.
- Los catálogos configurables combinan valores globales (`user_id is null`, solo lectura) con valores propios del usuario.
- Sin datos personales reales en seeds; solo catálogos genéricos.

## Diagrama lógico (resumen)

```txt
auth.users 1──1 profiles ──< profile_rol >── rol          (preexistente)
auth.users 1──1 gessalud_profile_settings                 (config del perfil)
auth.users 1──< gessalud_weight_logs / gessalud_sleep_logs /
                gessalud_activity_logs / gessalud_food_logs /
                gessalud_drink_logs / gessalud_symptom_logs /
                gessalud_health_notes / gessalud_milestones /
                gessalud_health_conditions
auth.users 1──< gessalud_habit_trackers 1──< gessalud_habit_events
gessalud_symptom_logs  >── gessalud_symptom_types  (catálogo global + propio)
gessalud_activity_logs >── gessalud_activity_types (catálogo global + propio)
gessalud_sleep_logs >──< gessalud_sleep_tags        (vía gessalud_sleep_log_tags)
gessalud_food_logs >──< gessalud_food_groups       (vía gessalud_food_log_groups)
```

## Tablas preexistentes (no se modifican) — `script-001.sql` como referencia

| Tabla | Propósito | Campos clave |
|---|---|---|
| `profiles` | Perfil del usuario (1:1 con `auth.users`) | `id` (= auth.users.id), `name varchar`, `username text`, `avatar_url`, `created_at`, `updated_at` (trigger `touch_updated_at`) |
| `rol` | Catálogo de roles | `id` **integer**, `name`; debe existir la fila `'Usuario'` (la usa `auth-register`) |
| `profile_rol` | Asignación rol–usuario con vigencia | `rol_id integer`, `user_id`, `date_start`, `date_end`; PK `(rol_id, user_id, date_start)`; check `date_end >= date_start` |

> `auth-register` hace upsert en `profiles` y asigna el rol `Usuario` en `profile_rol`. Cualquier cambio sobre estas tablas requeriría un script nuevo y un ADR previo.

## Tablas nuevas (`gessalud_*`) — `script-002.sql`

| Tabla | Propósito | Campos clave |
|---|---|---|
| `gessalud_profile_settings` | Configuración del perfil (M7), 1:1 con el usuario. Existe porque `profiles` es preexistente y no se altera | `user_id` (PK), `height_cm`, `initial_weight_kg`, `goals`, `unit_system` (`metric`/`imperial`), `updated_at` (trigger `touch_updated_at`) |
| `gessalud_weight_logs` | Registros de peso | `weight_kg numeric(5,2)`, `recorded_at date`, `note` |
| `gessalud_sleep_logs` | Registros de sueño | `sleep_date`, `bedtime`, `wake_time`, `is_complete` (flujo de dos fases, It-4), `note`. Columnas de It-2 ya no usadas pero conservadas: `estimated_sleep_time`, `night_awakenings`, `nap_minutes`, `quality`, `daytime_sleepiness`, `snoring` |
| `gessalud_sleep_tags` (It-4) | Catálogo de etiquetas de calidad del sueño (global + propio) | `user_id nullable`, `name` (seed global: ronquidos, despertares nocturnos, apnea, siesta, cansancio, mala calidad) |
| `gessalud_sleep_log_tags` (It-4) | N:M sueño–etiquetas | `sleep_log_id`, `sleep_tag_id` |
| `gessalud_activity_types` | Catálogo de actividades (global + propio) | `user_id nullable`, `name` (seed global: pádel, senderismo, gimnasio, caminar, otro) |
| `gessalud_activity_logs` | Registros de actividad | `activity_type_id`, `performed_at` (solo fecha, al mediodía local), `completion` (`partial`/`complete`/`exceeded`, It-4), `quality (1-5)` (It-4), `note`. `duration_minutes` pasa a opcional; `perceived_intensity`/`fatigue`/`recovery`/`cardio_progress` conservadas sin uso |
| `gessalud_food_groups` *(aparcada)* | Catálogo de grupos (global + propio) | `user_id nullable`, `name`. **Aparcada (2026-06-13)**: HU-022 sustituida por el catálogo de alimentos `gessalud_foods` (It-5). |
| `gessalud_food_logs` | Registros de comidas | `eaten_at`, `meal_type`, `description`, `note`. **It-7 (script-008)** añade `recipe_id` (on delete set null), `food_id`, `calories` (instantánea), `quantity`, `unit`, `servings` y un check de **fuente única** (receta XOR alimento). Los campos `hunger`/`satiety`/`anxiety`/`screen_time` y la N:M de grupos quedan aparcados. |
| `gessalud_food_log_groups` *(aparcada)* | N:M comida–grupos | `food_log_id`, `food_group_id` (sin uso tras aparcar HU-022). |
| `gessalud_drink_logs` *(aparcada)* | Registros de bebidas | `drunk_at`, `drink_type`, `contains_sugar`, `sugar_grams`, `quantity_ml`, `note`. **Aparcada (2026-06-13)**: HU-021; la hidratación de It-7 cubre solo agua. |
| `gessalud_symptom_types` | Catálogo de síntomas (global + propio) | `user_id nullable`, `name` (seed global: sed excesiva, orina frecuente, fatiga, somnolencia postprandial, dolor de cabeza, sudoración nocturna, otro) |
| `gessalud_symptom_logs` | Registros de síntomas | `symptom_type_id`, `occurred_at`, `intensity (1-5)`, `note` |
| `gessalud_health_conditions` | Antecedentes y condiciones (opcional) | `kind` (`personal`/`family`), `description`, `diagnosed_at`, `note` |
| `gessalud_habit_trackers` | Hábitos en seguimiento | `name`, `description`, `started_at`, `motivation`, `reset_on_relapse`, `is_active` |
| `gessalud_habit_events` | Eventos del hábito | `habit_tracker_id`, `event_type` (`relapse`/`risk`/`note`/`milestone`), `occurred_at`, `note` |
| `gessalud_health_notes` | Notas personales libres | `noted_at`, `title`, `content` |
| `gessalud_milestones` | Hitos importantes | `occurred_at`, `title`, `description`, `is_featured` (destacado en dashboard para el contador de días) |

## Tablas del dominio de Alimentación (It-5 creadas · It-6/It-7 planeadas)

> It-5: `script-004.sql`, `script-005.sql` y `script-007.sql` (**aplicados 2026-06-14**). It-6: `script-006.sql` (**aplicado 2026-06-14**). It-7: `script-008.sql` (**creado**; lo aplica el propietario). Detalle en `docs/03-tasks/tareas-iteracion-05.md`/`-06`/`-07`.

| Tabla | Iteración | Propósito | Campos clave |
|---|---|---|---|
| `gessalud_foods` | It-5 (creada) | Catálogo de alimentos reutilizable (propio; creado vacío) | `user_id`, `name`, `unit` (`ud`/`ml`/`gr`, inmutable tras crear), `calories_reference numeric?` (kcal por ud/100 ml/100 gr), `calories_pending bool`, `deleted_at?` (borrado lógico), `unique (user_id, name)` |
| `gessalud_recipes` | It-5 (creada) | Recetas del usuario | `user_id`, `name`, `description`, `servings`, `prep_minutes`, `is_draft bool` (borrador), `updated_at`. **En desuso tras el rediseño (script-005):** `instructions` (sustituido por `gessalud_recipe_steps`) e `image_path` (la miniatura es la foto del último paso); `calories_override?` sigue de reserva |
| `gessalud_recipe_ingredients` | It-5 (creada) | Ingredientes de receta (unidad heredada del alimento) | `recipe_id` (on delete cascade), `food_id` (sin cascade: borrado lógico), `quantity numeric` (decimales, > 0), `position` |
| `gessalud_recipe_steps` | It-5 (script-005) | Pasos de la receta, cada uno con foto opcional | `recipe_id` (on delete cascade), `instruction text?`, `image_path?` (bucket privado `gessalud`, ruta `<uid>/steps/…`), `position`. Pasos vacíos no se guardan |
| `gessalud_recipe_ratings` | It-5 (script-007) | Valoraciones tras cocinar (modo visualización) | `recipe_id` (on delete cascade), `stars int` (1-5), `note?`, `created_at`. Histórico: una fila por sesión; la receta muestra la media |
| `gessalud_shopping_items` | It-6 (script-006); It-20 (script-018) | Lista de la compra | `user_id`, `food_id`/`name`, `quantity?`, `unit?` (opcionales desde It-20, siempre juntas: check `(quantity is null) = (unit is null)`), `is_bought`, `archived_at`. Índice de «Recientes» `(user_id, created_at desc)` |
| `gessalud_hydration_settings` | It-7 (script-008) | Configuración de hidratación (1:1) | `user_id` (PK), `daily_goal_ml`, `glass_size_ml` (250/330/500), `updated_at` |
| `gessalud_hydration_logs` | It-7 (script-008) | Contador diario de vasos | `user_id`, `day date`, `glasses int`, PK `(user_id, day)` |

## Tablas del diario nutricional (It-8, `script-009.sql`)

> Offline-first (ADR-007): IDs generados en el dispositivo, `updated_at` lo pone el dispositivo (decide conflictos, gana el más reciente) y `synced_at` lo pone un trigger del servidor (cursor de descarga). Borrado lógico con `deleted_at`. Requiere `script-008.sql` aplicado (migración de `gessalud_food_logs`).

| Tabla | Propósito | Campos clave |
|---|---|---|
| `gessalud_diary_entries` | Entradas del diario (sustituye a `gessalud_food_logs`, cuyas filas se migran con el mismo `id`) | `entry_date date`, `meal` (`breakfast`/`lunch`/`afternoon_snack`/`dinner`/`snack`), `food_id?`, `recipe_id?` (on delete set null), `name?`, `quantity?`, `unit?` (`ud`/`ml`/`gr`/`serving`), `servings?`, **copia de valores** `kcal`, `fat?`, `sat_fat?`, `carbs?`, `sugar?`, `fiber?`, `protein?`, `salt?`, `entry_time time?`, `note?`, `source` (`manual`/`quick`/`import_mfp`), `created_at`, `updated_at`, `deleted_at?`, `synced_at` |
| `gessalud_day_notes` | Nota libre por día | PK `(user_id, note_date)`, `note`, `updated_at`, `synced_at`. Nota vacía = sin nota |

`gessalud_saved_meals` (It-9, `script-010.sql`): comidas guardadas — `id` (UUID del dispositivo), `name`, `items jsonb` (cada ítem: `foodId?`, `recipeId?`, `name`, `quantity?`, `unit?`, `servings?` y copia de valores), `created_at`, `updated_at`, `deleted_at`, `synced_at`; función `gessalud_upsert_saved_meals(jsonb)`. Los ítems van en JSON para sincronizarse como un registro completo.

Deporte (It-9, `script-011.sql`): `gessalud_activity_types` gana `duration_minutes?` y `calories?` (valores por defecto de una sesión, solo tipos propios); `gessalud_activity_logs` gana `calories?` (kcal gastadas, copia) y acota `duration_minutes` a 1–1440. El diario suma esas kcal al objetivo del día.

Modo sin conexión (It-10, `script-012.sql`): `gessalud_foods`, `gessalud_recipes`, `gessalud_recipe_ratings`, `gessalud_activity_types` y `gessalud_activity_logs` ganan `updated_at` (lo pone el dispositivo; en recetas se retira el trigger que lo fijaba), `synced_at` (trigger) y, salvo alimentos y valoraciones, `deleted_at` (borrado lógico). Funciones `gessalud_upsert_foods`, `_recipes` (reemplaza ingredientes y pasos si gana), `_recipe_ratings` (solo altas), `_activity_types` y `_activity_logs`; alimentos y deportes con nombre repetido reciben sufijo ` (2)`.

Importación (It-11, `script-013.sql`): índice único parcial `uq_gessalud_diary_entries_import_mfp` sobre `gessalud_diary_entries (user_id, entry_date, meal) where source = 'import_mfp'`. Las filas importadas (entradas, registros y deportes creados) usan IDs deterministas (SHA-256 de usuario + origen + fecha + comida/ejercicio).

Objetivos (It-12, `script-014.sql`): `gessalud_nutrition_goals` — **una fila por usuario** (PK `user_id`): `kcal` (2000 por defecto), `macro_mode` (`grams`/`percent`), `carbs`, `fat`, `protein` (gramos o % de las kcal; en % suman 100), `weekdays jsonb` (objetivos propios por día ISO `"1"` lunes … `"7"` domingo, cada uno `{kcal, macroMode, carbs, fat, protein}`; un día sin clave usa el general), `exercise_percent` (0–100, 100 por defecto: % de las kcal de ejercicio que se suman al objetivo), `updated_at`, `synced_at`. Sin borrado. Función `gessalud_upsert_nutrition_goals(jsonb)` con LWW. Los informes (It-12) no guardan nada: se calculan en el dispositivo.

Escáner de código de barras (It-16, `script-016.sql`, ADR-009): `gessalud_foods` gana `barcode text?` (check `^[0-9]{8,14}# Modelo de datos inicial (Supabase / Postgres)

> Documento de Fase 2. Versión 0.8 (2026-06-14).
> `script-001.sql` documenta el esquema **preexistente** (referencia, no re-ejecutable); `script-002.sql` crea las tablas nuevas del proyecto; `script-003.sql` ajusta los campos de Sueño y Deporte (It-4) y añade el catálogo de etiquetas de sueño; **`script-004.sql` (It-5)** crea `gessalud_foods`, `gessalud_recipes` y `gessalud_recipe_ingredients` y las políticas del bucket privado `gessalud` (Storage); **`script-005.sql` (It-5, rediseño del recetario)** crea `gessalud_recipe_steps` (pasos con foto) y deja en desuso `gessalud_recipes.instructions` e `image_path`; **`script-006.sql` (It-6)** crea `gessalud_shopping_items` (lista de la compra); **`script-007.sql` (It-5, modo cocina)** crea `gessalud_recipe_ratings` (valoraciones tras cocinar); **`script-008.sql` (It-7)** amplía `gessalud_food_logs` (comida desde receta/alimento/libre + calorías instantánea) y crea `gessalud_hydration_settings` + `gessalud_hydration_logs`. Cierra el módulo M2 — ver la sección final.

## Principios

- **Toda tabla nueva del proyecto lleva el prefijo `gessalud_`** (p. ej. `gessalud_food_logs`). Las tablas preexistentes (`profiles`, `rol`, `profile_rol`) conservan su nombre y **no se modifican**.
- Todas las tablas de datos de usuario llevan `user_id uuid not null references auth.users(id) on delete cascade`.
- Todas tienen `id uuid primary key default gen_random_uuid()` y `created_at timestamptz default now()` (salvo las 1:1 o N:M, que usan su clave natural).
- **RLS habilitado en todas las tablas nuevas**, con políticas por operación limitadas a `auth.uid() = user_id`.
- Los catálogos configurables combinan valores globales (`user_id is null`, solo lectura) con valores propios del usuario.
- Sin datos personales reales en seeds; solo catálogos genéricos.

## Diagrama lógico (resumen)

```txt
auth.users 1──1 profiles ──< profile_rol >── rol          (preexistente)
auth.users 1──1 gessalud_profile_settings                 (config del perfil)
auth.users 1──< gessalud_weight_logs / gessalud_sleep_logs /
                gessalud_activity_logs / gessalud_food_logs /
                gessalud_drink_logs / gessalud_symptom_logs /
                gessalud_health_notes / gessalud_milestones /
                gessalud_health_conditions
auth.users 1──< gessalud_habit_trackers 1──< gessalud_habit_events
gessalud_symptom_logs  >── gessalud_symptom_types  (catálogo global + propio)
gessalud_activity_logs >── gessalud_activity_types (catálogo global + propio)
gessalud_sleep_logs >──< gessalud_sleep_tags        (vía gessalud_sleep_log_tags)
gessalud_food_logs >──< gessalud_food_groups       (vía gessalud_food_log_groups)
```

## Tablas preexistentes (no se modifican) — `script-001.sql` como referencia

| Tabla | Propósito | Campos clave |
|---|---|---|
| `profiles` | Perfil del usuario (1:1 con `auth.users`) | `id` (= auth.users.id), `name varchar`, `username text`, `avatar_url`, `created_at`, `updated_at` (trigger `touch_updated_at`) |
| `rol` | Catálogo de roles | `id` **integer**, `name`; debe existir la fila `'Usuario'` (la usa `auth-register`) |
| `profile_rol` | Asignación rol–usuario con vigencia | `rol_id integer`, `user_id`, `date_start`, `date_end`; PK `(rol_id, user_id, date_start)`; check `date_end >= date_start` |

> `auth-register` hace upsert en `profiles` y asigna el rol `Usuario` en `profile_rol`. Cualquier cambio sobre estas tablas requeriría un script nuevo y un ADR previo.

## Tablas nuevas (`gessalud_*`) — `script-002.sql`

| Tabla | Propósito | Campos clave |
|---|---|---|
| `gessalud_profile_settings` | Configuración del perfil (M7), 1:1 con el usuario. Existe porque `profiles` es preexistente y no se altera | `user_id` (PK), `height_cm`, `initial_weight_kg`, `goals`, `unit_system` (`metric`/`imperial`), `updated_at` (trigger `touch_updated_at`) |
| `gessalud_weight_logs` | Registros de peso | `weight_kg numeric(5,2)`, `recorded_at date`, `note` |
| `gessalud_sleep_logs` | Registros de sueño | `sleep_date`, `bedtime`, `wake_time`, `is_complete` (flujo de dos fases, It-4), `note`. Columnas de It-2 ya no usadas pero conservadas: `estimated_sleep_time`, `night_awakenings`, `nap_minutes`, `quality`, `daytime_sleepiness`, `snoring` |
| `gessalud_sleep_tags` (It-4) | Catálogo de etiquetas de calidad del sueño (global + propio) | `user_id nullable`, `name` (seed global: ronquidos, despertares nocturnos, apnea, siesta, cansancio, mala calidad) |
| `gessalud_sleep_log_tags` (It-4) | N:M sueño–etiquetas | `sleep_log_id`, `sleep_tag_id` |
| `gessalud_activity_types` | Catálogo de actividades (global + propio) | `user_id nullable`, `name` (seed global: pádel, senderismo, gimnasio, caminar, otro) |
| `gessalud_activity_logs` | Registros de actividad | `activity_type_id`, `performed_at` (solo fecha, al mediodía local), `completion` (`partial`/`complete`/`exceeded`, It-4), `quality (1-5)` (It-4), `note`. `duration_minutes` pasa a opcional; `perceived_intensity`/`fatigue`/`recovery`/`cardio_progress` conservadas sin uso |
| `gessalud_food_groups` *(aparcada)* | Catálogo de grupos (global + propio) | `user_id nullable`, `name`. **Aparcada (2026-06-13)**: HU-022 sustituida por el catálogo de alimentos `gessalud_foods` (It-5). |
| `gessalud_food_logs` | Registros de comidas | `eaten_at`, `meal_type`, `description`, `note`. **It-7 (script-008)** añade `recipe_id` (on delete set null), `food_id`, `calories` (instantánea), `quantity`, `unit`, `servings` y un check de **fuente única** (receta XOR alimento). Los campos `hunger`/`satiety`/`anxiety`/`screen_time` y la N:M de grupos quedan aparcados. |
| `gessalud_food_log_groups` *(aparcada)* | N:M comida–grupos | `food_log_id`, `food_group_id` (sin uso tras aparcar HU-022). |
| `gessalud_drink_logs` *(aparcada)* | Registros de bebidas | `drunk_at`, `drink_type`, `contains_sugar`, `sugar_grams`, `quantity_ml`, `note`. **Aparcada (2026-06-13)**: HU-021; la hidratación de It-7 cubre solo agua. |
| `gessalud_symptom_types` | Catálogo de síntomas (global + propio) | `user_id nullable`, `name` (seed global: sed excesiva, orina frecuente, fatiga, somnolencia postprandial, dolor de cabeza, sudoración nocturna, otro) |
| `gessalud_symptom_logs` | Registros de síntomas | `symptom_type_id`, `occurred_at`, `intensity (1-5)`, `note` |
| `gessalud_health_conditions` | Antecedentes y condiciones (opcional) | `kind` (`personal`/`family`), `description`, `diagnosed_at`, `note` |
| `gessalud_habit_trackers` | Hábitos en seguimiento | `name`, `description`, `started_at`, `motivation`, `reset_on_relapse`, `is_active` |
| `gessalud_habit_events` | Eventos del hábito | `habit_tracker_id`, `event_type` (`relapse`/`risk`/`note`/`milestone`), `occurred_at`, `note` |
| `gessalud_health_notes` | Notas personales libres | `noted_at`, `title`, `content` |
| `gessalud_milestones` | Hitos importantes | `occurred_at`, `title`, `description`, `is_featured` (destacado en dashboard para el contador de días) |

## Tablas del dominio de Alimentación (It-5 creadas · It-6/It-7 planeadas)

> It-5: `script-004.sql`, `script-005.sql` y `script-007.sql` (**aplicados 2026-06-14**). It-6: `script-006.sql` (**aplicado 2026-06-14**). It-7: `script-008.sql` (**creado**; lo aplica el propietario). Detalle en `docs/03-tasks/tareas-iteracion-05.md`/`-06`/`-07`.

| Tabla | Iteración | Propósito | Campos clave |
|---|---|---|---|
| `gessalud_foods` | It-5 (creada) | Catálogo de alimentos reutilizable (propio; creado vacío) | `user_id`, `name`, `unit` (`ud`/`ml`/`gr`, inmutable tras crear), `calories_reference numeric?` (kcal por ud/100 ml/100 gr), `calories_pending bool`, `deleted_at?` (borrado lógico), `unique (user_id, name)` |
| `gessalud_recipes` | It-5 (creada) | Recetas del usuario | `user_id`, `name`, `description`, `servings`, `prep_minutes`, `is_draft bool` (borrador), `updated_at`. **En desuso tras el rediseño (script-005):** `instructions` (sustituido por `gessalud_recipe_steps`) e `image_path` (la miniatura es la foto del último paso); `calories_override?` sigue de reserva |
| `gessalud_recipe_ingredients` | It-5 (creada) | Ingredientes de receta (unidad heredada del alimento) | `recipe_id` (on delete cascade), `food_id` (sin cascade: borrado lógico), `quantity numeric` (decimales, > 0), `position` |
| `gessalud_recipe_steps` | It-5 (script-005) | Pasos de la receta, cada uno con foto opcional | `recipe_id` (on delete cascade), `instruction text?`, `image_path?` (bucket privado `gessalud`, ruta `<uid>/steps/…`), `position`. Pasos vacíos no se guardan |
| `gessalud_recipe_ratings` | It-5 (script-007) | Valoraciones tras cocinar (modo visualización) | `recipe_id` (on delete cascade), `stars int` (1-5), `note?`, `created_at`. Histórico: una fila por sesión; la receta muestra la media |
| `gessalud_shopping_items` | It-6 (script-006); It-20 (script-018) | Lista de la compra | `user_id`, `food_id`/`name`, `quantity?`, `unit?` (opcionales desde It-20, siempre juntas: check `(quantity is null) = (unit is null)`), `is_bought`, `archived_at`. Índice de «Recientes» `(user_id, created_at desc)` |
| `gessalud_hydration_settings` | It-7 (script-008) | Configuración de hidratación (1:1) | `user_id` (PK), `daily_goal_ml`, `glass_size_ml` (250/330/500), `updated_at` |
| `gessalud_hydration_logs` | It-7 (script-008) | Contador diario de vasos | `user_id`, `day date`, `glasses int`, PK `(user_id, day)` |

## Tablas del diario nutricional (It-8, `script-009.sql`)

> Offline-first (ADR-007): IDs generados en el dispositivo, `updated_at` lo pone el dispositivo (decide conflictos, gana el más reciente) y `synced_at` lo pone un trigger del servidor (cursor de descarga). Borrado lógico con `deleted_at`. Requiere `script-008.sql` aplicado (migración de `gessalud_food_logs`).

| Tabla | Propósito | Campos clave |
|---|---|---|
| `gessalud_diary_entries` | Entradas del diario (sustituye a `gessalud_food_logs`, cuyas filas se migran con el mismo `id`) | `entry_date date`, `meal` (`breakfast`/`lunch`/`afternoon_snack`/`dinner`/`snack`), `food_id?`, `recipe_id?` (on delete set null), `name?`, `quantity?`, `unit?` (`ud`/`ml`/`gr`/`serving`), `servings?`, **copia de valores** `kcal`, `fat?`, `sat_fat?`, `carbs?`, `sugar?`, `fiber?`, `protein?`, `salt?`, `entry_time time?`, `note?`, `source` (`manual`/`quick`/`import_mfp`), `created_at`, `updated_at`, `deleted_at?`, `synced_at` |
| `gessalud_day_notes` | Nota libre por día | PK `(user_id, note_date)`, `note`, `updated_at`, `synced_at`. Nota vacía = sin nota |

`gessalud_saved_meals` (It-9, `script-010.sql`): comidas guardadas — `id` (UUID del dispositivo), `name`, `items jsonb` (cada ítem: `foodId?`, `recipeId?`, `name`, `quantity?`, `unit?`, `servings?` y copia de valores), `created_at`, `updated_at`, `deleted_at`, `synced_at`; función `gessalud_upsert_saved_meals(jsonb)`. Los ítems van en JSON para sincronizarse como un registro completo.

Deporte (It-9, `script-011.sql`): `gessalud_activity_types` gana `duration_minutes?` y `calories?` (valores por defecto de una sesión, solo tipos propios); `gessalud_activity_logs` gana `calories?` (kcal gastadas, copia) y acota `duration_minutes` a 1–1440. El diario suma esas kcal al objetivo del día.

Modo sin conexión (It-10, `script-012.sql`): `gessalud_foods`, `gessalud_recipes`, `gessalud_recipe_ratings`, `gessalud_activity_types` y `gessalud_activity_logs` ganan `updated_at` (lo pone el dispositivo; en recetas se retira el trigger que lo fijaba), `synced_at` (trigger) y, salvo alimentos y valoraciones, `deleted_at` (borrado lógico). Funciones `gessalud_upsert_foods`, `_recipes` (reemplaza ingredientes y pasos si gana), `_recipe_ratings` (solo altas), `_activity_types` y `_activity_logs`; alimentos y deportes con nombre repetido reciben sufijo ` (2)`.

Importación (It-11, `script-013.sql`): índice único parcial `uq_gessalud_diary_entries_import_mfp` sobre `gessalud_diary_entries (user_id, entry_date, meal) where source = 'import_mfp'`. Las filas importadas (entradas, registros y deportes creados) usan IDs deterministas (SHA-256 de usuario + origen + fecha + comida/ejercicio).

Objetivos (It-12, `script-014.sql`): `gessalud_nutrition_goals` — **una fila por usuario** (PK `user_id`): `kcal` (2000 por defecto), `macro_mode` (`grams`/`percent`), `carbs`, `fat`, `protein` (gramos o % de las kcal; en % suman 100), `weekdays jsonb` (objetivos propios por día ISO `"1"` lunes … `"7"` domingo, cada uno `{kcal, macroMode, carbs, fat, protein}`; un día sin clave usa el general), `exercise_percent` (0–100, 100 por defecto: % de las kcal de ejercicio que se suman al objetivo), `updated_at`, `synced_at`. Sin borrado. Función `gessalud_upsert_nutrition_goals(jsonb)` con LWW. Los informes (It-12) no guardan nada: se calculan en el dispositivo.

; la unicidad entre alimentos vivos la controla la app) y `gessalud_upsert_foods` lo guarda. El **histórico de escaneos no está en el servidor**: vive solo en el móvil (tabla Dexie `scannedProducts`, clave = código).

Objetivos calculados (It-13, `script-015.sql`, ADR-008): columna `plan jsonb` (null = sin plan) con las respuestas y el resultado `{age, sex, heightCm, startWeightKg, targetWeightKg, weeks, activity, createdOn, bmr, tdee, dailyDeficit, targetKcal, weeklyLossKg, weeklyLossPercent, zone}`; `kcal` = `plan.targetKcal` (o 2000 sin plan). `weekdays` deja de usarse (la app sube `{}`). La función de upsert guarda también `plan`.

Gimnasio (It-19, `script-017.sql`, ADR-010), tres recursos sincronizables con borrado lógico:
- `gessalud_gym_exercises`: `user_id?` (null = global, solo lectura; semilla de 63 ejercicios), `name` (1–60 en la app; 70 en SQL por el sufijo ` (2)`), `primary_muscles text[]` (≥ 1) y `secondary_muscles text[]` de la lista cerrada `chest`, `back`, `shoulders`, `biceps`, `triceps`, `forearms`, `abs`, `lower_back`, `glutes`, `quads`, `hamstrings`, `calves`, `adductors`; `equipment?` (`barbell`/`dumbbell`/`machine`/`cable`/`bodyweight`/`other`). Únicos: nombre global, y `(user_id, lower(name))` entre propios vivos. RLS: lectura global o propia; escritura propia.
- `gessalud_gym_routines`: `name`, `position`, `days jsonb` = `[{ id, name, exercises: [{ id, exerciseId, sets, reps, weightKg }] }]` (la rutina entera es un registro).
- `gessalud_gym_workouts`: `routine_id?`, `day_id?` (sin FK), copias `routine_name`, `day_name`, `performed_on date`, `duration_minutes` (1–1440), `exercises jsonb` = `[{ exerciseId, exerciseName, replacedExerciseId, planned: { sets, reps, weightKg }, sets: [{ weightKg, reps }] }]` (solo series hechas), `activity_log_id?` (sin FK). **Sin horas** (DG-3).
- Funciones `gessalud_upsert_gym_exercises` (sufijo si el nombre choca), `_gym_routines` y `_gym_workouts`, LWW por `updated_at`. El entrenamiento **en curso** no está en el servidor: vive solo en el móvil (tabla Dexie `activeWorkout`).

`gessalud_foods` gana en It-8: `brand?`, `serving_size?` (en la unidad del alimento), macros por referencia (igual que `calories_reference`: por 1 ud o por 100 ml/gr) `fat?`, `sat_fat?`, `carbs?`, `sugar?`, `fiber?`, `protein?`, `salt?` e `is_favorite`.

Funciones SQL: `gessalud_upsert_diary_entries(jsonb)` y `gessalud_upsert_day_notes(jsonb)` (`security invoker`; altas, ediciones y borrados lógicos por lotes, idempotentes, con LWW por `updated_at`).

## Cálculos derivados (no se almacenan)

- **IMC** = `weight_kg / (height_cm/100)²` — se calcula en cliente con la altura de `gessalud_profile_settings`.
- **Días de hábito** = días desde `started_at` o desde la última recaída si `reset_on_relapse`.
- **Días desde hito destacado** = hoy − `gessalud_milestones.occurred_at` donde `is_featured`.
- **Calorías de receta** = suma de los ingredientes (`ud`: `calories_reference × cantidad`; `ml`/`gr`: `× cantidad/100`); **por ración** = total ÷ `servings` (1 si no hay). Si algún ingrediente no tiene `calories_reference`, el total queda desconocido. Se calcula en cliente (`features/foods/calories.ts`); `calories_override` queda de reserva, sin uso por defecto.
- Agregados semanales/mensuales (sueño medio, minutos de actividad, azúcar líquido diario) se calculan con consultas en cliente; si crecen en complejidad, se moverán a vistas SQL en un script futuro.

## Row Level Security

Patrón estándar para cada tabla de usuario (4 políticas):

```sql
alter table public.gessalud_weight_logs enable row level security;

create policy "gessalud_weight_logs_select_own" on public.gessalud_weight_logs
  for select using (auth.uid() = user_id);
create policy "gessalud_weight_logs_insert_own" on public.gessalud_weight_logs
  for insert with check (auth.uid() = user_id);
create policy "gessalud_weight_logs_update_own" on public.gessalud_weight_logs
  for update using (auth.uid() = user_id);
create policy "gessalud_weight_logs_delete_own" on public.gessalud_weight_logs
  for delete using (auth.uid() = user_id);
```

Casos especiales:
- `gessalud_profile_settings`: sin política de delete (el borrado llega por cascada al eliminar la cuenta).
- Catálogos (`gessalud_activity_types`, `gessalud_food_groups`, `gessalud_symptom_types`): select de filas globales (`user_id is null`) **o** propias; insert/update/delete solo de propias.
- `gessalud_food_log_groups`: políticas vía pertenencia del `food_log_id` al usuario.
- Tablas preexistentes (`profiles`, `rol`, `profile_rol`): se asume su configuración RLS actual en la base de datos; si hubiera que ajustarla, se haría en un script nuevo con ADR previo.

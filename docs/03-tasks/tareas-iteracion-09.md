# Tareas — Iteración 9: Diario nutricional (fase 2 de 5)

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-12-16).
> Objetivo: **reutilizar** lo que ya existe para registrar en pocos toques: mis alimentos con macros completos, comidas guardadas, recetas como alimento, buscador con Recientes/Frecuentes/Favoritos, elección de ración con recálculo en vivo y copiar/mover/duplicar entradas.
>
> **Estados posibles**: `Pending` · `Done`.
> Recordatorio §8.7: el desarrollo no se conecta a Supabase; el propietario aplica SQL, despliega funciones y verifica.

## Decisiones (2026-12-16)

- **D9-1 · Valores de un alimento**: se guardan por la **referencia** del alimento (por 100 g/ml, o por 1 ud), como ya hacían las kcal. El formulario permite introducirlos **por 100 g/ml** o **por ración** (si hay tamaño de ración) y convierte. Se muestran ambos.
- **D9-2 · Ración al registrar**: opciones según la unidad del alimento: `g`/`ml` (1), `100 g`/`100 ml`, `Unidad` y `Ración (X)` si el alimento tiene tamaño de ración; más el **número de raciones** (decimal). La entrada guarda la **cantidad total** en la unidad base (`quantity`, `unit`) y el número (`servings`), además de la copia de valores. Una receta se registra en raciones (`unit = serving`).
- **D9-3 · Aviso de kcal**: si se introducen macros y las kcal se alejan más de **±15 %** de `4×carbohidratos + 4×proteína + 9×grasa`, se muestra un aviso **sin bloquear** (la fibra y el alcohol explican diferencias legítimas).
- **D9-4 · Comidas guardadas**: tabla `gessalud_saved_meals` con los ítems en **`items jsonb`** (alimento/receta opcional + cantidad + copia de valores). Se sincroniza como un registro completo (ADR-007), así un ítem de registro rápido también se puede guardar. Al añadirla al diario, cada ítem se recalcula con el alimento/receta actual si existe; si no, usa su copia. Cada ítem se convierte en una entrada.
- **D9-5 · Recientes y Frecuentes** se calculan en el dispositivo a partir del diario local (últimos 90 días): Recientes = últimos distintos; Frecuentes = más repetidos. **Favoritos** = alimentos marcados.
- **D9-6 · Copias**: una copia es una entrada nueva (ID nuevo) con los mismos valores; si el original venía de una importación pasa a `manual` (la importación de It-11 no debe chocar con copias).
- **D9-8 · Kcal automáticas desde los macros** (petición del propietario, 2026-12-16): en el registro rápido, la edición de entradas y "Mis alimentos", al cambiar **grasa, carbohidratos o proteína** las kcal se rellenan con `4 × carbohidratos + 4 × proteína + 9 × grasa` (sin decimales). Los gramos son del **macronutriente puro**, no del peso del alimento (se indica en pantalla). Las kcal se pueden **cambiar después a mano sin tocar los macros**; volver a editar un macro las recalcula. La grasa saturada y el azúcar no suman (ya están dentro de grasa y carbohidratos). Con "Se pondrá más tarde" marcado no se rellenan.
- **D9-9 · Deporte con duración y kcal** (petición del propietario, 2026-12-16): los **tipos propios** guardan duración aproximada y kcal gastadas; los registros guardan su duración y sus kcal (copia). Al elegir un tipo se rellenan sus valores; al cambiar la duración, las kcal se ajustan en proporción y siguen siendo editables. **Cómo terminó y la calidad no cambian las kcal** (solo informan). Los tipos predefinidos (globales) no se editan.
- **D9-10 · Actividad en el diario**: las kcal gastadas del día se **suman al objetivo de kcal** y los objetivos de **macros crecen en la misma proporción** (`(objetivo + gastadas) / objetivo`). En It-12 el porcentaje será configurable (por defecto 100 %, decisión del propietario). La actividad no se registra en días futuros. Deporte sigue online (ADR-005) hasta la It-10.
- **D9-11 · Borrar un deporte propio** solo si no tiene actividades registradas (la FK lo impide); se puede renombrar o ajustar.
- **D9-7 · Alcance offline**: las comidas guardadas ya funcionan sin conexión (Dexie). Alimentos y recetas siguen online hasta la It-10.

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| T9-01 | `script-010.sql`: `gessalud_saved_meals` + `gessalud_upsert_saved_meals` | Backend (SQL) | Código listo; **aplicación del propietario** |
| T9-02 | Funciones: `gessalud-saved-meals` (nueva); `gessalud-foods` (`PUT` completo + `PATCH` favorito) | Backend (functions) | Código listo; **despliegue del propietario** |
| T9-03 | Mis alimentos: marca, ración, kcal y 7 nutrientes, por 100 o por ración, aviso ±15 %, favorito | Frontend | Impl. completa; verificación del propietario |
| T9-04 | Añadir al diario: buscador (alimentos, comidas guardadas, recetas), pestañas Recientes/Frecuentes/Favoritos, selector de ración con recálculo en vivo | Frontend | Impl. completa; verificación del propietario |
| T9-05 | Comidas guardadas: "Guardar como comida", añadir con un toque, página "Mis comidas" | Frontend | Impl. completa; verificación del propietario |
| T9-06 | Recetas como alimento: valores por ración (kcal + macros) | Frontend | Impl. completa; verificación del propietario |
| T9-07 | Mover/copiar a otra fecha, duplicar; "Copiar desde…" (comida o día) y "Copiar desde ayer" | Frontend | Impl. completa; verificación del propietario |
| T9-10 | Kcal automáticas desde los macros (D9-8) | Frontend | Impl. completa; verificación del propietario |
| T9-11 | `script-011.sql` (duración/kcal en tipos y registros) + funciones `gessalud-activity-types` (`PUT`/`DELETE`) y `gessalud-activity-logs` | Backend | Código listo; **aplicación/despliegue del propietario** |
| T9-12 | Formulario de actividad con duración y kcal (fila 50/50 bajo la nota); nuevo tipo con duración y kcal | Frontend | Impl. completa; verificación del propietario |
| T9-13 | Página **"Mis deportes"** (`/activity-types`): crear, editar (nombre, duración, kcal) y borrar tipos propios | Frontend | Impl. completa; verificación del propietario |
| T9-14 | Diario: sección "Actividad física" (tras Aperitivo) con "Añadir actividad física"; objetivo + kcal gastadas, macros en proporción | Frontend | Impl. completa; verificación del propietario |
| T9-08 | Tests | Testing | Done |
| T9-09 | Verificación del propietario | Verificación | Pending |

## Verificación (propietario) — T9-09

1. Aplicar `script-010.sql` y `script-011.sql`; desplegar `gessalud-saved-meals`, `gessalud-foods`, `gessalud-activity-types` y `gessalud-activity-logs`.
   - **Deporte**: crear un deporte propio (p. ej. 60 min · 500 kcal) en "Mis deportes"; registrarlo desde el Diario cambiando la duración y ver cómo sube el objetivo y los macros; cambiar "cómo terminó"/calidad y comprobar que las kcal no cambian; intentar borrar un deporte con actividades.
2. **Mis alimentos**: crear uno por 100 g con ración de 30 g; comprobar los valores por ración; forzar el aviso de kcal; marcarlo favorito.
3. **Diario → "+"**: buscar el alimento, elegir "Ración (30 g)" × 2 y ver el recálculo antes de añadir; añadir desde Recientes con el botón directo (≤ 3 toques).
4. **Editar el alimento** (p. ej. sus kcal): las entradas ya registradas **no cambian**.
5. Añadir una receta (por raciones) y comprobar sus valores por ración.
6. "Guardar como comida" en una comida del diario; añadirla otro día con un toque.
7. Mover, copiar y duplicar una entrada; "Copiar desde ayer" en una comida y en el día entero.
8. RLS con dos cuentas sobre `gessalud_saved_meals`.
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

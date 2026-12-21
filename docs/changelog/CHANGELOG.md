# Changelog de Gessalud

Formato: una entrada por iteración, la más reciente arriba.

## Iteración 20 — Lista de la compra mejorada (código 2026-12-21; pendiente aplicar/desplegar y verificar)

> Tareas en `docs/03-tasks/tareas-iteracion-20.md` (HU-110). Backend: `script-018.sql` y la nueva versión de `gessalud-shopping`.

### Añadido
- Popup **«Añadir a la compra»** como el de registrar comida: pestañas **Recientes** (lo último que has añadido a la compra), **Favoritos** y **Alimentos**; **buscador con escáner** de código de barras; **Registro rápido** (nombre del producto y cantidad) y **Nuevo alimento** (el mismo formulario del diario).
- **Al añadir siempre se elige la cantidad**: 1 ud por defecto (en Recientes, la de la última vez), con − / + y unidad ud / ml / gr; se puede dejar vacía. El popup queda abierto para añadir varios seguidos y marca lo que ya está «En la lista».
- **«Compra»** en el botón «+» de la barra inferior: abre la lista con el popup.
- **Resumen** avisa, justo debajo de la racha, de los productos por comprar (cuántos y los primeros nombres) y lleva a la lista.
- Tests: 433 en total — cantidad opcional, nombre, Recientes sin repetidos, pendientes, el popup (pestañas, registro rápido, «+», cantidad, búsqueda) y la fila de la lista (editar cantidad y unidad con el lápiz).

### Cambiado
- Las líneas de la compra pueden no tener cantidad. Cada línea muestra su cantidad y unidad y el lápiz edita las dos. Añadir algo que ya está pendiente no lo duplica (con la misma unidad suma la cantidad).
- «Compra completa» pasa a botón secundario; el principal es «Añadir productos».

### Pendiente del propietario
- Aplicar `script-018.sql` (antes de desplegar); desplegar `gessalud-shopping`; generar la APK y verificar (T20-09).

## Iteración 19 — Gimnasio (código 2026-12-21; pendiente aplicar/desplegar y verificar)

> Tareas en `docs/03-tasks/tareas-iteracion-19.md`; especificación `docs/01-specs/gimnasio.md`; ADR-010. Backend: `script-017.sql` y las funciones `gessalud-gym-exercises`, `gessalud-gym-routines` y `gessalud-gym-workouts`.

### Añadido
- Módulo **Gimnasio** en «Más» (y enlace desde Deporte), con «En curso» cuando hay un entrenamiento abierto.
- **Ejercicios**: catálogo de 63 ejercicios habituales con grupos musculares y material, búsqueda y filtros; ejercicios propios (crear, editar, borrar).
- **Mis rutinas**: rutinas ilimitadas con días con nombre propio y sus ejercicios (series, repeticiones, peso); reordenar con ↑ ↓; borrar con deshacer. Una rutina nueva trae un «Día 1».
- **Entrenar**: rutina y día sugeridos y «Comenzar entrenamiento» con un toque; por ejercicio, objetivo, **«Última vez»** e historial; series con − / + (2,5 kg y 1 repetición) y ✓; añadir y quitar series; **Anterior · Lista · Siguiente** con aviso al pasar un ejercicio incompleto; cronómetro.
- **Sin conexión y sin perder nada**: el entrenamiento en curso se guarda en el móvil en cada cambio y no hace ninguna petición; si se queda abierto, aviso con **Continuar · Finalizar · Descartar**.
- **Hacer un ejercicio diferente**: selector filtrado por los músculos del original, misma posición y, si se marca, también en la rutina.
- **Finalizar** en dos pasos: fecha y duración propuesta (corregida si pasaron más de 3 h desde la última serie), sin guardar horas; opción de actualizar la rutina con los pesos de hoy; y **registro en Deporte** con el formulario de siempre prellenado (deporte de gimnasio, duración, kcal proporcionales de «Mis deportes», cómo terminó sugerido), o «Ahora no» y registrarlo después.
- Detalle de cada entrenamiento: editar series, fecha y duración; borrar (con deshacer) preguntando si se borra también su actividad.
- Tests: 415 en total — borrador y series, estados, cómo terminó, duración propuesta, sustitución, pesos de hoy, historial y última vez, sugerencias, filtros, repositorios con Dexie (borrador nunca en la cola, finalizar sin horas, rutinas, nombres repetidos) y componentes de serie y selector.

### Cambiado
- «Mis deportes» usa un icono nuevo en «Más»; Deporte muestra «Mis deportes» y «Gimnasio» juntos.
- La pasada completa de sincronización (al abrir la app o con «Actualizar») descarga 12 recursos en vez de 9.

### Pendiente del propietario
- Aplicar `script-017.sql` (antes de desplegar); desplegar las tres funciones `gessalud-gym-*`; generar la APK y verificar (T19-12).

## Iteración 18 — Informe de progreso con refuerzo positivo (código 2026-12-19; pendiente verificar)

> Tareas en `docs/03-tasks/tareas-iteracion-18.md`. Sin backend: no hay SQL ni funciones que aplicar.

### Añadido
- Tarjeta **«Tu progreso»** arriba de «Informes»: con los días seguidos registrados hasta ayer (mínimo 7, máximo 14) compara tu media con el objetivo del plan y estima **cuánto te queda** para tu peso objetivo (semanas y mes aproximado), con el gasto recalculado con tu último peso.
- Mensajes de ánimo: **«¡Enhorabuena! Vas mejor de lo previsto»** con los **días que te ahorras**; **«¡Vas según el plan!»**; **«Vas por buen camino, aunque algo más despacio»** con los días de más y cuánto recortar; **«no se estima pérdida»** animando a bajar poco a poco, sin culpa; «Ya llevas N kg menos…» si has registrado tu peso; **objetivo alcanzado**; mantenimiento.
- **Aviso de salud** sin estimaciones cuando la media está claramente por debajo del objetivo y rompe un límite de Objetivos (ingesta mínima, déficit máximo o más del 1 %/semana), o cuando el peso registrado baja más del 1 %/semana: pide registrar todo, comer más y consultar con un médico o dietista-nutricionista.
- Aviso al final del informe: las estimaciones son orientativas.
- Tests: 369 en total — días seguidos, hoy excluido, déficit con ejercicio y último peso, adelantado/en plan/más despacio/sin pérdida, límites, tendencia de peso, sin conexión, mensajes y tarjeta.

### Cambiado
- **Hoy ya no entra en las medias** de los informes ni en «por encima del objetivo» (aún no está completo); aparece «en curso» en el detalle.

### Pendiente del propietario
- Generar la APK y verificar (T18-06).

## Iteración 17 — Racha del diario de comida (código 2026-12-18; pendiente verificar)

> Tareas en `docs/03-tasks/tareas-iteracion-17.md`. Sin backend: no hay SQL ni funciones que aplicar.

### Añadido
- **Llama con los días de racha en la cabecera** de todas las páginas, a la izquierda de «Actualizar» (rellena si hoy ya está registrado, contorno si está en riesgo, gris sin racha); lleva a «Resumen».
- Tarjeta **«Racha del diario»** arriba de **«Resumen»** (el Diario solo muestra información del diario): días seguidos con al menos un alimento registrado, **récord**, llama encendida cuando hoy ya está registrado y **barra hacia el siguiente hito** (3, 7, 14, 30, 60, 100, 180 y 365 días).
- Mensajes que siempre dicen qué hacer hoy: **«en riesgo»** si hoy aún no hay nada, cuenta atrás al siguiente hito, «¡Tu mejor racha!» y, si ayer quedó vacío, **«Completar ayer»**, que abre el Diario en ayer para recuperar la racha (solo el día anterior).
- **Celebración** arriba de la pantalla cuando el primer registro del día alarga la racha (registres desde donde registres), con mensaje propio en cada hito.
- Hoja **«Ver racha»**: racha actual, mejor racha, días registrados, calendario de las últimas 4 semanas e hitos conseguidos.
- Se calcula en el móvil desde la base local: funciona sin conexión y no gasta invocaciones de Edge Functions.
- Color `streak` (`#FFB27A`) en el ADR-002.
- Tests: 341 en total — cálculo (racha, en riesgo, recuperar ayer, récord entre meses, días futuros, calendario), mensajes, tarjeta, hoja y llama de la cabecera (incluida la celebración).

### Pendiente del propietario
- Generar la APK y verificar (T17-08).

## Iteración 16 — Escáner de código de barras (código 2026-12-17; pendiente aplicar/desplegar y verificar)

> Tareas en `docs/03-tasks/tareas-iteracion-16.md`; especificación `docs/01-specs/escaner-codigo-barras.md`; ADR-009. Backend: `script-016.sql` y cambio en `gessalud-foods`. Se adelanta a It-14/It-15 por prioridad del propietario.

### Añadido
- Página **«Escáner»** (en «Más» y en el «+» como **«Escanear»**): escanea con el escáner de Google Play (sin permiso de cámara) o escribe el código. Consulta **Open Food Facts** directamente desde el móvil (solo viaja el código).
- **Ficha del producto**: foto, marca, cantidad, **Nutri-Score**, **NOVA**, tabla **por 100 g/ml y por ración** (kcal, grasas, saturadas, hidratos, azúcares, fibra, proteínas, sal), **alérgenos** (los 14 de la UE en español), **trazas**, **aditivos** e **ingredientes**. Sin kcal se calculan desde los kJ; sin sal, desde el sodio.
- **Histórico de búsqueda solo en el móvil** (hasta 200 productos, el último arriba, con buscador): no va a «Mis alimentos» ni se sincroniza, y sirve para consultar sin conexión.
- **«Añadir al diario»** con elección de ración, comida y hora, sin crear alimento.
- **«Pasar a Mis alimentos»** en un toque (con código, marca, ración y todos los valores; nombre libre automático). El producto sigue en el histórico marcado «En Mis alimentos».
- Si el producto no está en Open Food Facts: **«Crear alimento con este código»**.
- **Diario → «Registrar»**: icono de escanear junto al buscador; tras escanear se abre la elección de ración en esa comida.
- «Mis alimentos»: campo opcional **«Código de barras»** (8–14 cifras, sin repetir entre alimentos). Escanear un código tuyo abre tu alimento.
- Tests: 317 en total — lectura de Open Food Facts (campos, kJ, sodio, g/ml, alérgenos, aditivos, errores y sin red), histórico (orden, enlace, límite de 200, nunca en la cola), resolución (mi alimento → histórico sin red → Open Food Facts), paso a «Mis alimentos» (valores, nombre libre, código ya usado), entrada del diario sin alimento, hoja «Añadir» y atajo.

### Cambiado
- El «+» de la barra inferior tiene cuatro accesos pequeños: Agua, Peso, Sueño y Escanear.
- `gessalud_foods` gana `barcode` (`script-016.sql`); `gessalud-foods` lo lee y lo guarda.

### Pendiente del propietario
- Aplicar `script-016.sql` (antes de desplegar la función); desplegar `gessalud-foods`; `npx cap sync android` (plugin nuevo) y generar la APK; verificar (T16-09).

## Rediseño visual: de verde a azul (2026-12-16)

### Cambiado
- Paleta de verde a **azul** (ADR-002 revisado): primario y acento azules, tarjetas gris azulado y **fondo con degradado** azul marino. Cabecera translúcida sobre el degradado y `theme-color` azul.
- Página «Más»: cada sección con su icono en un círculo de color.
- Tarjetas en **gris medio** (`#495060`) con texto blanco y acentos claros para mantener el contraste AA; inputs en un tono más oscuro; barra inferior oscura translúcida.
- Diario: botón **«Registrar»** en lugar de «+» en cada comida y en la actividad física; **icono de color** por comida (Desayuno, Almuerzo, Merienda, Cena, Aperitivo); títulos **«Comidas»**, **«Ejercicio»** y **«Notas»**; **«Copiar el día entero»** pasa al final de la página.
- **Se quita la barra de sincronización** bajo la cabecera ("Sincronizado", "Sin conexión"…). En su lugar, el botón **Actualizar** de la cabecera se pone verde y gira mientras sincroniza o actualiza la página, y no se puede pulsar hasta que termina; después vuelve a blanco. El estado sigue anunciándose a lectores de pantalla.

## Iteración 13 — Objetivos calculados con límites de seguridad (código 2026-12-16; pendiente aplicar/desplegar y verificar)

> Tareas en `docs/03-tasks/tareas-iteracion-13.md`; especificación `docs/01-specs/objetivos-calculados.md`; ADR-008. Backend: `script-015.sql` y cambio en `gessalud-nutrition-goals`.

### Añadido
- **Cuestionario de objetivo** en "Objetivos": edad, sexo biológico, altura, peso actual, peso objetivo, plazo en semanas y actividad del día a día (sin deporte), más una confirmación obligatoria de exclusiones (embarazo, lactancia, TCA, enfermedad con dieta pautada).
- **Cálculo**: metabolismo basal (Mifflin-St Jeor), gasto diario (× factor de actividad), déficit (kg × 7700 / días) y kcal objetivo, mostrados mientras se escribe.
- **Tres límites de seguridad** sin confirmación que los salte: velocidad (aviso por encima del 0,5 %/semana, bloqueo por encima del 1 %), ingesta mínima (1.500 hombre / 1.200 mujer, nunca < 800) y déficit máximo (min(750, 20 % del gasto)). Solo adultos de 18–80 años e IMC objetivo ≥ 18,5. Mantener peso sí; ganar no.
- **Propuesta de plazo**: si el plazo no es seguro, botones con el plazo mínimo permitido y el recomendado (mes aproximado, sin prometer fecha).
- Aviso orientativo visible en la página.
- Tests: 286 en total — ejemplos de la especificación, cada límite, mantenimiento, IMC, sin margen, y que el plazo mínimo propuesto siempre cumple los tres límites (y una semana menos nunca), y el cuestionario renderizado (bloqueo, propuesta de plazo, confirmación).

### Cambiado
- Las **kcal del objetivo solo salen del plan**; a mano se reparten los macros (en gramos deben sumar las kcal del plan ± 5 %) y el % de kcal de ejercicio. Al recalcular, los macros conservan sus porcentajes.
- **Se quitan los objetivos por día de la semana** (podían fijar kcal fuera de los límites). Sin plan, el diario usa el objetivo por defecto (2.000 kcal) aunque antes se hubieran escrito otras kcal.
- Roadmap: el Dashboard completo pasa a It-14 y la privacidad a It-15.

### Pendiente del propietario
- Aplicar `script-015.sql` (antes de desplegar la función); desplegar `gessalud-nutrition-goals`; generar la APK; verificar (T13-07).

## Iteración 12 — Diario nutricional, fase 5: objetivos e informes (código 2026-12-16; pendiente aplicar/desplegar y verificar)

> Tareas en `docs/03-tasks/tareas-iteracion-12.md`. Backend nuevo: `script-014.sql` y la función `gessalud-nutrition-goals`.

### Añadido
- Página **"Objetivos"** (en "Más" y desde la tarjeta de calorías del diario): kcal al día y macros **en %** (deben sumar 100) **o en gramos**; al cambiar de modo los valores se convierten y una pista muestra la otra unidad. **Objetivo propio por día de la semana** (opcional). **% de las kcal de ejercicio** que se suman al objetivo (100 % por defecto).
- El **diario** usa el objetivo del día (su día de la semana + la parte del ejercicio); "Objetivo por defecto" solo mientras no se guarde uno.
- Página **"Informes"** (en "Más"): semana o mes, con flechas. Media diaria de kcal y macros, días registrados, **días por encima del objetivo**, **gráfico de kcal por día** frente al objetivo, **reparto de kcal por comida** y los **10 alimentos que más kcal aportan**, más el detalle por día. Los días futuros se listan como planificados y no cuentan; los totales importados no cuentan como alimentos.
- Todo funciona sin conexión: los objetivos se sincronizan como el resto (ADR-007, ampliación It-12) y los informes se calculan en el móvil.
- Tests: 264 en total — objetivos (por defecto, día de la semana, % de ejercicio, conversión g ↔ %, validación), informes (periodos, medias, días por encima, totales = suma de entradas, ejercicio, reparto, alimentos) y sincronización de objetivos sin conexión.
- **Registro rápido** ("+"): además de alimento y ejercicio, **Agua** (contador de hoy en la propia hoja), **Peso** (formulario en la hoja) y **Sueño** (abre Sueño con el formulario).

### Cambiado
- La **pantalla de inicio es el Diario** (`/`); el Resumen pasa a `/summary` (`/diary` redirige a `/`).
- **Sincronización económica** (ahorro de invocaciones de Edge Functions): volver a la app o cambiar de pestaña ya no sincroniza; tras un cambio solo se sube ese recurso; la descarga de todo solo ocurre al abrir la app o con "Actualizar"; el reintento de pendientes pasa de 1 a 5 min. Lo cambiado en otro dispositivo aparece al abrir la app o al pulsar "Actualizar".
- Los componentes que leen el mismo recurso online a la vez comparten una sola petición (antes la página de agua pedía cada dato dos veces).
- Tests: 269 en total (subida sin llamadas si no hay cambios, pasada completa = una descarga por recurso, petición compartida, destinos del registro rápido).

### Pendiente del propietario
- Aplicar `script-014.sql`; desplegar `gessalud-nutrition-goals`; generar la APK; verificar (T12-08).

## Iteración 11 — Diario nutricional, fase 4: importar y exportar CSV (código 2026-12-16; pendiente aplicar y verificar)

> Tareas en `docs/03-tasks/tareas-iteracion-11.md`.

### Añadido
- Página **"Importar y exportar"** (en "Más").
- **Importar historial de MyFitnessPal**: CSV de **nutrición** (cada fila = total de una comida → una entrada "Importado de MyFitnessPal", `source = import_mfp`, solo kcal, grasa, carbohidratos y proteína) y de **ejercicio** (cada fila → un registro de deporte con minutos y kcal; el deporte se reutiliza por nombre o se crea). Columnas por nombre en español o inglés, BOM, comillas, celdas vacías = 0; equivalencia de comidas (Breakfast/Desayuno, Lunch/Almuerzo, Dinner/Cena, Snacks/Aperitivos → Aperitivo).
- **Vista previa** antes de importar: tipo, filas, días, rango de fechas, kcal totales, ya importadas y filas omitidas (con su motivo).
- **Sin duplicados**: IDs deterministas por usuario + fecha + comida (o ejercicio): importar el mismo archivo dos veces no añade nada. En el servidor, índice único parcial (`script-013.sql`). Mover una entrada importada la convierte en manual.
- **Exportar** un rango de fechas a **CSV resumen** (cabecera exacta de nutrición de MyFitnessPal, un total por fecha y comida; se puede volver a importar) y **CSV detallado** (una fila por alimento). En Android se guarda y se abre el menú de compartir (`@capacitor/filesystem` + `@capacitor/share`).
- La importación funciona sin conexión: se escribe en el móvil y la sube la sincronización.
- Tests: 237 en total — lector CSV, cabeceras ES/EN, equivalencia de comidas, filas omitidas, **importar dos veces no añade nada**, ejercicio, IDs deterministas, exportación con cabecera exacta y viaje de ida y vuelta.
- **Botón "+" de registro rápido** en la barra inferior: abre una hoja con **"Registrar alimento"** (registro rápido: nombre, comida, kcal y macros) y **"Registrar ejercicio"** (el formulario de "Añadir actividad física"). Desde cualquier página lleva al Diario y abre el formulario; con el Diario abierto, usa el día que se está viendo (el ejercicio nunca en un día futuro). La comida se propone según la hora (Desayuno hasta las 11:00, Almuerzo hasta las 16:00, Merienda hasta las 20:00, Cena hasta las 24:00, Aperitivo de madrugada). Tests: 247 en total.

### Cambiado
- **Barra inferior**: Diario, Resumen, Más y el botón "+". Salud y Hábitos pasan a "Más".

### Pendiente del propietario
- Aplicar `script-013.sql`; `npx cap sync android` (plugins nuevos) y generar la APK; verificar (T11-07).

## Iteración 10 — Diario nutricional, fase 3: modo sin conexión (código 2026-12-16; pendiente aplicar/desplegar y verificar)

> Tareas en `docs/03-tasks/tareas-iteracion-10.md`; arquitectura en ADR-007 (ampliación It-10).

### Añadido
- **Todo el dominio de nutrición y el deporte funcionan sin internet**: diario, notas, comidas guardadas, **mis alimentos**, **recetas** (con fotos), **valoraciones**, **deporte** y **mis deportes** se leen y escriben en la base local (Dexie) y se sincronizan solos.
- **Sincronización automática**: al volver la conexión (`@capacitor/network`), al volver a la app, tras cada cambio y cada minuto mientras haya pendientes. Orden por dependencias (alimentos → fotos → recetas → valoraciones → deporte → comidas guardadas → diario → notas).
- **Indicador** bajo la cabecera: "Sin conexión · N cambios pendientes", "Sincronizando…", "Sincronizado" o los cambios que el servidor no aceptó (se conservan en el móvil y no bloquean el resto).
- **Fotos de recetas sin conexión**: se guardan en el móvil y se suben antes que la receta; mientras tanto se ven desde la copia local.
- **Entrar sin red**: si el token ha caducado y no hay conexión, la app entra con el último usuario y renueva la sesión al volver la red.
- Backend: `script-012.sql` (columnas `updated_at`/`synced_at`/`deleted_at`, triggers y funciones `gessalud_upsert_foods`/`_recipes`/`_recipe_ratings`/`_activity_types`/`_activity_logs`; sufijo `(2)` ante nombres repetidos). Funciones `gessalud-foods`, `gessalud-recipes`, `gessalud-recipe-ratings`, `gessalud-activity-types` y `gessalud-activity-logs` reescritas como recursos de sincronización (`_shared/sync-resource.ts`).
- Tests: 223 en total — incluida la **prueba de modo avión** (3 comidas sin red, reabrir, reconectar: todo en el servidor sin duplicados), orden de subida, fotos pendientes, rechazos aislados, nombres repetidos y entrada sin red.

### Cambiado
- Recetas, tipos y registros de deporte se borran de forma lógica. Los alimentos, recetas y deporte dejan la caché online (ADR-005); el resto de módulos sigue igual. El aviso de sincronización del Diario se sustituye por el indicador global.

### Pendiente del propietario
- Aplicar `script-012.sql`; desplegar las cinco funciones; `npx cap sync android` (nuevo plugin `@capacitor/network`) y generar la APK; verificar (T10-07).

## Iteración 9 — Diario nutricional, fase 2 (código 2026-12-16; pendiente aplicar/desplegar y verificar)

> Tareas en `docs/03-tasks/tareas-iteracion-09.md`. Backend nuevo: `script-010.sql` y la función `gessalud-saved-meals`; `gessalud-foods` redesplegada.

### Añadido
- **Mis alimentos** (`/foods`, antes "Catálogo de alimentos"): marca, **tamaño de ración**, kcal y **grasa, grasa saturada, carbohidratos, azúcar, fibra, proteína y sal**. Se pueden introducir **por 100 g/ml (o por unidad) o por ración** y se ve la conversión al otro formato en vivo; se guardan por la referencia del alimento. **Aviso sin bloquear** si las kcal no cuadran con 4×C + 4×P + 9×G (±15 %). **Favoritos** con estrella y buscador por nombre o marca.
- **Añadir al diario** (botón "+" de cada comida): buscador sobre **mis alimentos, comidas guardadas y recetas** (sin tildes ni mayúsculas), pestañas **Recientes / Frecuentes / Favoritos** (calculadas en el dispositivo con los últimos 90 días), botón "+" directo en cada fila (≤ 3 toques), **selector de ración** (g/ml, 100 g/ml, unidad o la ración definida, × número) con **valores recalculados en vivo**, registro rápido y "Nuevo alimento" sin salir del panel.
- **Comidas guardadas**: "Guardar como comida" en las opciones (···) de cada comida del diario; se añaden con un toque (cada alimento se recalcula con sus valores actuales si sigue existiendo). Página **"Mis comidas"** en "Más" para renombrar o borrar. Funcionan sin conexión (Dexie + `gessalud_saved_meals`, ítems en JSON).
- **Recetas como alimento**: valores por ración (kcal y macros) calculados desde sus ingredientes; visibles en el recetario.
- **Kcal automáticas desde los macros** (D9-8): en el registro rápido, la edición de entradas y "Mis alimentos", al cambiar grasa, carbohidratos o proteína las kcal se calculan solas (4/4/9 kcal por gramo de macronutriente puro); después se pueden ajustar a mano sin tocar los macros.
- **Deporte mejorado** (D9-9..D9-11): los deportes propios tienen **duración aproximada y kcal gastadas**; el formulario de actividad añade **Duración (min)** y **Kcal gastadas** en una fila bajo la nota (se rellenan al elegir el deporte y las kcal se ajustan al cambiar la duración). Cómo terminó y la calidad no cambian las kcal. Nueva página **"Mis deportes"** (en "Más" y desde Deporte) para crear, editar y borrar tipos propios. Backend: `script-011.sql`; `gessalud-activity-types` gana `PUT`/`DELETE`.
- **Actividad física en el Diario**: sección tras Aperitivo con **"Añadir actividad física"** (mismo formulario que Deporte, con la fecha del día abierto). Las kcal gastadas **se suman al objetivo** del día y los objetivos de **macros crecen en proporción**; el resumen indica cuántas kcal vienen de la actividad.
- **Copiar y mover**: en cada entrada, **Duplicar** y **Mover o copiar** a otra fecha y comida; en cada comida y en el día entero, **"Copiar desde ayer"** y **"Copiar desde…"**. Todo con **Deshacer**.
- Tests: 219 en total (Vitest) — kcal de actividad y objetivo con ejercicio, kcal automáticas 4/4/9, raciones, conversiones, aviso de kcal, recetas, entradas desde el catálogo, **editar un alimento no cambia días pasados**, recientes/frecuentes, comidas guardadas (Dexie) y componentes del panel Añadir y del formulario.

### Pendiente del propietario
- Aplicar `script-010.sql` y `script-011.sql`; desplegar `gessalud-saved-meals`, `gessalud-foods`, `gessalud-activity-types` y `gessalud-activity-logs`; verificar (T9-09).

## Iteración 8 — Diario nutricional, fase 1 (código 2026-12-16; pendiente aplicar/desplegar y verificar)

> Prioridad del propietario (2026-12-16): se **pausa** el cierre de It-7 y se prioriza el seguimiento de **calorías y macros** en 5 iteraciones (It-8..It-12). Dashboard completo → It-13, privacidad → It-14. Tareas en `docs/03-tasks/tareas-iteracion-08.md`; decisión de arquitectura en **ADR-007**.

### Añadido
- **Diario** (`/diary`, segunda pestaña de la barra inferior): un día con **Desayuno, Almuerzo, Merienda, Cena y Aperitivo**, cada comida con sus entradas y totales de kcal, grasa, carbohidratos y proteína; resumen **objetivo − comido = restante** con barras de macros (texto además de color). Objetivo provisional por defecto: 2000 kcal, 50/30/20 (configurable en It-12).
- **Fechas**: flechas día anterior/siguiente, selector de calendario y "Volver a hoy"; se puede registrar en cualquier fecha, pasada o futura.
- **Registro rápido** por comida ("+"): kcal obligatorio; grasa, carbohidratos, proteína, nombre y hora (por defecto la actual) opcionales; casilla **"Guardar también como alimento"** (crea un alimento por unidad en el catálogo).
- **Edición** de entradas: valores, **cantidad** (recalcula en proporción), comida y hora; **borrar con "Deshacer"** (5 s). **Nota del día**.
- **Copia de valores**: cada entrada guarda sus valores nutricionales del momento del registro.
- **Capa de datos offline-first (ADR-007)**: base local **Dexie** (IndexedDB) por usuario, escrituras locales + cola de sincronización, IDs generados en el dispositivo, borrado lógico, motor de sincronización (subida por lotes, descarga paginada por cursor del servidor, gana el `updated_at` más reciente). Sincroniza al entrar, tras cada cambio y con "Actualizar". La pantalla avisa de cambios pendientes o de errores de sincronización.
- Backend: `supabase/sql/script-009.sql` (`gessalud_diary_entries`, `gessalud_day_notes`, macros/marca/ración/favorito en `gessalud_foods`, funciones `gessalud_upsert_diary_entries`/`gessalud_upsert_day_notes` con LWW, trigger `synced_at` y **migración de `gessalud_food_logs`**: Comida → Almuerzo, Tentempié/Otro → Aperitivo). Funciones nuevas **`gessalud-diary-entries`** y **`gessalud-day-notes`** (`GET ?since&limit`, `PUT { items }`); `_shared/rest.ts` entrega `query`; `_shared/sync.ts` con tests Deno; `gessalud-foods` acepta y devuelve los campos nuevos.
- Tests: 183 en total (Vitest) — totales y formato, objetivos, esquema del registro rápido, escalado por cantidad, formulario, repositorio y sincronización con `fake-indexeddb`; 11 tests Deno en `_shared/`.

### Cambiado
- **Cabecera del Diario rediseñada** (referencia visual del propietario, T8-09): fecha grande con calendario, **tira semanal** (lunes→domingo, ✓ en días con registros) que se cambia **deslizando el dedo** o con flechas; tarjeta de **calorías con barra azul** y **macros en una fila** con colores propios (tokens `kcal`, `carbs`, `fat`, `protein` en ADR-002). El exceso sobre el objetivo se ve **rayado** y en texto. Kcal con separador de miles.
- **`/food` retirada**: el Diario la sustituye; "Alimentación" sale de "Más". La tarjeta del Resumen pasa a **"Diario de hoy"** (kcal y entradas de hoy). `gessalud-food-logs` queda marcada como obsoleta (sus filas se migran).
- Roadmap renumerado; DP-02 decidida (offline solo para nutrición).

### Pendiente del propietario
- Aplicar `script-009.sql` (requiere `script-008.sql`) y desplegar `gessalud-diary-entries`, `gessalud-day-notes` y `gessalud-foods`; verificar (T8-08).

## Iteración 7 — Alimentación + Hidratación (código 2026-06-14; pendiente aplicar/desplegar y verificar) — cierra M2

> `script-008.sql` y las funciones `gessalud-food-logs`, `gessalud-hydration-settings`, `gessalud-hydration-logs` los aplica/despliega el propietario (§8.7). Quedan abiertas su aplicación (T7-01), la verificación contra el backend real y la RLS con dos cuentas (T7-07), y el cierre formal con evidencia en `requisitos.md` y la redacción de `tareas-iteracion-08.md` (T7-08).

### Añadido
- **Alimentación (HU-020)**: `src/features/food/` + página **`/food`**. Registrar una comida desde una **receta** (solo finalizadas; por nº de raciones), un **alimento** del catálogo (cantidad × referencia) o una **entrada libre** (calorías opcionales). Las **calorías se guardan como instantánea** (no se recalculan si la receta/alimento cambia). `meal_type` (desayuno/comida/cena/tentempié/otro), fecha (mediodía local), nota. **Historial por día** con total de calorías; CRUD completo; alta de alimento al vuelo.
- **Hidratación (HU-025)**: `src/features/hydration/` + página **`/hydration`**. **Configuración** (objetivo diario + tamaño de vaso 250/330/500 ml) con **defaults editables** (2000 ml / 250 ml) — se puede "Beber" sin configurar. Rejilla de **vasos del día**, botón **"Beber"** (y quitar), progreso textual ("3/8 vasos · 0,75 L de 2 L") además de color (RAC-04); el contador **se reinicia solo al cambiar de día** (sin fila = 0).
- **Dashboard (T7-03)**: la **hidratación tiene espacio propio e interactivo** en el inicio (componente reutilizable `HydrationTracker`): muestra los **vasos del día**, el botón **"Beber"** (y quitar) y la **enhorabuena** al alcanzar el objetivo, sin salir del resumen (presente incluso en el estado inicial). Tarjeta de **alimentación** (comidas/calorías de hoy o última comida) navegable. El resumen previo se conserva.
- Backend: `supabase/sql/script-008.sql` (ALTER `gessalud_food_logs` con `recipe_id`/`food_id`/`calories`/`quantity`/`unit`/`servings` + check de **fuente única**; `gessalud_hydration_settings` 1:1; `gessalud_hydration_logs` con PK `(user_id, day)`; RLS). Funciones nuevas **`gessalud-food-logs`**, **`gessalud-hydration-settings`**, **`gessalud-hydration-logs`** (ADR-006).
- Datos (ADR-005): `foodLogsResource`, `hydrationSettingsResource`, `hydrationLogsResource`; el dashboard lee de la misma caché.
- **Navegación**: entradas **Alimentación** e **Hidratación** en "Más"; corregido `moreSection` en `bottom-nav.tsx` para resaltar "Más" en `/recipes`, `/foods`, `/shopping` e `/hydration` (además de `/food`).
- Tests: 9 nuevos (149 en total) — cálculo de vasos (objetivo ÷ tamaño, redondeo, reinicio implícito) y calorías de comida (alimento por unidad/100; receta × raciones).

### Pendiente del propietario
- Aplicar `script-008.sql` y desplegar `gessalud-food-logs`, `gessalud-hydration-settings`, `gessalud-hydration-logs`; verificar CRUD, contador diario y RLS con dos cuentas (T7-07); cerrar M2 (T7-08).

## Iteración 6 — Lista de la compra (cerrada 2026-06-14; backend aplicado y verificado)

> `script-006.sql` (tabla `gessalud_shopping_items`) **aplicado** y la Edge Function `gessalud-shopping` **desplegada** (2026-06-14). Queda la verificación funcional/RLS con dos cuentas (T6-06) y V-06 (verificaciones arrastradas de It-5). Notas en `docs/03-tasks/tareas-iteracion-06.md`.

### Añadido
- **Lista de la compra (HU-024)**: `src/features/shopping/` + página **`/shopping`** (entrada en "Más", bajo Alimentación). Ítems activos con **check de comprado** (tachado + gris + texto "Comprado", no solo color), **editar cantidad** en línea y **eliminar**, todo con **botones accesibles** (≥ 44 px); el swipe queda como mejora posterior (decisión del propietario).
- **"Enviar a comprar"** desde `/recipes`: vuelca los ingredientes de la receta a la lista. **Fusiona cantidades** si el alimento ya está activo con la misma unidad (decisión del propietario); guarda una **instantánea del nombre** para sobrevivir al borrado lógico del alimento.
- **"Compra completa"**: archiva (`archived_at`) los ítems comprados y mantiene los no comprados en la lista activa.
- `supabase/sql/script-006.sql`: `gessalud_shopping_items` (RLS "solo propietario", índice de lista activa). Nueva Edge Function **`gessalud-shopping`** (`GET` activos · `POST` volcado con fusión · `PUT` cantidad/comprado · `PATCH` archivar comprados · `DELETE`).
- Datos (ADR-005): `shoppingItemsResource`; nuevo hook `useSetCache` para reflejar el volcado desde `/recipes` en la caché de `/shopping` **sin** forzar un fetch en recetas.
- Tests: 5 nuevos (138 en total) — esquema de cantidad, volcado de ingredientes desde receta y lógica de archivado.

### Estado del propietario
- ✅ `script-006.sql` aplicado y `gessalud-shopping` desplegada (2026-06-14). Queda la verificación funcional y de RLS con dos cuentas.

## Iteración 5 — Alimentos + Recetario (cerrada 2026-06-14; backend aplicado y verificado)

> `script-004.sql` (+ `005`/`007` del rediseño) y el bucket privado `gessalud` (Storage) **aplicados**; funciones del recetario **desplegadas** (2026-06-14). Quedan las verificaciones del propietario contra el backend real y la RLS/Storage con dos cuentas (T5-07), y V-05 (verificaciones arrastradas de It-4). Notas completas en `docs/04-release/it-05.md`.

### Añadido
- Catálogo de alimentos (T5-02): `src/features/foods/` + `/foods` sobre `gessalud_foods` (catálogo propio creado vacío). Alta con **tipo de medición** (ud/ml/gr) y **calorías de referencia** (por ud / 100 ml / 100 gr) con check **"Se pondrá más tarde"**; edición de **solo nombre y calorías** (unidad inmutable); **borrado lógico** (`deleted_at`): desaparece del catálogo y selectores pero las recetas lo siguen resolviendo; aviso **`(!)` amarillo** sin calorías. `FoodSelector` reutilizable con **alta al vuelo**.
- Recetario (T5-03): `src/features/recipes/` + `/recipes` sobre `gessalud_recipes` y `gessalud_recipe_ingredients`. Info completa (nombre, descripción, raciones, pasos, tiempo) + **foto** en bucket privado `gessalud` (URL firmada, `RecipeImage`). Ingredientes = alimento (elegido o creado) + **cantidad decimal** (coma admitida), unidad heredada del alimento. **Calorías por ración autocalculadas** (`calories.ts`); total desconocido con aviso `(!)` si falta algún dato.
- Borradores y guard de salida (T5-04): **"Guardar como borrador"** (siempre) / **"Guardar definitivamente"** (solo con raciones y ≥ 1 ingrediente); borradores en **rojo con `(!!)`** (prioridad sobre el `(!)`). Popup al salir/recargar con cambios sin guardar (No salir / Guardar como borrador), `use-unsaved-guard.ts`.
- Navegación (T5-05): "Recetas" y "Catálogo de alimentos" en "Más" bajo "Alimentación"; títulos de cabecera de `/recipes` y `/foods`.
- `supabase/sql/script-004.sql`: `gessalud_foods` + `gessalud_recipes` + `gessalud_recipe_ingredients` con RLS y políticas del bucket privado `gessalud` (Storage).
- Datos (ADR-005): descriptores `foodsResource` y `recipesResource`; páginas con `useResource`/`useRegisterPageRefresh` y mutaciones con `setData`.
- Tests (T5-06): 17 tests nuevos (133 en total) — cálculo de calorías, esquemas de alimento/ingrediente/receta y componente `FoodForm`.

### Cambiado
- `/foods` y `/recipes` dejan de ser estados vacíos provisionales; HU-023 implementada (catálogo solo propio, sin seed global, por decisión del propietario).

### Arquitectura — Acceso a datos por Edge Functions REST (ADR-006, decisión del propietario)
- **Todas** las operaciones de datos pasan ahora por **Edge Functions, una por recurso** (un recurso = un URI), en vez de PostgREST directo. Diseño **REST**: la misma función solo se reutiliza por **método HTTP** (`GET` listar, `POST` crear, `PUT` actualizar, `PATCH` parcial, `DELETE` borrar); entidades distintas en funciones distintas. **11 funciones**: `gessalud-weight`, `gessalud-sleep-logs`, `gessalud-sleep-tags`, `gessalud-activity-logs`, `gessalud-activity-types`, `gessalud-habits`, `gessalud-habit-events`, `gessalud-milestones`, `gessalud-profile`, `gessalud-foods`, `gessalud-recipes`. Plumbing común en `_shared/rest.ts` (`serveResource`).
- Modelo **proxy con el JWT del usuario + RLS** (no service role): la función verifica el token, despacha por método con un cliente scopeado al token (RLS intacta) y toma el `user_id` del token, no del payload.
- Cliente: `src/lib/data-gateway.ts` (`invokeRest` + `DataGatewayError`). **Migrados los 8 módulos** (peso, sueño, deporte, hábitos, hitos, perfil, alimentos, recetas): conservan tipos de fila, mapeadores y `XxxApiError`; cambia solo la llamada. Storage (fotos de receta) y auth siguen siendo directos.
- Documentación: `ADR-006`, arquitectura §3 y regla de datos del skill `modern-front`.
- **Despliegue (propietario)**: una función por una, `supabase functions deploy gessalud-weight` … `gessalud-recipes`.

### Rediseño del recetario — flujo de creación por pasos (2026-06-14)
- El recetario pasa de un formulario único a un **asistente (wizard) con combo navegador**: secciones **Información** (nombre, descripción, raciones, tiempo) → **Ingredientes** → **Paso 1, Paso 2…**. Combo + flechas para ir a cualquier sección al instante; cada paso añadido/eliminado aparece/desaparece del combo (`recipe-wizard.tsx`, reemplaza a `recipe-form.tsx`).
- **Pasos con foto**: cada paso tiene instrucción y **1 foto opcional**. Nueva tabla `gessalud_recipe_steps` (`script-005.sql`); el campo `instructions` y la foto de portada (`image_path`) quedan en desuso. La **miniatura del listado es la foto del último paso** (la más cercana al resultado final).
- **Ingredientes con autocompletado**: el `FoodSelector` deja el `<select>` por una **búsqueda con autocompletado** (insensible a acentos) para catálogos grandes; **"Nuevo alimento" abre un popup modal** (en vez de formulario en línea) para evitar mismatches de hidratación al crecer el formulario.
- **Guard de salida con tres opciones** al cambiar de pestaña/recargar con cambios: "Guardar como borrador", "No salir" y **"Salir sin guardar"** (`use-unsaved-guard.ts`). Se puede **guardar definitivamente incluso sin pasos** (siguen exigiéndose raciones y ≥ 1 ingrediente).
- Backend `gessalud-recipes`: el `POST`/`PUT` reemplaza también los pasos (`gessalud_recipe_steps`); las fotos de paso se suben directas a Storage (`<uid>/steps/…`) y se limpian al eliminar/editar.
- **Despliegue (propietario)**: ✅ `script-005.sql` aplicado y `gessalud-recipes` redeplegada (2026-06-14).

### Modo cocina y valoraciones del recetario (2026-06-14)
- **Modo visualización/cocina**: al pulsar una receta se abre un visor paso a paso (`recipe-viewer.tsx`) con **barra de progreso arriba** (preparación + un segmento por paso, "quedan N pasos"). Primera pantalla de **preparación** (info + ingredientes); con **Siguiente** o **arrastrando a la derecha** se avanza paso a paso (foto + instrucción), y **arrastrando a la izquierda** se retrocede.
- **Encuesta final**: al terminar, pantalla de enhorabuena con **valoración de 1-5 estrellas**, **observaciones** opcionales y **Finalizar**. Las valoraciones se guardan en la receta (histórico) y la tarjeta/preparación muestran la **media** y el número.
- Datos: nueva tabla `gessalud_recipe_ratings` (`script-007.sql`) y función **`gessalud-recipe-ratings`** (`POST`); `gessalud-recipes` (GET) devuelve las valoraciones con la receta. Helper puro `averageStars` (`recipes/ratings.ts`) con tests.
- **Ajustes del editor**: el botón **"Añadir paso"** ahora resalta (relleno primario) y se alinea a la derecha, bajo "Añadir foto"; la barra de **guardar** queda **pegada abajo** (sticky por encima de la navegación); **"Cancelar"** lanza el **mismo aviso de salida**; y en el popup el orden pasa a **Guardar como borrador → Salir sin guardar → No salir**.
- **Foto del paso (móvil)**: en cada paso la **foto va encima de la instrucción** y al pulsar "Añadir foto" se elige entre **Galería** o **Hacer foto** (input con `capture="environment"`, pensado para el móvil). **Confirmación** al **eliminar un paso** y al **quitar un ingrediente** para evitar borrados accidentales.
- **Corrección**: crear un alimento al vuelo dentro de una receta ya no dispara el aviso de salida ni pierde la receta en curso. El modal "Nuevo alimento" se renderiza con un **portal a `document.body`** para no anidar su `<form>` dentro del `<form>` del wizard (los formularios anidados provocaban un envío/navegación nativa en el WebView que activaba el guard de `beforeunload`). El alimento se guarda y la receta se conserva.
- **Despliegue (propietario)**: ✅ `script-007.sql` aplicado y `gessalud-recipe-ratings` desplegada (2026-06-14).

## Mantenimiento — Caché de datos en cliente (2026-06-13)

> Corrección transversal previa a It-5 (ADR-005). No es una iteración de funcionalidad.

### Cambiado
- Las páginas dejan de recargar datos al navegar (antes 3–6 llamadas por navegación). Nueva caché compartida por recurso en el layout autenticado (`src/features/shared/data-cache.tsx` + `resources.ts`): `useResource` pide cada recurso solo la primera vez; las mutaciones actualizan la caché en memoria y se reflejan entre páginas sin nuevas llamadas.
- Botón "Actualizar esta página" en la cabecera (a la izquierda del perfil) que refresca solo la página actual (`useRegisterPageRefresh`/`usePageRefresh`).
- Migradas todas las páginas de It-2..It-4: peso/salud, hábitos, hitos, sueño, deporte, dashboard y perfil. Convención obligatoria para It-5+ (ADR-005).
- Tests: `data-cache.test.tsx` (carga única, no-refetch al re-montar, `refresh`, `setData`); 101 tests en total.

## Iteración 4 — Sueño + Deporte (código 2026-06-13; pendiente verificación del propietario)

> `script-003.sql` aplicado por el propietario el 2026-06-13. Quedan abiertas las verificaciones del propietario contra el backend real (criterios de backend de T4-01/T4-03/T4-05 y RLS T4-07) y el cierre formal (T4-08: `docs/04-release/it-04.md`, criterios M1/M3/M4 en `requisitos.md` y redacción de It-5). V-03 (cierre del MVP It-0..It-3) sigue pendiente.

### Añadido
- Feature Sueño (T4-01/T4-02): `src/features/sleep/` sobre `gessalud_sleep_logs`, con catálogo de etiquetas ampliable (`gessalud_sleep_tags`) y N:M (`gessalud_sleep_log_tags`). `/sleep` real: horas prefijadas editables (acostarse = hora actual, despertar = 08:00), **duración estimada** (`bedtime → wake_time` con cruce de medianoche, `duration.ts`), **checks de calidad** como botones ampliables por el usuario, y **flujo de dos fases** por franja horaria (`phase.ts`: registrar al acostarse / completar al despertar) con marca `is_complete`. Resumen de 7 días: media de duración + gráfica de barras (`SleepBarChart`, ADR-004).
- Feature Deporte (T4-03/T4-04): `src/features/activity/` sobre `gessalud_activity_logs` y catálogo `gessalud_activity_types` (global + propio, con alta de tipo propio). `/activity` real: tipo, **solo fecha**, **estado de finalización** (Parcial/Completo/Excedido), **calidad 1–5 estrellas** y nota; historial con edición/borrado; frecuencia semanal de **sesiones** (4 semanas, `frequency.ts`).
- Dashboard (T4-05): aviso **"Completar noche"** si hay una noche sin completar (si no, tarjeta de último sueño) y tarjeta de actividad de la semana (sesiones), navegables, conservando las tarjetas de It-3 (peso, hábito, hito).
- `supabase/sql/script-003.sql`: `is_complete` en sueño; catálogo `gessalud_sleep_tags` + N:M `gessalud_sleep_log_tags` con RLS y seed; en deporte `completion` y `quality`, con `duration_minutes` opcional.
- Tests (T4-06): 42 tests nuevos (98 en total) — duración con cruce de medianoche, franja horaria (`phase`), media de 7 días, esquemas de sueño/deporte, frecuencia semanal y componente `SleepForm` (modos registro y completar).

### Cambiado
- `/sleep` y `/activity` dejan el estado vacío provisional de It-1 y muestran datos reales.
- **Rediseño de campos** (decisión del propietario, 2026-06-13) respecto a la primera versión de la iteración: deporte pierde duración y los 4 combos (intensidad/fatiga/recuperación/cardio) en favor de estado + estrellas, y la frecuencia semanal cuenta solo sesiones (sin minutos); sueño pasa de combos numéricos (calidad/somnolencia/despertares/siesta/ronquidos) a checks-etiqueta ampliables con flujo de dos fases, y la calidad deja de ser numérica.
- Columnas de It-2 que dejan de usarse se conservan (nullable) sin pérdida de datos; `modelo-de-datos.md` actualizado (v0.3) con las tablas y columnas nuevas.

## Iteración 3 — Hábitos e hitos (código cerrado 2026-06-12)

> Notas completas en `docs/04-release/it-03.md`. Con It-3, el MVP (It-0..It-3) queda completo en código a falta de las verificaciones del propietario (V-03 en `tareas-iteracion-04.md`). Las verificaciones de It-1/It-2 (V-01, T2-06 y criterios de T2-02..T2-05) fueron confirmadas por el propietario al inicio de esta iteración: It-1 e It-2 cerradas al completo.

### Añadido
- Feature Hábitos (T3-01/T3-02): `src/features/habits/` (CRUD sobre `gessalud_habit_trackers`, eventos sobre `gessalud_habit_events`, `habitDays` como función pura) y `/habits` real: días acumulados por hábito, recaída/riesgo/nota con la motivación visible (riesgo en ≤ 2 toques, CU-03), historial por hábito, archivado/reactivación y borrado solo sin eventos.
- Feature Hitos (T3-03): `src/features/milestones/` y página propia `/milestones` (decisión del propietario: entrada en "Más" justo encima de Perfil) con línea temporal, edición/borrado y hito destacado único (al destacar uno se des-destaca el anterior).
- Dashboard (T3-04): tarjetas "Hábito" (el activo con más días acumulados) e "Hito destacado" (contador de días), navegación en un toque, conservando las tarjetas de peso de It-2.
- `src/lib/dates.ts`: utilidades de fecha compartidas (`todayIsoDate`, `daysBetween`, `isoDateOfTimestamp`).
- Tests (T3-05): 21 tests nuevos (56 en total) — racha con recaídas, esquemas de hábitos/eventos/hitos y componente `HabitForm`.

### Cambiado
- `/habits` deja el estado vacío provisional de It-1; "Más" añade la entrada "Hitos"; el resaltado de pestaña y los títulos de cabecera incluyen `/milestones`.
- Cierre retroactivo: T-07/T-08 (It-1) y todas las tareas de It-2 pasan a `Done` tras las verificaciones del propietario (V-01, V-02, T2-06); criterios M0 completos y M5 (peso/IMC) marcados en `requisitos.md`.

## Iteración 2 — Perfil + Peso/IMC + Dashboard mínimo (código cerrado 2026-06-12)

> Notas completas en `docs/04-release/it-02.md`. Quedan abiertas las verificaciones del propietario contra el backend real (V-01, T2-06 y los criterios marcados en T2-02..T2-05), arrastradas como V-02 a It-3.

### Añadido
- ADR-004: gráficas con **Recharts** (cierra DP-04 y T2-01); las pantallas la usan solo a través de envoltorios en `components/charts/` y con colores por tokens.
- Feature Perfil (T2-02): `src/features/profile/` (API con upsert sobre `gessalud_profile_settings`, esquema zod con rangos del SQL) y formulario en `/profile` (altura, peso inicial, objetivos, unidades) con carga/reintento y estado de guardado.
- Feature Peso (T2-03): `src/features/weight/` (CRUD sobre `gessalud_weight_logs`, IMC como función pura con rangos OMS sin interpretación clínica, stats de período) y `/health` real: alta rápida, historial con edición/borrado e IMC por registro (o aviso con CTA al perfil si falta la altura).
- Gráfica de evolución de peso (T2-04): `components/charts/weight-line-chart.tsx` con selector 7/30 días y delta textual del período (RAC-04).
- Dashboard mínimo (T2-05): tarjetas "Peso actual" (peso + IMC + delta) y "Último registro" enlazadas a `/health`, CTA "Registrar peso" (≤ 2 toques, CU-01) también en el estado vacío.
- Tests (T2-07): 23 tests nuevos (35 en total) — IMC con casos límite, esquemas de perfil y peso, y componente `WeightForm` con envío mockeado.

### Cambiado
- `/health`, `/` (Resumen) y `/profile` dejan los estados/avisos provisionales de It-1 y muestran datos reales.
- La pestaña "Registrar" pospuesta en It-1 (T-10) se resuelve como CTA en el dashboard; no se añade quinta pestaña.
- Dependencia nueva: `recharts` (única librería añadida en la iteración).

## Iteración 1 — Base técnica + Autenticación (cerrada 2026-06-12)

> Notas completas en `docs/04-release/it-01.md`. T-07/T-08 quedan con la verificación V-01 trasladada a It-2.

### Añadido
- ADR-002: identidad visual — tema oscuro permanente con paleta verde de salud; tokens Tailwind en `app/src/app/globals.css` y migración de las pantallas de auth.
- App Next.js 16 en `app/` (T-05) con Capacitor 8 + proyecto Android (T-06, APK debug compilado).
- Cliente Supabase, `SessionProvider`/`useSession`, `AuthGuard` y API de auth contra las Edge Functions (T-07).
- Pantallas reales de login y registro con zod y manejo de errores (T-08).
- Skill de proyecto `.claude/skills/modern-front`.
- `supabase/functions/_shared/` (`http.ts`, `supabase.ts`) y refactor de `auth-login`/`auth-register` para usarlo, redesplegadas y verificadas (T-09). Mejora de contrato acordada: body JSON malformado ahora devuelve 400 (antes 500).
- ADR-003: confirmación de email activada (cierra DP-03 y T-04).
- Shell de la app (T-10): navegación inferior de 4 pestañas, cabecera, 8 pantallas con estados vacíos; verificado en APK debug por el propietario (cierra también T-06).
- Base de testing (T-11): Vitest + Testing Library (12 tests) y tests Deno de `_shared/http.ts` (7); instrucciones en README.

### Cambiado
- Constitución §2 y arquitectura §2: de "modo claro inicialmente" a tema oscuro permanente (ADR-002); el modo oscuro deja de ser funcionalidad futura en el roadmap.
- El ADR de confirmación de email (T-04/DP-03) pasa a numerarse ADR-003.

## Iteración 0 — Documentación inicial SDD (2026-06-12)

### Añadido
- `README.md` con visión, stack, estructura y estado del proyecto.
- Constitución del proyecto (`docs/00-constitution/constitucion.md`).
- Arquitectura inicial (`docs/00-constitution/arquitectura.md`).
- Requisitos iniciales con historias de usuario y criterios de aceptación por módulo (`docs/01-specs/requisitos.md`).
- Modelo de datos inicial con RLS (`docs/01-specs/modelo-de-datos.md`).
- Revisión de las Edge Functions existentes `auth-login` y `auth-register` (`docs/01-specs/revision-edge-functions.md`).
- Hoja de ruta con MVP, iteraciones, riesgos y decisiones pendientes (`docs/02-roadmap/roadmap.md`).
- Tareas de la iteración 1 (`docs/03-tasks/tareas-iteracion-01.md`).
- ADR-001: estructura de carpetas de Supabase (`docs/decisions/ADR-001-estructura-supabase.md`).
- `supabase/sql/script-001.sql`: referencia del esquema preexistente (`profiles`, `profile_rol`; no ejecutable).
- `supabase/sql/script-002.sql`: tablas nuevas con prefijo `gessalud_` (configuración de perfil, salud, hábitos y notas), RLS, seeds de catálogos e índices.

### Respetado sin cambios
- Edge Functions existentes `supabase/functions/auth-login/` y `supabase/functions/auth-register/`.
- Tablas preexistentes `profiles`, `rol` y `profile_rol` (documentadas como referencia en `script-001.sql`).

### Cambiado (misma iteración, tras revisión del usuario)
- Convención adoptada: toda tabla nueva lleva prefijo `gessalud_` (constitución §7 y §8).
- Los campos de configuración del perfil se mueven de `profiles` (preexistente, intocable) a la nueva tabla `gessalud_profile_settings`.

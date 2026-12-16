# Tareas — Iteración 12: Diario nutricional (fase 5 de 5) — objetivos e informes

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-12-16).
> Objetivo: que cada usuario fije sus objetivos de kcal y macros (también por día de la semana y con la parte de kcal de ejercicio que quiera) y vea informes semanales y mensuales de su diario.
>
> **Estados posibles**: `Pending` · `Done`. Recordatorio §8.7: el propietario aplica SQL, despliega funciones y verifica.

## Decisiones (2026-12-16)

- **D12-1 · Objetivo diario**: kcal (2000 por defecto) y macros **en % de las kcal** (50 / 30 / 20 por defecto; deben sumar 100 ± 1) **o en gramos**. Cambiar de modo convierte los valores para que el objetivo no cambie (4 / 9 / 4 kcal por gramo). Una pista en vivo muestra la otra unidad.
- **D12-2 · Por día de la semana**: opcional. Cada día puede tener su propio objetivo completo; el resto usa el general. "Usar el objetivo diario" quita el propio.
- **D12-3 · Ejercicio**: "% de las kcal de ejercicio que se suman al objetivo", 0–100. **100 % por defecto** para no cambiar lo acordado en It-9 (las kcal del deporte suben el objetivo y los macros en proporción). La especificación original proponía 0 %; se deja configurable.
- **D12-4 · Almacenamiento**: un registro por usuario (`gessalud_nutrition_goals`, `script-014.sql`), sincronizado como el resto (ADR-007, ampliación It-12). Sin objetivos guardados, el diario muestra "Objetivo por defecto".
- **D12-5 · Informes** (semana lunes–domingo o mes natural, con flechas): media diaria de kcal y macros, días registrados, días por encima del objetivo (con su ejercicio), gráfico de kcal por día frente al objetivo, reparto de kcal por comida y los 10 alimentos que más kcal aportan. Se calculan en el dispositivo: funcionan sin conexión.
- **D12-6 · Qué cuenta**: solo días con registros y no futuros (un día futuro es "planificado": se lista, pero no entra en medias, reparto ni alimentos). Los totales importados de MyFitnessPal no son alimentos: no entran en la lista de alimentos (se indica cuántas kcal se dejan fuera), pero sí en medias y reparto.
- **D12-7 · Navegación**: "Objetivos" e "Informes" en "Más"; enlace "Objetivos" en la tarjeta de calorías del diario.
- **D12-8 · Inicio** (mejora pedida tras la fase 5): la pantalla de inicio (`/`) es el **Diario**; el Resumen pasa a `/summary`. `/diary` redirige a `/` para los enlaces antiguos.
- **D12-9 · Registro rápido ampliado**: el "+" añade **Agua** (contador de vasos de hoy en la propia hoja), **Peso** (formulario en la propia hoja; actualiza el historial si ya estaba cargado, sin pedirlo) y **Sueño** (abre la página de Sueño con el formulario que toque: registrar la noche o completarla).
- **D12-10 · Sincronización económica**: para no agotar las invocaciones de Edge Functions (plan gratuito compartido con otras apps), solo se sube lo que ha cambiado y solo se descarga todo al abrir la app o con "Actualizar"; volver a la app (cambio de pestaña, segundo plano) no sincroniza. Detalle en ADR-007 (ampliación It-12, sincronización económica).

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| T12-01 | `script-014.sql`: `gessalud_nutrition_goals` + `gessalud_upsert_nutrition_goals` | Backend (SQL) | Código listo; **aplicación del propietario** |
| T12-02 | Función `gessalud-nutrition-goals` (`GET ?since` + `PUT { items }`) | Backend (functions) | Código listo; **despliegue del propietario** |
| T12-03 | Modelo de objetivos, tabla local y sincronización | Frontend (datos) | Done (tests) |
| T12-04 | Página "Objetivos" y uso en el diario | Frontend | Impl. completa; verificación del propietario |
| T12-05 | Cálculo de informes | Frontend (datos) | Done (tests) |
| T12-06 | Página "Informes" con gráfico | Frontend | Impl. completa; verificación del propietario |
| T12-07 | Tests | Testing | Done (269 en total) |
| T12-09 | Mejoras: Diario como inicio, registro rápido de agua, peso y sueño, sincronización económica | Frontend | Impl. completa (tests); verificación del propietario |
| T12-08 | Verificación del propietario | Verificación | Pending |

## Verificación (propietario) — T12-08

1. Aplicar `script-014.sql` y desplegar `gessalud-nutrition-goals`; generar la APK.
2. Diario: sin objetivos guardados aparece "Objetivo por defecto" (2000 kcal).
3. "Más" → "Objetivos": poner 1800 kcal en gramos (p. ej. 200 / 60 / 120 g) y guardar; el diario usa el nuevo objetivo.
4. Poner un objetivo propio para el sábado; el sábado el diario lo usa y el resto de días no.
5. Cambiar el % de ejercicio a 50: un día con 400 kcal de deporte suma 200 al objetivo.
6. Sin conexión: cambiar el objetivo, reconectar y comprobar que llega al servidor (y, al abrirlo o pulsar "Actualizar", a otro dispositivo).
7. "Más" → "Informes": semana y mes; comprobar media, días por encima, reparto por comida y alimentos. Los totales de cada día coinciden con el diario.
8. Al abrir la app se ve el **Diario**; "Resumen" está en la barra inferior.
9. "+" → **Agua**: "Beber un vaso" suma uno; **Peso**: guardar 70,5 kg y verlo en "Salud"; **Sueño**: abre Sueño con el formulario.
10. **Sincronización**: con las herramientas de desarrollo del navegador (pestaña Red) o el panel de Supabase, cambiar de pestaña y volver no hace llamadas; añadir una comida hace **una** (`gessalud-diary-entries`); abrir la app o pulsar "Actualizar" hace la pasada completa (9 descargas).
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

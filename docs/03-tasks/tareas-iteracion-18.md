# Tareas — Iteración 18: Informe de progreso con refuerzo positivo

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-12-19).
> Objetivo: que los informes animen a seguir con la dieta cuando va bien, digan cuánto queda para el peso objetivo según el ritmo real y avisen de forma directa cuando la ingesta no es saludable.
>
> **Estados posibles**: `Pending` · `Done`. Sin cambios de backend: no hay SQL ni funciones que aplicar.

## Decisiones (2026-12-19)

- **D18-1**: **hoy no entra en las medias** de los informes ni en «por encima del objetivo» (aún no se han registrado todas las comidas). Se sigue mostrando en la gráfica y en el detalle como «en curso»; el reparto por comida y los alimentos sí lo incluyen.
- **D18-2**: el progreso se calcula con los **días seguidos registrados que terminan ayer**, hasta los **14 últimos**; hacen falta **al menos 7** (una semana entera, con laborables y fin de semana). Con huecos la media escondería los días olvidados. Si ayer está vacío la cuenta empieza de cero (se puede completar ayer, como en la racha).
- **D18-3**: déficit estimado = gasto diario **recalculado con el último peso** registrado desde que empezó el plan (o el peso de inicio sin registros, también sin conexión) + kcal de ejercicio sumadas al objetivo − media ingerida. Al bajar de peso el gasto baja y el ritmo se ralentiza de forma natural.
- **D18-4**: comparación con comer exactamente el objetivo: **±5 % del objetivo = según el plan**; por debajo = **mejor de lo previsto** (enhorabuena y días que se ahorra); por encima con pérdida = **algo más despacio** (días de más y cuánto recortar); sin pérdida estimada o más de 2 años = **sin pérdida estimada** (animar a bajar poco a poco, sin culpa).
- **D18-5**: **la salud primero, igual que en Objetivos**: si la media está claramente por debajo del objetivo (más del 5 %) y rompe un límite del plan (ingesta mínima 1.500/1.200 kcal, déficit máximo min(750, 20 % del gasto) o más del 1 % del peso por semana), o si los pesos de las últimas 4 semanas (al menos 2 registros separados 2 semanas) bajan más del 1 % por semana, **no se da ninguna estimación**: se pide registrar bien todo, comer más y consultar con un médico o dietista-nutricionista. Por debajo de 800 kcal se avisa de que probablemente falten comidas por registrar.
- **D18-6**: solo semanas y mes aproximado («unas 12 semanas, hacia marzo de 2027»), nunca una fecha exacta (como en Objetivos). Aviso de que las estimaciones son orientativas al final del informe.
- **D18-7**: la tarjeta «Tu progreso» va arriba de «Informes» y no depende de la semana o el mes elegidos (siempre es «ahora»). Los pesos salen de la caché compartida (una carga, ADR-005); el resto, de la base local.

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| T18-01 | Informes: hoy fuera de las medias y de «por encima»; «en curso» en el detalle; aviso sin días terminados | Frontend (datos) | Done (tests) |
| T18-02 | Cálculo puro (`features/diary/progress.ts`): días seguidos, déficit estimado, límites, tendencia de peso, días restantes/ahorrados | Frontend (datos) | Done (tests) |
| T18-03 | Mensajes (`progress-messages.ts`): enhorabuena, según el plan, más despacio, sin pérdida, aviso de salud, faltan días, objetivo alcanzado, mantenimiento | Frontend | Done (tests) |
| T18-04 | Tarjeta «Tu progreso» arriba de Informes y aviso orientativo al final | Frontend | Done (tests) |
| T18-05 | Tests: 369 en total (28 nuevos) | Testing | Done |
| T18-06 | Verificación del propietario | Verificación | Pending |

## Verificación (propietario) — T18-06

1. Generar la APK (no hay SQL ni funciones nuevas).
2. Con un plan en «Objetivos» y 7 o más días seguidos registrados hasta ayer: «Informes» muestra arriba «Tu progreso» con la media, el tiempo que queda (semanas y mes) y el mensaje según el ritmo.
3. Con menos de 7 días seguidos: «Aún faltan días para tu informe de progreso» con los días que faltan.
4. Comiendo por debajo del objetivo (sin pasar los límites): «¡Enhorabuena! Vas mejor de lo previsto» con los días que te ahorras. Por encima: «algo más despacio» con lo que recortar, o «no se estima pérdida» si te pasas del gasto.
5. Con una media muy baja: aviso rojo sin estimaciones, que pide registrar todo, comer más y consultar con un profesional.
6. Con peso registrado desde que empezó el plan: «Ya llevas N kg menos…» y la nota con el último peso. Sin él: nota con el peso de inicio y botón «Registrar mi peso».
7. La «Media diaria» de la semana actual no cuenta hoy («Sin contar hoy…»); hoy aparece «en curso» en el detalle.
8. Al final del informe, el aviso de que las estimaciones son orientativas.
9. Modo avión: todo funciona (con el peso de inicio si los pesos no se habían cargado).
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

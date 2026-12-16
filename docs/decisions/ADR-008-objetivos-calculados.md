# ADR-008 — Objetivos de kcal calculados con límites de seguridad

- **Estado**: Aceptado (2026-12-16)
- **Decisor**: propietario
- **Relacionado**: constitución §4 (límites médicos), ADR-007 (offline-first), especificación `docs/01-specs/objetivos-calculados.md`.

## Contexto

En It-12 el objetivo de kcal se escribía a mano (también por día de la semana), sin ninguna comprobación: se podía fijar una ingesta muy restrictiva. El propietario pide que "Objetivos" calcule las kcal a partir de un cuestionario y que **la salud tenga prioridad sobre el plazo**.

La constitución (§4) prohíbe diagnosticar y exige avisos visibles; no prohíbe estimaciones genéricas. Una estimación de gasto energético con fórmulas estándar y límites prudentes es información orientativa, no un diagnóstico ni una pauta médica.

## Decisión

1. Las kcal del objetivo **solo** salen de un plan calculado en el dispositivo (Mifflin-St Jeor × factor de actividad del día a día; déficit = kg × 7700 / días). El usuario reparte macros y el % de ejercicio, pero no escribe kcal.
2. Tres límites independientes, sin confirmación que los salte: velocidad ≤ 1 %/semana (aviso por encima de 0,5 %), ingesta ≥ 1.500/1.200 kcal (nunca < 800) y déficit ≤ min(750, 20 % del TDEE). Si el plazo no los cumple, se propone el plazo mínimo y el recomendado.
3. Solo adultos (18–80), IMC objetivo ≥ 18,5 y confirmación de no estar en situaciones que requieren pauta profesional (embarazo, lactancia, TCA, enfermedad con dieta pautada). Mantener peso sí; ganar peso no se ofrece.
4. Se eliminan los objetivos por día de la semana (podían saltarse los límites).
5. El plan se guarda como `jsonb` en `gessalud_nutrition_goals.plan` (`script-015.sql`) y se sincroniza como el resto (ADR-007). El cliente lo vuelve a validar al leerlo; el servidor solo exige que sea un objeto (la RLS ya limita cada fila a su dueño).
6. Aviso visible en la página: estimación orientativa, consultar con un profesional sanitario.

## Consecuencias

- Un usuario sin plan ve el objetivo por defecto (2.000 kcal) aunque hubiera escrito otras kcal en It-12.
- Las constantes viven en `features/diary/weight-plan.ts`; cambiarlas requiere actualizar esta decisión y los tests.
- La columna `weekdays` se conserva en el servidor (la app sube `{}`) para no romper APK anteriores.
- El recálculo automático con la tendencia de peso queda para un sprint futuro (especificación §7).

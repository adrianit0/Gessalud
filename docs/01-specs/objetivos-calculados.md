# Especificación — Objetivos calculados con límites de seguridad (It-13)

> Documento de Fase 2 — Especificar. Versión 0.1 (2026-12-16). Sustituye el objetivo de kcal manual de It-12 (HU-089).
> Decisión de producto: ADR-008. Tareas: `docs/03-tasks/tareas-iteracion-13.md`.

## 1. Principio

El módulo de objetivos es un **sistema de cálculo nutricional con límites de seguridad**, no una calculadora que resta calorías hasta llegar a una fecha. **El plazo nunca tiene prioridad sobre la salud**: si el plazo pedido no cumple los límites, no se puede guardar, ninguna confirmación permite saltárselo y la app propone el plazo más corto que sí los cumple.

## 2. Cuestionario (7 datos + confirmación)

| Dato | Rango aceptado | Motivo |
|---|---|---|
| Edad (años enteros) | 18–80 | Metabolismo basal; los mínimos son de adultos |
| Sexo biológico | Hombre / Mujer | La fórmula y el mínimo de kcal cambian |
| Altura (cm) | 120–230 | Metabolismo basal e IMC objetivo |
| Peso actual (kg, 1 decimal) | 35–300 | Punto de partida |
| Peso objetivo (kg, 1 decimal) | 35–300 | Peso a perder |
| Plazo deseado (semanas enteras) | 1–260 | Déficit necesario (días = semanas × 7) |
| Actividad del día a día | 5 niveles | Gasto diario total |

- **Actividad sin deporte**: la pregunta es solo sobre el trabajo y el día a día. El deporte se apunta en Actividad y se suma aparte al objetivo de ese día (`exercise_percent`, It-9/It-12).
- **Confirmación obligatoria** (no se guarda): "no estoy embarazada ni en periodo de lactancia, y no tengo un trastorno de la conducta alimentaria ni una enfermedad que requiera una dieta pautada". Sin marcarla no se crea el objetivo.
- **Prerrelleno** (sin llamadas extra): altura del perfil y último peso, solo si otra página ya los cargó; o las respuestas del objetivo actual al recalcular.
- No se pregunta por % de grasa, masa muscular ni medidas (fuera del alcance de esta versión).

## 3. Cálculo

1. **Metabolismo basal** (Mifflin-St Jeor): hombre `10·P + 6,25·A − 5·E + 5`; mujer `10·P + 6,25·A − 5·E − 161` (P = peso actual, A = altura, E = edad).
2. **Gasto diario (TDEE)** = BMR × factor: Sedentario 1,20 · Ligero 1,375 · Moderado 1,55 · Alto 1,725 · Muy alto 1,90.
3. **Pérdida**: kg = actual − objetivo; kg/semana = kg / semanas; % semanal = kg/semana / peso actual.
4. **Déficit diario** = kg × 7700 / días (aproximación, no equivalencia fisiológica).
5. **Objetivo** = TDEE − déficit (redondeado a kcal enteras).

Ejemplo (ficticio): hombre, 30 años, 180 cm, 90 kg, moderado → BMR 1.880, TDEE 2.914. Para 80 kg en 30 semanas: déficit 367 kcal, objetivo **2.547 kcal/día**, 0,33 kg/semana (0,37 %).

## 4. Límites de seguridad (los tres deben cumplirse)

| Control | Regla | Si no se cumple |
|---|---|---|
| Velocidad | ≤ 0,5 %/semana del peso actual: sin aviso. 0,5–1 %: permitido con aviso, sin presentarlo como ritmo recomendado. > 1 %: | Bloqueado |
| Ingesta mínima | ≥ 1.500 kcal (hombre) / 1.200 kcal (mujer); nunca < 800 | Bloqueado |
| Déficit máximo | ≤ min(750 kcal, 20 % del TDEE) | Bloqueado |

Son límites técnicos prudentes de la app, no umbrales médicos.

### Otras reglas
- **Peso objetivo = actual** → objetivo de mantenimiento = TDEE (el plazo no aplica). Si el TDEE queda por debajo del mínimo, no se calcula y se recomienda consultar a un profesional.
- **Peso objetivo > actual** → no disponible en esta versión.
- **IMC objetivo < 18,5** → bloqueado; se indica el peso objetivo mínimo para esa altura.
- **Sin margen**: si TDEE − mínimo ≤ 0, ningún déficit es posible → no se calcula.

## 5. Plazo no permitido: propuesta

- **Plazo mínimo permitido** = el más restrictivo, redondeado a semanas enteras hacia arriba:
  - velocidad: kg / (1 % × peso actual);
  - déficit y mínimo: kg × 7700 / min(déficit máximo, TDEE − mínimo) / 7.
- **Plazo recomendado** = máx(plazo mínimo, kg / (0,5 % × peso actual)).
- Cada propuesta es un botón que rellena el plazo. Se muestra el mes aproximado ("≈ septiembre de 2027"), nunca una fecha exacta de llegada.
- Mensaje con mínimo de kcal: "No es posible alcanzar el peso objetivo en ese plazo sin una ingesta excesivamente restrictiva: necesitarías N kcal diarias, por debajo del mínimo configurado de M kcal. Amplía el plazo…".

## 6. Uso del objetivo

- Las kcal del objetivo salen **solo** del plan. A mano solo se reparten los **macros** (en % que suman 100 ± 1, o en gramos que sumen las kcal del plan ± 5 %) y el **% de kcal de ejercicio**.
- Al cambiar el plan, el reparto de macros conserva sus porcentajes (los gramos se reescalan).
- **Se quitan los objetivos por día de la semana** de It-12: permitían fijar kcal fuera de los límites.
- Sin plan, el diario usa el **objetivo por defecto** (2.000 kcal, 50/30/20 %) con el aviso "Calcula el tuyo en Objetivos".
- El plan guardado se vuelve a comprobar al leerlo del servidor: uno mal formado o que ya no cumpla las reglas se descarta.
- Aviso visible (constitución §4.3): "Esta información es orientativa…".

## 7. Fuera de alcance (sprint futuro)

Recalcular con la evolución real: registro de peso diario opcional, media móvil de 7 días, comparar evolución real y esperada, revisar cada 2–4 semanas, recalcular el TDEE con el nuevo peso, **no reducir kcal ante un estancamiento puntual** (analizar tendencias; el peso diario fluctúa por líquidos y contenido digestivo). Hasta entonces, la página invita a recalcular cuando el peso haya variado unos kilos.

> **It-18 (2026-12-19)** cubre una parte en «Informes» («Tu progreso»): estima el ritmo con la ingesta de los últimos días seguidos y el gasto recalculado con el último peso, compara con el plan y repite estos mismos límites de seguridad sobre la media real. El plan guardado no se recalcula solo. Detalle en `docs/03-tasks/tareas-iteracion-18.md`.

## 8. Criterios de aceptación

1. Hombre 30/180/90, moderado, 80 kg en 30 semanas → 2.547 kcal, sin aviso.
2. Mismo perfil en 21 semanas → 2.390 kcal con aviso de precaución y "Plazo recomendado: 23 semanas".
3. 90 → 75 kg en 9 semanas → "Plazo no permitido", mínimo 29 semanas, recomendado 34; el botón "Guardar objetivo" está desactivado.
4. Mujer 50/160/70, sedentaria, 65 kg en 12 semanas → bloqueado por déficit y mínimo; el plazo mínimo propuesto da ≥ 1.200 kcal.
5. Peso objetivo con IMC < 18,5 → bloqueado con el peso mínimo.
6. Sin la confirmación no se guarda.
7. El diario usa las kcal del plan; en gramos no se pueden guardar macros que sumen otra cosa.

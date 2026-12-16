# Tareas — Iteración 13: Objetivos calculados con límites de seguridad

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-12-16).
> Objetivo: que el objetivo de kcal salga de un cuestionario con tres límites de seguridad, de forma que el plazo nunca tenga prioridad sobre la salud. Especificación: `docs/01-specs/objetivos-calculados.md`; decisión: ADR-008.
>
> **Estados posibles**: `Pending` · `Done`. Recordatorio §8.7: el propietario aplica SQL, despliega funciones y verifica.

## Decisiones (2026-12-16)

- **D13-1**: kcal solo calculadas; a mano solo macros y % de ejercicio. Se quitan los objetivos por día de la semana.
- **D13-2**: peso objetivo = actual → mantenimiento (TDEE); ganar peso no se ofrece.
- **D13-3**: validación: 18–80 años, IMC objetivo ≥ 18,5 y confirmación obligatoria de exclusiones.
- **D13-4**: plazo en semanas enteras; la fecha se muestra solo como mes aproximado.
- **D13-5**: el % semanal se calcula sobre el **peso actual** (inicio del plan).
- **D13-6**: en gramos, los macros deben sumar las kcal del plan ± 5 %.
- **D13-7**: el ejemplo de la petición original (90 kg, 150 días, 0,47 kg/semana) es el 0,52 % semanal, así que según la tabla de zonas queda en **precaución**, no en el rango preferido. Se aplica la tabla (límite 0,5 %).

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| T13-01 | `script-015.sql`: columna `plan jsonb` + `gessalud_upsert_nutrition_goals` con plan | Backend (SQL) | Código listo; **aplicación del propietario** |
| T13-02 | `gessalud-nutrition-goals` lee y guarda `plan` | Backend (functions) | Código listo; **despliegue del propietario** |
| T13-03 | Motor de cálculo `weight-plan.ts` (BMR, TDEE, límites, plazo mínimo/recomendado, validación al leer) | Frontend (datos) | Done (tests) |
| T13-04 | Cuestionario con resultado en vivo y propuesta de plazo (`weight-plan-form.tsx`) | Frontend | Impl. completa; verificación del propietario |
| T13-05 | Página Objetivos: plan + macros y ejercicio; sin objetivos por día; diario e informes con las kcal del plan | Frontend | Impl. completa; verificación del propietario |
| T13-06 | Tests (motor, cuestionario y su componente, macros, objetivos) | Testing | Done (286 en total) |
| T13-07 | Verificación del propietario | Verificación | Pending |

## Verificación (propietario) — T13-07

**Importante**: aplicar `script-015.sql` **antes** de desplegar la función (la función pide la columna `plan`).

1. Aplicar `script-015.sql`; desplegar `gessalud-nutrition-goals`; generar la APK.
2. Diario sin plan: "Objetivo por defecto. Calcula el tuyo en Objetivos." (2.000 kcal).
3. Objetivos: hombre, 30, 180 cm, 90 → 80 kg, 30 semanas, Moderado → 2.547 kcal sin aviso. Marcar la confirmación y guardar; el diario usa 2.547.
4. Recalcular con 21 semanas → aviso de precaución y botón "Plazo recomendado: 23 semanas".
5. 75 kg en 9 semanas → "Plazo no permitido", botón "Guardar objetivo" desactivado; "Plazo mínimo permitido: 29 semanas" rellena el plazo y deja guardar.
6. Peso objetivo 55 kg con 180 cm → "Peso objetivo no permitido" (mínimo 60 kg). Peso objetivo 95 → "Objetivo no disponible".
7. Sin marcar la confirmación → no se guarda y se explica por qué.
8. Macros en gramos que no sumen las kcal del plan (± 5 %) → error; en % siguen sumando 100.
9. Sin conexión: guardar un plan, reconectar y comprobar que llega al servidor (columna `plan`) y a otro dispositivo al abrir la app.
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

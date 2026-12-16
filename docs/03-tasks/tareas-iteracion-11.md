# Tareas — Iteración 11: Diario nutricional (fase 4 de 5) — importar y exportar CSV

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-12-16).
> Objetivo: traer el historial de otra aplicación (exportaciones CSV de **MyFitnessPal**: nutrición y ejercicio) y poder sacar los datos del diario a CSV.
>
> **Estados posibles**: `Pending` · `Done`. Recordatorio §8.7: el propietario aplica SQL y verifica. Los CSV reales **no se suben al repositorio** (es público): los tests usan datos inventados.

## Decisiones (2026-12-16)

- **D11-1 · Nutrición**: cada fila es el total de una comida → **una entrada** "Importado de MyFitnessPal" con `source = import_mfp`, en su fecha y comida. Solo se usan **kcal, grasa, carbohidratos y proteína** (decisión del propietario), aunque el CSV traiga más columnas.
- **D11-2 · Cabeceras**: se leen **por nombre**, sin importar el orden, en español o inglés (`Fecha/Date`, `Comida/Meal`, `Calorías/Calories`, `Grasa (g)/Fat (g)`, `Carbohidratos (g)/Carbohydrates (g)`, `Proteínas (g)/Protein (g)`…), sin distinguir tildes ni mayúsculas. UTF-8 con o sin BOM, decimales con punto, celdas vacías = 0, comillas RFC 4180; `export_headers.note` se ignora.
- **D11-3 · Comidas**: Desayuno/Breakfast → Desayuno; Almuerzo/Lunch → Almuerzo; Cena/Dinner → Cena; Aperitivos/Snacks → Aperitivo; Merienda (exportada por Gessalud) → Merienda. Otras se omiten y se cuentan en la vista previa. Dos filas de la misma fecha y comida en un archivo se suman.
- **D11-4 · Sin duplicados**: cada fila importada recibe un **ID determinista** (hash de usuario + origen + fecha + comida). Si ya existe en el dispositivo (aunque se borrara) se omite: importar el mismo archivo dos veces no añade nada. En el servidor, un índice único parcial `(user_id, entry_date, meal) where source = 'import_mfp'` lo garantiza también (`script-013.sql`). Mover o copiar una entrada importada la convierte en `manual`.
- **D11-5 · Ejercicio**: cada fila → un **registro de deporte** en su fecha (estado "Completo", nota "Importado de MyFitnessPal") con sus minutos y kcal. El deporte se busca por nombre entre los existentes; si no existe se crea como deporte propio. ID determinista por fecha + ejercicio + orden en el día.
- **D11-6 · Vista previa** antes de confirmar: tipo de archivo, filas, días, rango de fechas, kcal totales, filas ya importadas y filas omitidas.
- **D11-7 · Exportar**: rango de fechas → **CSV resumen** con la cabecera exacta de nutrición de MyFitnessPal (un total por fecha y comida; las columnas que Gessalud no tiene van a 0; sodio = sal × 400 mg) y **CSV detallado** (una fila por entrada). En Android el archivo se guarda con `@capacitor/filesystem` y se abre el menú de compartir (`@capacitor/share`); en el navegador se descarga.

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| T11-01 | `script-013.sql`: índice único parcial de importaciones | Backend (SQL) | Código listo; **aplicación del propietario** |
| T11-02 | Lector/escritor CSV e IDs deterministas | Frontend (datos) | Done (tests) |
| T11-03 | Importador de nutrición y ejercicio con vista previa | Frontend | Impl. completa; verificación del propietario |
| T11-04 | Exportador CSV resumen y detallado; guardar/compartir | Frontend | Impl. completa; verificación del propietario |
| T11-05 | Página "Importar y exportar" (en "Más") | Frontend | Impl. completa; verificación del propietario |
| T11-06 | Tests | Testing | Done |
| T11-07 | Verificación del propietario | Verificación | Pending |

## Verificación (propietario) — T11-07

1. Aplicar `script-013.sql`; `npx cap sync android` (plugins `@capacitor/filesystem` y `@capacitor/share`) y generar la APK.
2. "Más" → "Importar y exportar" → elegir el CSV de nutrición: revisar la vista previa (filas, días, rango, kcal) e importar.
3. **Importar el mismo CSV otra vez**: la vista previa indica que todas las filas ya están importadas y no se añade nada.
4. Importar el CSV de ejercicio: aparecen las actividades en Deporte y suman kcal en el diario de su día.
5. Exportar un rango a CSV resumen y a CSV detallado; abrirlos en una hoja de cálculo.
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

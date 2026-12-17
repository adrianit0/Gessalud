# Tareas — Iteración 16: Escáner de código de barras (Open Food Facts)

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-12-17).
> Objetivo: escanear un producto envasado y ver kcal, macros, Nutri-Score, NOVA, alérgenos, ingredientes y aditivos; guardarlo en un histórico del móvil y, desde ahí, añadirlo al diario o pasarlo a «Mis alimentos» con un toque. Especificación: `docs/01-specs/escaner-codigo-barras.md`; decisión: ADR-009.
>
> **Prioridad del propietario (2026-12-17)**: se adelanta a It-14 (dashboard) e It-15 (privacidad).
>
> **Estados posibles**: `Pending` · `Done`. Recordatorio §8.7: el propietario aplica SQL, despliega funciones y verifica.

## Decisiones (2026-12-17)

- **D16-1**: histórico **solo en el móvil** (Dexie `scannedProducts`, versión 5), sin sincronizar; máximo 200 productos.
- **D16-2**: se muestran Nutri-Score, NOVA, alérgenos, trazas, ingredientes, aditivos y foto, además de kcal, los 7 nutrientes, ración y g/ml.
- **D16-3**: `gessalud_foods.barcode` (`script-016.sql`): un código de un alimento vivo abre ese alimento.
- **D16-4**: «Pasar a Mis alimentos» deja el producto en el histórico, enlazado y marcado «En Mis alimentos».
- **D16-5**: Open Food Facts se consulta directamente desde el móvil (solo viaja el código).
- **D16-6**: lector = escáner de Google Play services (`scan()`), sin permiso de cámara. En el navegador solo se escribe el código.
- **D16-7**: lo escaneado se registra en el diario con `foodId = null` y origen `manual` (no hace falta cambiar el check de `source`).

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| T16-01 | `script-016.sql`: columna `barcode` (8–14 dígitos) + `gessalud_upsert_foods` con barcode | Backend (SQL) | Código listo; **aplicación del propietario** |
| T16-02 | `gessalud-foods` lee y guarda `barcode` | Backend (functions) | Código listo; **despliegue del propietario** |
| T16-03 | Plugin `@capacitor-mlkit/barcode-scanning` 8.x + `meta-data barcode_ui` en el manifiesto | Android | Hecho; **`npx cap sync android` + APK del propietario** |
| T16-04 | Lectura de Open Food Facts (`product.ts`): campos, kJ→kcal, sodio→sal, g/ml, alérgenos en español, aditivos, errores | Frontend (datos) | Done (tests) |
| T16-05 | Histórico local (`history.ts`), resolución del código (`lookup.ts`: mi alimento → histórico → Open Food Facts) y paso a «Mis alimentos» (`to-food.ts`) | Frontend (datos) | Done (tests) |
| T16-06 | Página «Escáner» (`/scanner`): escanear o escribir, ficha, histórico, añadir al diario, pasar/editar en Mis alimentos, crear si no existe | Frontend | Impl. completa; verificación del propietario |
| T16-07 | Accesos: «Más → Escáner», «+ → Escanear», botón de escanear en «Registrar» del diario; campo «Código de barras» en el formulario de alimento | Frontend | Impl. completa; verificación del propietario |
| T16-08 | Tests (lectura, consulta, histórico, resolución, paso a alimento, hoja «Añadir», atajo) | Testing | Done (317 en total) |
| T16-09 | Verificación del propietario | Verificación | Pending |

## Verificación (propietario) — T16-09

**Importante**: aplicar `script-016.sql` **antes** de desplegar `gessalud-foods` (la función pide la columna `barcode`).

1. Aplicar `script-016.sql`; desplegar `gessalud-foods`; `npx cap sync android`; generar la APK.
2. **Más → Escáner → «Escanear código»**: se abre el escáner de Google. Escanear un producto envasado: aparece la ficha con foto, Nutri-Score, NOVA, tabla por 100 g y por ración, alérgenos, trazas, aditivos e ingredientes. Vuelve a «Escáner»: el producto está arriba del histórico.
3. **«Añadir al diario»**: elegir ración → «Añadido a … de hoy». En el Diario aparece la entrada con sus kcal y macros. «Mis alimentos» no ha cambiado.
4. **«Pasar a Mis alimentos»**: un toque → aviso verde; el histórico muestra «En Mis alimentos» y el alimento tiene código, marca, ración y valores. Volver a escanear el producto → «Añadir al diario» usa tu alimento.
5. **Modo avión**: escanear un producto ya escaneado → se abre la ficha sin red (sin foto). Uno nuevo → «Sin conexión…».
6. Escribir un código inexistente (p. ej. `12345670`) → «no está en Open Food Facts» → «Crear alimento con este código» con el código ya puesto.
7. **Diario → «Registrar» en una comida → icono de escanear** → tras escanear se abre la elección de ración en esa comida y fecha.
8. **«+» → «Escanear»** abre el escáner directamente (también con la página Escáner ya abierta).
9. Reinstalar la APK (o entrar en otro móvil) → «Actualizar» → escanear el producto del paso 4 → se abre tu alimento (el código ha viajado con él), aunque el histórico esté vacío.
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

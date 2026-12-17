# Especificación — Escáner de código de barras (It-16)

> Documento de Fase 2 — Especificar. Versión 0.1 (2026-12-17). Decisión técnica: ADR-009. Tareas: `docs/03-tasks/tareas-iteracion-16.md`.

## 1. Objetivo

Escanear el código de barras de un producto envasado y obtener **toda la información útil para la app** desde **Open Food Facts** (base de datos abierta), sin tener que salir a otra app (el propietario usa Yuka para esto). Lo escaneado se guarda en un **histórico de búsqueda**, no en «Mis alimentos»; desde el histórico se puede **añadir al diario** o **pasar a «Mis alimentos» con un toque**.

## 2. Decisiones del propietario (2026-12-17)

| ID | Decisión |
|---|---|
| D16-1 | El histórico vive **solo en el móvil** (Dexie): sin tabla ni Edge Function nuevas, sin gastar cuota. Se pierde al reinstalar o cambiar de móvil (basta volver a escanear). |
| D16-2 | Además de lo imprescindible se muestran **Nutri-Score, NOVA, alérgenos, trazas, ingredientes, aditivos y foto**. |
| D16-3 | `gessalud_foods` gana la columna **`barcode`**: escanear un producto que ya está en «Mis alimentos» abre ese alimento (con tus correcciones), también en otro móvil. |
| D16-4 | «Pasar a Mis alimentos» **no borra** el producto del histórico: queda marcado «En Mis alimentos», porque Nutri-Score, NOVA, alérgenos, etc. solo se guardan en el histórico. |
| D16-5 | La consulta a Open Food Facts se hace **directa desde el móvil** (no por Edge Function, ADR-009): solo se envía el código de barras. |

## 3. Historias de usuario

- **HU-091**: Como usuario, quiero escanear el código de barras de un producto y ver sus kcal, macros, Nutri-Score, NOVA, alérgenos, ingredientes y aditivos.
- **HU-092**: Como usuario, quiero un histórico de lo que he escaneado para volver a consultarlo sin escanear (también sin conexión).
- **HU-093**: Como usuario, quiero añadir al diario un producto escaneado eligiendo la ración, sin guardarlo como alimento.
- **HU-094**: Como usuario, quiero pasar un producto escaneado a «Mis alimentos» con un toque, y que al volver a escanearlo se abra mi alimento.
- **HU-095**: Como usuario, si el producto no está en Open Food Facts, quiero crear el alimento a mano con el código ya puesto.

## 4. Puntos de entrada

1. **Más → «Escáner»** (`/scanner`): botón «Escanear código», campo para escribir el código a mano y el histórico.
2. **Barra inferior «+» → «Escanear»**: lleva a `/scanner` y abre el escáner directamente.
3. **Diario → «Registrar» → «Escanear»** (hoja «Añadir»): tras escanear se abre directamente la elección de ración para esa comida y fecha.

## 5. Flujo de un escaneo

```txt
código (cámara o a mano)
  └─ ¿hay un alimento vivo en «Mis alimentos» con ese barcode? ── sí → abre ese alimento
        │ no
        ├─ ¿está en el histórico? ── sí → se usa la copia guardada (sin red también) y sube arriba
        │ no
        └─ Open Food Facts ─┬─ encontrado → se guarda en el histórico → ficha del producto
                             ├─ no encontrado → «No está en Open Food Facts» + «Crear alimento con este código»
                             └─ sin conexión / error → mensaje y reintentar (nada se guarda)
```

- En la ficha, **«Actualizar datos»** vuelve a consultar Open Food Facts (por si el producto se ha corregido).
- Códigos válidos: solo dígitos, 8 a 14 (EAN-8, UPC-A, EAN-13, GTIN-14). Al escribir a mano se quitan espacios.
- Formatos que lee la cámara: EAN-13, EAN-8, UPC-A y UPC-E.

## 6. Datos que se extraen de Open Food Facts

Petición: `GET https://world.openfoodfacts.org/api/v2/product/<código>?lc=es&fields=…` (solo los campos de abajo).

| Dato en la app | Campo de Open Food Facts | Regla |
|---|---|---|
| Nombre | `product_name_es` → `product_name` → `generic_name_es` | Si no hay: «Producto <código>». Máx. 60 caracteres al pasarlo a alimento. |
| Marca | `brands` | Primera marca de la lista. |
| Cantidad del envase | `quantity` | Texto tal cual («400 g»). |
| Unidad (g o ml) | `product_quantity_unit`, `quantity` | `ml`/`cl`/`l` → **ml**; el resto → **g**. |
| kcal por 100 g/ml | `nutriments.energy-kcal_100g` | Si falta: `energy-kj_100g ÷ 4,184`. Si tampoco: sin kcal («pendiente»). |
| Grasa, saturadas, hidratos, azúcar, fibra, proteína | `fat_100g`, `saturated-fat_100g`, `carbohydrates_100g`, `sugars_100g`, `fiber_100g`, `proteins_100g` | Por 100 g/ml; si falta, vacío. |
| Sal | `salt_100g` | Si falta: `sodium_100g × 2,5`. |
| Ración | `serving_quantity` (+ `serving_size` como texto) | Solo si es > 0. |
| Nutri-Score | `nutriscore_grade` | `a`–`e`; otro valor → sin dato. |
| NOVA | `nova_group` | 1–4. |
| Alérgenos / trazas | `allergens_tags`, `traces_tags` | Los 14 alérgenos de la UE se traducen al español; el resto se muestra limpio («en:xyz» → «xyz»). |
| Ingredientes | `ingredients_text_es` → `ingredients_text` | Texto tal cual. |
| Aditivos | `additives_tags` | «en:e322» → «E322». |
| Foto | `image_front_small_url` | Solo `https`; se ve con conexión. |

Los valores por 100 g/ml son la **misma referencia** que usan «Mis alimentos» (`calories_reference` y macros), así que el producto se comporta como un alimento al elegir ración.

## 7. Histórico (solo en el móvil)

- Tabla local `scannedProducts` (Dexie, versión 5), clave = código. **No se sincroniza** ni entra en la cola.
- Guarda el producto completo de la sección 6, `firstScannedAt`, `lastScannedAt`, `scanCount`, `fetchedAt` y `foodId` (alimento al que se pasó, si existe).
- Orden: el último escaneado arriba. Buscador por nombre o marca. Máximo **200 productos**: al superarlo se quitan los más antiguos.
- Cada fila: foto, nombre, marca, Nutri-Score, kcal/100 g y «En Mis alimentos» si aplica. Se puede quitar un producto o vaciar el histórico (con confirmación).

## 8. Ficha del producto

- Cabecera: foto, nombre, marca, cantidad y código.
- Chips de **Nutri-Score** (A verde … E rojo) y **NOVA** (1 «sin procesar» … 4 «ultraprocesado»).
- Tabla nutricional **por 100 g/ml** y **por ración** (si la hay): kcal, grasa, saturadas, hidratos, azúcar, fibra, proteína y sal.
- Alérgenos y trazas; ingredientes; aditivos.
- Acciones: **«Añadir al diario»** (elección de ración, comida y hora; fecha de hoy), **«Pasar a Mis alimentos»** o **«Ver en Mis alimentos»** si ya está, **«Actualizar datos»** y **«Quitar del histórico»**.
- Aviso: «Datos de Open Food Facts, una base abierta que puede contener errores. Revisa la etiqueta si algo no cuadra.»

## 9. Pasar a «Mis alimentos» (un toque)

- Crea un alimento con nombre, marca, unidad, ración, kcal y los siete nutrientes (por 100 g/ml) y el **código**. Sin kcal → se marca «pendiente».
- Si el nombre ya existe en tus alimentos se usa «Nombre (Marca)» y, si también, «Nombre (2)», «(3)»…
- El producto del histórico queda enlazado (`foodId`). Si ese alimento se borra, el enlace se ignora.
- Al escanear un código que ya está en un alimento vivo se abre el alimento, no Open Food Facts.

## 10. Añadir al diario sin guardarlo como alimento

- Misma elección de ración que un alimento (1 g/ml, 100 g/ml y la ración si la hay), con los valores recalculados en vivo.
- La entrada guarda una **copia** de los valores (como todo el diario) con `foodId = null`, nombre «Nombre (Marca)» y origen `manual`.

## 11. «Mis alimentos» con código

- El formulario de alimento tiene un campo opcional **«Código de barras»** (8–14 dígitos).
- Dos alimentos vivos no pueden compartir código (se avisa al guardar).

## 12. Fuera de alcance

- Enviar datos o fotos a Open Food Facts (contribuir).
- Una valoración propia tipo Yuka (su puntuación es privada): se muestran Nutri-Score y NOVA, que son públicos.
- Sincronizar el histórico entre móviles (D16-1).
- Escanear en el navegador de escritorio: allí solo se puede escribir el código.

## 13. Criterios de aceptación

- [ ] Escaneo un producto con conexión y veo su ficha completa; aparece arriba del histórico.
- [ ] En modo avión, un producto ya escaneado se abre desde el histórico (o escaneándolo de nuevo) con todos sus datos (sin foto).
- [ ] Un código que no existe muestra «No está en Open Food Facts» y permite crear el alimento con el código puesto.
- [ ] «Añadir al diario» registra la ración elegida con sus kcal y macros, sin crear alimento.
- [ ] «Pasar a Mis alimentos» crea el alimento en un toque; el producto sigue en el histórico con «En Mis alimentos».
- [ ] Volver a escanear ese producto abre mi alimento; tras reinstalar la app (o en otro móvil) también.
- [ ] Desde «Registrar» en una comida del diario, escanear abre la elección de ración en esa comida.

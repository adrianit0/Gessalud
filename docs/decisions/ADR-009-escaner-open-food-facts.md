# ADR-009 — Escáner de código de barras con Open Food Facts consultado desde el móvil

- **Estado**: Aceptado (2026-12-17)
- **Decisor**: propietario
- **Contexto previo**: constitución §3.5 (no se comparte información con terceros), ADR-006 (datos por Edge Functions), ADR-007 (offline-first de nutrición), cuota de 500.000 invocaciones/mes compartida.

## Contexto

El propietario quiere escanear productos envasados y obtener kcal, macros, Nutri-Score, NOVA, alérgenos, ingredientes y aditivos sin salir de la app. Hace falta (1) leer el código con la cámara y (2) una base de datos de productos.

## Decisión

1. **Lector**: plugin `@capacitor-mlkit/barcode-scanning` (8.x, compatible con Capacitor 8) usando **`scan()`**, que abre el **escáner de Google Play services**. No necesita permiso de cámara ni pantalla propia. Si el módulo de Google no está instalado, se pide su instalación (`installGoogleBarcodeScannerModule`) y se avisa. En el navegador (desarrollo) el código se escribe a mano.
2. **Base de datos**: **Open Food Facts** (`world.openfoodfacts.org/api/v2/product/<código>`), abierta y gratuita, con CORS abierto.
3. **Consulta directa desde el móvil**, no por Edge Function: no gasta cuota y no añade servidor. Es una **excepción a ADR-006**, que trata de *nuestros* datos; aquí se lee un dato público ajeno.
4. **Excepción acotada a la constitución §3.5**: lo único que sale del móvil es **el código de barras** (petición `GET` sin cookies, sin identificador de usuario, sin datos de salud). No se envía nada más ni se contribuye a Open Food Facts. La foto del producto se carga desde `images.openfoodfacts.org`.
5. **Histórico solo local** (tabla Dexie `scannedProducts`): hace de caché para consultar sin red y no se sincroniza.
6. **`gessalud_foods.barcode`** (`script-016.sql`): el código viaja con el alimento en la sincronización normal, de modo que el enlace producto → alimento sobrevive a reinstalar.

## Consecuencias

- Open Food Facts ve qué códigos se consultan desde la IP del móvil. Aceptado por el propietario; se dice en la ficha que los datos vienen de ahí.
- Los datos pueden tener errores (base colaborativa): la ficha lo advierte y, al pasar el producto a «Mis alimentos», el usuario puede corregirlos.
- **Orden de despliegue**: aplicar `script-016.sql` **antes** de desplegar `gessalud-foods` (la función pide la columna `barcode`). Una APK anterior a It-16 que edite un alimento le borrará el código (sube el registro sin `barcode`); basta con instalar la APK nueva.
- Hace falta `npx cap sync android` y una APK nueva (plugin nativo y `meta-data` `barcode_ui` en el `AndroidManifest.xml`).

## Alternativas consideradas

- **Edge Function intermedia**: escondería la IP del móvil, pero gasta cuota en cada escaneo y no funciona sin red de todos modos.
- **`startScan()` con vista propia de cámara**: más control visual, pero exige permiso de cámara y una pantalla transparente sobre el WebView; el escáner de Google es más simple y fiable.
- **Yuka u otras APIs comerciales**: sin API pública o de pago; su puntuación es propietaria.
- **Histórico sincronizado**: descartado por el propietario (D16-1) para no añadir tabla, función ni descargas.

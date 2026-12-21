# Tareas — Iteración 20: Lista de la compra mejorada

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-12-21).
> Objetivo: añadir productos a la lista de la compra sin pasar por una receta, con un popup como el de registrar comida, y avisar en Resumen de lo que falta por comprar (HU-110).
>
> **Estados posibles**: `Pending` · `Done`. Backend: `script-018.sql` y la nueva versión de `gessalud-shopping`, que **aplica y despliega el propietario**.

## Encargo del propietario (2026-12-21)

- Popup como el de registrar comida con **Recientes, Favoritos y Alimentos**, el **buscador con escáner** y los botones **Registro rápido** y **Nuevo alimento**.
- «Nuevo alimento» es el mismo formulario que al registrar comida.
- «Registro rápido» guarda **solo el nombre** del producto (sin comida, kcal, macros ni hora).
- Revisión 2026-12-21: **al añadir un producto se puede elegir la cantidad**; en la lista se mantiene el **lápiz** para editarla.
- **«Compra»** en el botón «+» (Registro rápido) de la barra inferior.
- Si hay productos en la lista, **Resumen** lo muestra arriba del todo, justo debajo de la racha.

## Decisiones de la sesión (2026-12-21)

- **D20-1**: `quantity` y `unit` pasan a ser **opcionales y van juntas** (`script-018.sql`). Una línea sin cantidad muestra solo el nombre.
- **D20-2**: **Recientes** son las últimas líneas de la compra (archivadas incluidas), una por producto (por alimento o, si no tiene, por nombre), las 30 más recientes. Salen de `GET ?recent=1` (máximo 150 filas) y solo se piden **la primera vez que se abre el popup** en la sesión; lo añadido se pone arriba sin volver a pedirlas (cuota de Edge Functions).
- **D20-3**: **Favoritos** son los alimentos con estrella; **Alimentos**, todos los de «Mis alimentos» por orden alfabético (de la base local, sin red). El buscador busca en mis alimentos y en lo apuntado a mano en Recientes; sin resultados ofrece «Añadir «…» a la compra».
- **D20-4**: **todas las formas de añadir piden la cantidad** (revisión del propietario): tocar un producto o su «+», el escáner, «Nuevo alimento», «Registro rápido» (nombre + cantidad) y «Añadir «…» a la compra» del buscador. La cantidad viene en **1 ud** (en Recientes, la de la última vez), con − / + (de 1 en 1 en ud, de 100 en 100 en gr/ml) y selector ud / ml / gr; vaciarla añade el producto sin cantidad.
- **D20-5**: **sin duplicados** en lo pendiente: el mismo producto con la misma unidad suma la cantidad; una línea sin cantidad toma la nueva; añadir sin cantidad algo que ya está pendiente no cambia nada («ya estaba en la lista»). Se marca «En la lista» en el popup. Lo ya comprado no cuenta.
- **D20-6**: el popup **queda abierto** tras añadir (confirmación «añadido a la lista») para apuntar varios productos seguidos.
- **D20-7**: el escáner reutiliza el flujo del diario: alimento propio con ese código → cantidad; producto de Open Food Facts → se añade por su nombre (y marca), sin crear alimento; no encontrado → «Crear alimento con este código» o «Apuntar solo el nombre».
- **D20-8**: «Compra» del «+» abre la lista de la compra con el popup abierto (como Sueño). La fila secundaria del menú pasa a 5 opciones.
- **D20-9**: Resumen pide la lista (1 invocación por sesión, caché ADR-005) pero **no espera** por ella ni falla si no carga; la tarjeta solo aparece con productos sin marcar como comprados.
- **D20-10**: en la lista, cada línea muestra su cantidad y unidad («2 ud», «500 gr») y el **lápiz** abre la edición de cantidad **y** unidad; vaciar la cantidad deja la línea sin cantidad. «Compra completa» pasa a botón secundario para no competir con «Añadir productos».

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| T20-01 | `script-018.sql`: `quantity`/`unit` opcionales y juntas; índice de Recientes | Backend (SQL) | Done (código) · aplicar: propietario |
| T20-02 | `gessalud-shopping`: `GET ?recent=1`; `POST` con fusión sin duplicados (alimento o nombre, cantidad opcional); `PUT` con unidad y cantidad nula | Backend (función) | Done (código) · desplegar: propietario |
| T20-03 | `api.ts` y `schemas.ts`: tipos opcionales, `listRecentShoppingItems`, cantidad opcional, nombre, Recientes y claves de producto | Frontend | Done |
| T20-04 | Popup `AddShoppingSheet` (Recientes / Favoritos / Alimentos, buscador, escáner, Registro rápido, Nuevo alimento) con paso de cantidad (− / +, unidad) en todas las altas, y `CatalogRow` compartido con el diario | Frontend | Done |
| T20-05 | Página de la compra: «Añadir productos», estado vacío nuevo, líneas con cantidad y unidad y lápiz de edición (`ShoppingRow`), apertura desde el «+» | Frontend | Done |
| T20-06 | «Compra» en el menú del «+» (`quick-add`) | Frontend | Done |
| T20-07 | Tarjeta «Lista de la compra» en Resumen bajo la racha | Frontend | Done |
| T20-08 | Tests: schemas (cantidad opcional, nombre, Recientes, pendientes), componente del popup y fila de la lista; 433 en total | Calidad | Done |
| T20-09 | Aplicar `script-018.sql`, desplegar `gessalud-shopping`, generar la APK y verificar en el móvil | Verificación | Pending (propietario) |

## Orden de despliegue

1. Aplicar `supabase/sql/script-018.sql`.
2. Desplegar `gessalud-shopping`.
3. Instalar la APK nueva. (La APK anterior sigue funcionando con la función nueva, aunque muestra mal las líneas sin cantidad; la APK nueva con la función anterior no podría guardar líneas sin cantidad.)

## Verificación (T20-09)

- Desde «Más» → Lista de la compra → «Añadir productos»: Recientes, Favoritos y Alimentos; añadir con «+» y con cantidad; buscar; escanear un producto.
- Al añadir (alimento, Reciente, escáner, «Registro rápido», «Nuevo alimento») se elige la cantidad: 1 ud por defecto, − / + y ud / ml / gr; vaciarla añade sin cantidad.
- El lápiz de una línea edita cantidad y unidad; vaciarla la quita.
- «Nuevo alimento»: tras crearlo pide la cantidad y queda también en «Mis alimentos».
- Añadir dos veces lo mismo no duplica la línea; con la misma unidad suma.
- «+» de la barra → «Compra» abre el popup en la lista.
- Resumen muestra «Tienes N productos por comprar» bajo la racha; desaparece al marcarlo todo comprado y completar la compra.
- «Enviar a comprar» desde una receta sigue sumando cantidades como antes.

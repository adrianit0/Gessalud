# ADR-005 — Caché de datos en cliente y refresco por página

- **Fecha**: 2026-06-13
- **Estado**: Aceptada
- **Decisión del propietario del producto** · Corrige el exceso de llamadas al backend al navegar y fija la convención para los módulos actuales y futuros (It-5+).

## Contexto

Cada página de datos cargaba sus datos en un `useEffect` al montarse. Como cada ruta es un componente cliente que se vuelve a montar al navegar (export estático + Capacitor), moverse entre secciones disparaba entre 3 y 6 lecturas a Supabase cada vez, aunque los datos no hubieran cambiado. El propietario quiere reducirlo: que navegar no recargue y que el usuario controle cuándo refrescar.

Comportamiento deseado: una página solo pide datos **(1)** la primera vez que se entra, **(2)** al pulsar un botón de actualizar (arriba a la derecha, a la izquierda del icono de perfil) que refresca **solo esa página**, o **(3)** tras una modificación (POST/PUT/DELETE), que actualiza los datos en memoria.

## Decisión

**Caché de datos en cliente, compartida por recurso, en el layout autenticado.**

- `src/features/shared/data-cache.tsx`: `AppDataProvider` (montado en `app/src/app/(app)/layout.tsx`, por lo que sobrevive a la navegación entre rutas de la app) mantiene un mapa `clave → { data, loaded }`. Expone:
  - `useResource(resource)` — lee el recurso de la caché y lo **pide solo la primera vez** (si no está cacheado). Devuelve `{ data, loaded, isLoading, error, refresh, setData }`.
  - `useRegisterPageRefresh(...refreshers)` — la página registra las funciones `refresh` de los recursos que usa; el botón de la cabecera las ejecuta (y solo esas).
  - `usePageRefresh()` — la cabecera obtiene el `refresh` de la página actual y si hay alguno registrado.
- `src/features/shared/resources.ts`: descriptores `{ key, fetch }` por recurso. Toda página que lee el mismo dato usa el **mismo descriptor**, de modo que comparten la entrada de caché.
- **Mutaciones**: tras un POST/PUT/DELETE, la página actualiza la caché en memoria con `setData` (construyendo la entidad a partir de la respuesta del API). Como la caché se comparte por recurso, el cambio se refleja en las demás páginas (p. ej., un peso añadido en `/health` aparece en el dashboard) **sin nuevas llamadas**.
- **Cabecera** (`app-header.tsx`): botón "Actualizar esta página" a la izquierda del icono de perfil; visible solo cuando la página ha registrado un refresco; muestra giro mientras refresca.

## Reglas de uso (convención para It-5+)

1. Una página de datos **no** hace `fetch` en `useEffect` propio: usa `useResource(<descriptor>)` por cada recurso y `useRegisterPageRefresh(...refresh)`.
2. Los descriptores de recurso viven en `resources.ts` con una clave estable y única; no se duplican claves.
3. Las mutaciones actualizan la caché con `setData` en lugar de recargar; no se vuelve a pedir tras escribir.
4. Estados de carga/error derivados de los recursos (`loaded`/`isLoading`/`error`); el botón "Reintentar" llama a `refresh`.
5. Los mensajes de error de carga usan `toLoadErrorMessage` (distingue fallo de red).

## Consecuencias

- Navegar entre páginas ya no refetchea; el coste pasa de 3–6 llamadas por navegación a 0 salvo primera vez / botón / mutación.
- Los datos pueden quedar “antiguos” respecto al servidor si cambian desde fuera; el botón de actualizar es el remedio explícito (CU/RC alineados con el modelo del propietario).
- La caché es en memoria (no persiste entre reinicios de la app); al reiniciar, la primera entrada a cada página vuelve a cargar.
- Tests: `data-cache.test.tsx` cubre carga única, no-refetch al re-montar un consumidor, `refresh` y `setData`.
- Todas las páginas de It-2..It-4 (peso/salud, hábitos, hitos, sueño, deporte, dashboard, perfil) migradas a este patrón.

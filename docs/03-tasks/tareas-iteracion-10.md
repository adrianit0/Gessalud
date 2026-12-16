# Tareas — Iteración 10: Diario nutricional (fase 3 de 5) — modo sin conexión

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-12-16).
> Objetivo: que **todo el dominio de nutrición** (diario, alimentos, comidas guardadas, recetas y su valoración) y el **deporte** (que ya suma kcal al diario) funcionen **sin internet**, y que al volver la conexión todo se suba y se descargue solo. El servidor sigue siendo la copia principal (ADR-007).
>
> **Estados posibles**: `Pending` · `Done`. Recordatorio §8.7: el propietario aplica SQL, despliega funciones y verifica.

## Decisiones (2026-12-16)

- **D10-1 · Alcance**: pasan a la base local (Dexie) y a la sincronización **alimentos**, **recetas** (con ingredientes y pasos), **valoraciones de recetas**, **tipos de deporte** y **registros de deporte**, además de lo que ya estaba (diario, notas, comidas guardadas). El resto de módulos (peso, sueño, hábitos, hitos, perfil, hidratación, lista de la compra) sigue online (ADR-005).
- **D10-2 · Protocolo**: igual que el diario: `GET ?since=&limit=` + `PUT { items }` con función SQL `gessalud_upsert_<recurso>` y **gana el `updated_at` más reciente**. IDs generados en el dispositivo. Borrado **lógico** también para recetas, tipos y registros de deporte (antes físico).
- **D10-3 · Orden de subida**: alimentos → fotos pendientes → recetas → valoraciones → tipos de deporte → deporte → comidas guardadas → diario → notas (cada uno depende de los anteriores por sus FK).
- **D10-4 · Nombres repetidos**: si al subir un alimento o un deporte propio choca con otro del mismo nombre (creado en otro dispositivo), el servidor le añade un sufijo `(2)`, `(3)`… en vez de rechazarlo; el cambio vuelve al dispositivo en la siguiente descarga.
- **D10-5 · Registros que el servidor rechaza**: si un lote falla por un motivo que no es la red, se reintenta registro a registro; los que siguen fallando salen de la cola y se guardan como **"no subidos"** (con su motivo) para no bloquear el resto. El indicador los cuenta.
- **D10-6 · Fotos de recetas**: sin conexión se guardan en el dispositivo (Dexie) con su ruta definitiva y se suben antes que la receta; mientras tanto se ven desde la copia local. Ver fotos ya subidas requiere conexión (URL firmada).
- **D10-7 · Conexión**: `@capacitor/network` (con los eventos `online`/`offline` del navegador como respaldo). Al volver la red, al volver a la app y cada 60 s mientras haya cambios pendientes se sincroniza solo.
- **D10-8 · Indicador**: barra fina bajo la cabecera: **"Sin conexión · N cambios pendientes"**, "Sincronizando…", **"Sincronizado"** o "N cambios no se pudieron subir".
- **D10-9 · Abrir sin red**: la interfaz va dentro de la APK. Si el token ha caducado y no hay red, la app entra con el **último usuario conocido** (guardado en el dispositivo) y renueva la sesión al volver la conexión. Cerrar sesión lo borra.

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| T10-01 | `script-012.sql`: columnas de sincronización y funciones `gessalud_upsert_*` para alimentos, recetas, valoraciones, tipos y registros de deporte | Backend (SQL) | Código listo; **aplicación del propietario** |
| T10-02 | Funciones `gessalud-foods`, `gessalud-recipes`, `gessalud-recipe-ratings`, `gessalud-activity-types`, `gessalud-activity-logs` con `GET ?since` + `PUT { items }` | Backend (functions) | Código listo; **despliegue del propietario** |
| T10-03 | Motor de sincronización: tablas locales nuevas, orden, aislamiento de rechazos, fotos pendientes | Frontend (datos) | Done (tests) |
| T10-04 | Pantallas a la base local: Mis alimentos, Recetas, Diario, Deporte, Mis deportes, Resumen | Frontend | Impl. completa; verificación del propietario |
| T10-05 | Conexión, sincronización automática, indicador y entrada sin red | Frontend | Impl. completa; verificación del propietario |
| T10-06 | Tests | Testing | Done |
| T10-07 | Verificación del propietario (prueba de modo avión) | Verificación | Pending |

## Verificación (propietario) — T10-07

1. Aplicar `script-012.sql`; desplegar las cinco funciones; `npx cap sync android` (plugin `@capacitor/network`) y generar la APK.
2. Abrir la app con conexión (descarga inicial) → indicador "Sincronizado".
3. **Modo avión**: registrar 3 comidas, crear un alimento, una receta con foto y una actividad; el indicador muestra "Sin conexión · N cambios pendientes".
4. Cerrar la app del todo y volver a abrirla **sin red**: entra y muestra todo.
5. Quitar el modo avión: el indicador pasa a "Sincronizando…" y luego "Sincronizado" sin tocar nada.
6. En Supabase: cada registro aparece **una sola vez** (sin duplicados) y la foto está en Storage.
7. RLS con dos cuentas sobre las tablas tocadas.
- **Hecho cuando**:
  - [ ] Verificado por el propietario; resultado anotado aquí.

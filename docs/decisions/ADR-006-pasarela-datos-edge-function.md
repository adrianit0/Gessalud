# ADR-006 — Acceso a datos por Edge Functions (una por recurso, REST)

- **Estado**: Aceptado (2026-06-14)
- **Decisor**: propietario
- **Contexto previo**: ADR-001 (estructura Supabase), arquitectura §3 (acceso a datos directo vía `supabase-js`).

## Contexto

Hasta It-5, todos los módulos (peso, sueño, deporte, hábitos, hitos, perfil, alimentos, recetas) accedían a la base de datos **directamente desde el cliente** con `supabase-js` contra PostgREST, protegidos por RLS (`auth.uid() = user_id`). Es el patrón recomendado por Supabase y es seguro: la anon key es pública por diseño y la RLS es quien aísla los datos por usuario.

El propietario pidió **añadir una capa más de seguridad** haciendo que **todas** las llamadas al backend pasen por Edge Functions, en lugar de exponer PostgREST directamente al cliente.

## Decisión

Todas las operaciones de datos pasan por Edge Functions, con **una función por recurso** (un recurso = un URI). La **misma función solo se reutiliza para distintos métodos HTTP** sobre ese mismo URI; recursos distintos van en funciones distintas. Es un diseño REST:

- `GET` = listar/leer · `POST` = crear · `PUT` = actualizar (completo) · `PATCH` = actualización parcial (p. ej. destacar hito, archivar hábito, fijar foto de receta) · `DELETE` = borrar.
- Respuesta: `{ data }` (o `{ error }` con el status adecuado).

**Funciones** (`supabase/functions/`): `gessalud-weight`, `gessalud-sleep-logs`, `gessalud-sleep-tags`, `gessalud-activity-logs`, `gessalud-activity-types`, `gessalud-habits`, `gessalud-habit-events`, `gessalud-milestones`, `gessalud-profile`, `gessalud-foods`, `gessalud-recipes`. Las entidades relacionadas se separan (sueño: registros vs etiquetas; deporte: registros vs tipos; hábitos: hábitos vs eventos).

Modelo de seguridad elegido: **proxy con token del usuario + RLS** (no service role). El plumbing común vive en `_shared/rest.ts` (`serveResource`):

1. `supabase.functions.invoke(fn, { method, body })` adjunta automáticamente el **JWT del usuario** en `Authorization`.
2. La función crea un cliente Supabase **scopeado a ese token** (`getUserClient`), de modo que la RLS sigue aplicando exactamente igual que con acceso directo.
3. La función **verifica** el token (`auth.getUser(token)` → 401 si no hay usuario) y despacha por **método HTTP** a la operación correspondiente (405 si el método no está soportado).
4. El `user_id` de las inserciones se toma del **token verificado**, nunca del payload (el cliente no puede suplantarlo).

En el cliente, `src/lib/data-gateway.ts` expone `invokeRest(functionName, method, body)`; cada `features/*/api.ts` conserva sus tipos de fila y mapeadores `toXxx(row)` y solo cambia la llamada (de `supabase.from(...)` a `invokeRest(...)` con el método adecuado).

### Alcance
Migrados **todos** los módulos a la vez (decisión del propietario): weight, sleep, activity, habits, milestones, profile, foods, recipes.

### Excepciones
- **Auth** sigue en sus funciones propias (`auth-login`, `auth-register`), que usan service role para perfil/rol.
- **Storage** (fotos de receta, bucket privado `gessalud`): subida y URLs firmadas siguen siendo llamadas directas con el token del usuario. Las políticas por usuario del bucket son el mismo modelo de seguridad y proxyar binario por la función solo añadiría latencia.

## Alternativas consideradas

- **Mantener acceso directo + RLS** (statu quo): seguro y simple, pero no cumple el requisito del propietario de no exponer PostgREST.
- **Service role + autorización manual en la función**: daría "más control" pero **reimplementa la RLS en TypeScript** (comprobar `user_id` a mano en cada operación) → mayor superficie de bug/seguridad. Descartada.
- **Una pasarela única `{ resource, action }`**: un solo despliegue, pero mezcla todos los recursos en una función con un router por `action`. Descartada por el propietario: cada recurso debe ser su propia función (su propio URI); la reutilización solo se permite entre métodos HTTP del mismo URI. El diseño REST por recurso es el adoptado.

## Consecuencias

- **+** PostgREST deja de exponerse al cliente; cada recurso es una frontera REST clara; validación en servidor centralizable en `_shared/rest.ts`; sin reimplementar autorización (RLS intacta).
- **−** Un salto de red extra por operación (latencia, cold start); **11 funciones** que desplegar y mantener (al añadir un recurso nuevo se crea su función; al añadir una operación a un recurso, su método HTTP).
- La RLS **se mantiene** como defensa en profundidad (no se relaja ninguna política).
- Despliegue: lo aplica el propietario, una por una (`supabase functions deploy gessalud-weight`, …, `gessalud-recipes`), junto con el SQL de cada iteración (§8.7).
- Supera el "patrón por defecto" de arquitectura §3 (actualizado) y la regla de datos del skill `modern-front`.
- **Convención**: nuevos módulos crean su(s) función(es) `gessalud-<recurso>` con `serveResource({...})` y se consumen con `invokeRest`.

# Constitución del proyecto Gessalud

> Documento de Fase 1 — Marco legal / Constitución.
> Estas reglas son permanentes. Cualquier excepción debe documentarse como ADR en `docs/decisions/`.

## 1. Visión del producto

Gessalud es una aplicación **privada y personal** de gestión de salud y hábitos. Permite a una persona centralizar el registro de peso, alimentación, sueño, actividad física, síntomas, hábitos e hitos, y visualizar su evolución a lo largo del tiempo.

Casos de uso principales: pérdida o control de peso, eliminación de bebidas energéticas o azucaradas, mejora del sueño, reducción del sedentarismo, seguimiento deportivo, control de señales metabólicas, registro de síntomas, prevención de recaídas conductuales y visualización de progreso.

## 2. Principios de diseño

1. **Mobile first para Android**: cada pantalla se diseña primero para móvil; el escritorio es secundario.
2. **Registro rápido**: introducir un dato diario debe costar menos de 30 segundos.
3. **Minimalismo**: tarjetas de resumen, formularios simples, gráficas sencillas, sin sobrecarga visual.
4. **Estados vacíos cuidados**: la app debe ser útil y comprensible desde el primer día sin datos.
5. **Navegación inferior** en móvil; **tema oscuro permanente** (modo nocturno) con azul como color predominante, fondo degradado azul marino y estética de app de salud (paleta en ADR-002).
6. **Crecimiento por módulos**: cada sección (alimentación, sueño, etc.) es un módulo independiente en `features/`.

## 3. Principios de privacidad y reglas sobre datos personales

1. **Prohibido** incluir datos personales reales en código, base de datos, fixtures, seeds, tests o documentación pública. Los ejemplos usan siempre datos ficticios y genéricos.
2. Todos los datos de salud pertenecen al usuario que los crea (`user_id`) y están protegidos con **Row Level Security** en Supabase.
3. El usuario debe poder **exportar** y **eliminar** todos sus datos desde la pantalla de Perfil.
4. Los antecedentes familiares y condiciones médicas son siempre **opcionales**.
5. No se comparte información con terceros; no hay analítica de comportamiento sobre datos de salud.
6. Las claves y secretos (service role key, etc.) nunca se commitean; viven en variables de entorno.

## 4. Límites médicos y legales

1. La app **no diagnostica** enfermedades ni genera diagnósticos automáticos.
2. La app **no sustituye** el consejo médico profesional.
3. Toda pantalla de síntomas o salud incluye un aviso visible del tipo: *"Esta información es orientativa. Consulta con un profesional sanitario si un síntoma persiste o empeora."*
4. Se permiten mensajes preventivos genéricos; se prohíben afirmaciones del tipo "tienes X enfermedad" o "tu riesgo de X es del N%".
5. El cálculo de IMC se presenta como dato informativo con sus rangos estándar de la OMS, sin interpretación clínica personalizada.

## 5. Arquitectura general y stack

- **Frontend**: React + Next.js + TypeScript, empaquetado para Android con Capacitor.
- **Backend**: Supabase — Auth, Postgres con RLS, Edge Functions (TypeScript + Deno).
- **Base de datos**: cambios siempre mediante scripts SQL incrementales versionados.
- Detalle completo en `docs/00-constitution/arquitectura.md`.

## 6. Convenciones de carpetas

```txt
app/                          # Aplicación Next.js + Capacitor
  src/
    app/                      # Rutas (App Router de Next.js)
    components/               # Componentes UI reutilizables
    features/<modulo>/        # Un módulo por dominio (food, sleep, activity...)
    lib/                      # Clientes (supabase), utilidades, tipos compartidos
    hooks/                    # Hooks reutilizables
    styles/                   # Estilos globales
  public/
  android/                    # Proyecto Android generado por Capacitor

docs/                         # Documentación SDD (00-constitution ... changelog)

supabase/
  functions/                  # Edge Functions (convención del CLI de Supabase)
    _shared/                  # Código compartido entre funciones
  sql/                        # script-001.sql, script-002.sql, ...
```

## 7. Convenciones de nombres

| Elemento | Convención | Ejemplo |
|---|---|---|
| Carpetas y archivos TS | `kebab-case` | `weight-form.tsx` |
| Componentes React | `PascalCase` | `WeightForm` |
| Hooks | `useCamelCase` | `useWeightLogs` |
| Tablas SQL nuevas | prefijo `gessalud_` + `snake_case` plural | `gessalud_weight_logs` |
| Tablas preexistentes | conservan su nombre, no se modifican | `profiles`, `rol`, `profile_rol` |
| Columnas SQL | `snake_case` | `recorded_at` |
| Edge Functions nuevas | prefijo `gessalud-` + `kebab-case` | `gessalud-export-data` |
| Edge Functions preexistentes | conservan su nombre | `auth-login`, `auth-register` |
| Scripts SQL | `script-NNN.sql` incremental | `script-003.sql` |
| Ramas git | `feature/`, `fix/`, `docs/` + descripción | `feature/sleep-log` |

## 8. Reglas para Supabase

1. Toda tabla **nueva** lleva el prefijo `gessalud_`. Las tablas preexistentes (`profiles`, `rol`, `profile_rol`) no se renombran ni se modifican; cualquier cambio sobre ellas requiere un script nuevo y un ADR previo.
2. Toda tabla de datos de usuario incluye `user_id uuid not null references auth.users(id)`.
3. Toda tabla tiene **RLS habilitado** con políticas que limitan select/insert/update/delete al propietario (`auth.uid() = user_id`).
4. Las tablas incluyen `id uuid primary key default gen_random_uuid()`, `created_at` y, si aplica, `updated_at`.
5. El cliente de la app usa solo la **anon key**; la **service role key** solo se usa dentro de Edge Functions y nunca llega al cliente.
6. No se accede a tablas saltándose RLS salvo en Edge Functions con justificación documentada.
7. **Prohibición de conexión durante el desarrollo**: las herramientas de desarrollo y asistentes de IA (Claude, Codex u otros) **no pueden conectarse a Supabase de ninguna manera**: ni desplegar Edge Functions, ni leer o escribir en la base de datos, ni ejecutar SQL contra el proyecto. Todo se entrega como artefactos en el repositorio (scripts en `supabase/sql/`, código en `supabase/functions/`) y **el propietario del proyecto los aplica y despliega manualmente**. Las pruebas contra el backend real las ejecuta también el propietario.

## 9. Reglas para Edge Functions

1. Viven en `supabase/functions/<nombre>/index.ts`, escritas en TypeScript para Deno.
2. **Toda Edge Function nueva lleva el prefijo `gessalud-`** (p. ej. `gessalud-export-data`), igual que las tablas llevan `gessalud_`. Las preexistentes (`auth-login`, `auth-register`) conservan su nombre: renombrarlas rompería a los clientes ya desplegados.
3. **El despliegue es siempre manual por el propietario** (`supabase functions deploy`); las herramientas de desarrollo y asistentes de IA no despliegan ni invocan el proyecto real (regla §8.7).
4. El código compartido (CORS, respuestas JSON, clientes Supabase, validación) va en `supabase/functions/_shared/`.
5. Cada función: maneja `OPTIONS` (CORS), valida método y body, devuelve JSON con códigos HTTP correctos, y captura errores sin filtrar información sensible.
6. No se duplican funciones existentes; si hay que modificarlas, primero se documenta el motivo (ADR o nota en specs) y se propone el cambio.
7. Variables de entorno obligatorias se validan al inicio con error explícito.

## 10. Reglas para scripts SQL

1. Todo cambio de esquema o de políticas se hace con un script nuevo en `supabase/sql/`, numerado de forma incremental (`script-001.sql`, `script-002.sql`, ...).
2. Los scripts existentes **no se modifican** una vez aplicados; las correcciones van en un script posterior.
3. Cada script empieza con un comentario de cabecera: qué crea o modifica, fecha y dependencias (scripts previos requeridos).
4. Los scripts deben ser idempotentes cuando sea razonable (`create table if not exists`, `drop policy if exists` antes de `create policy`).
5. Sin datos personales reales en seeds; solo catálogos genéricos (p. ej. roles, tipos de actividad).

## 11. Reglas para la documentación Spec Driven Development

1. Ninguna funcionalidad importante se implementa sin su especificación previa en `docs/01-specs/`.
2. Las decisiones técnicas relevantes se registran como ADR en `docs/decisions/` (`ADR-NNN-titulo.md`).
3. Cada iteración deja: código actualizado, documentación actualizada, SQL versionado si hay cambios de BD, notas de cambios en `docs/changelog/` y criterios de aceptación comprobables.
4. Las tareas de cada iteración viven en `docs/03-tasks/` con criterios de finalización explícitos.
5. La documentación se escribe en español; el código (identificadores, mensajes de commit) en inglés.

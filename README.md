# Gessalud

Aplicación privada de gestión personal de salud, hábitos y seguimiento de progreso. Mobile first para Android.

> ⚠️ **Aviso**: Gessalud no diagnostica enfermedades ni sustituye el consejo de un profesional sanitario. La información que muestra es orientativa. Ante cualquier síntoma preocupante, consulta con un médico.

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| Frontend | React + Next.js + TypeScript |
| Empaquetado móvil | Capacitor (Android) |
| Backend | Supabase (Auth, Postgres, RLS) |
| Lógica de servidor | Supabase Edge Functions (TypeScript + Deno) |
| Base de datos | SQL versionado con scripts incrementales |

## Metodología

El proyecto sigue **Spec Driven Development**: ninguna funcionalidad importante se implementa sin documentación previa. El flujo de trabajo es:

1. **Constitución** (`docs/00-constitution/`) — reglas permanentes del proyecto.
2. **Especificación** (`docs/01-specs/`) — requisitos, casos de uso, modelo de datos.
3. **Hoja de ruta** (`docs/02-roadmap/`) — iteraciones, MVP, prioridades.
4. **Tareas** (`docs/03-tasks/`) — tareas técnicas pequeñas y ejecutables.
5. **Implementación** (`docs/04-release/` + código) — entregas incrementales con changelog.

## Estructura del proyecto

```txt
/
├── app/                      # Aplicación Next.js + Capacitor (pendiente de crear)
├── docs/                     # Documentación Spec Driven Development
│   ├── 00-constitution/      # Constitución y arquitectura
│   ├── 01-specs/             # Requisitos, modelo de datos, revisiones
│   ├── 02-roadmap/           # Hoja de ruta e iteraciones
│   ├── 03-tasks/             # Tareas por iteración
│   ├── 04-release/           # Notas de lanzamiento
│   ├── decisions/            # ADRs (decisiones de arquitectura)
│   └── changelog/            # Registro de cambios
├── supabase/
│   ├── functions/            # Edge Functions (ruta estándar del CLI de Supabase)
│   │   ├── auth-login/
│   │   ├── auth-register/
│   │   └── _shared/          # Código compartido (pendiente de crear)
│   └── sql/                  # Scripts SQL incrementales
│       ├── script-001.sql
│       └── script-002.sql
└── README.md
```

> Nota: las Edge Functions viven en `supabase/functions/` (no `supabase/edge-functions/`) porque es la convención que requiere el CLI oficial de Supabase. Ver `docs/decisions/ADR-001-estructura-supabase.md`.

## Módulos de la aplicación

1. **Dashboard / Resumen** — estado general, peso, sueño, actividad, alertas.
2. **Alimentación** — comidas, bebidas, azúcar líquido, patrones.
3. **Deporte y actividad** — tipo, duración, intensidad, fatiga, progreso.
4. **Sueño** — horarios, despertares, calidad, somnolencia.
5. **Salud** — peso, IMC, síntomas, antecedentes opcionales.
6. **Hábitos e hitos** — rachas, recaídas, motivaciones, eventos.
7. **Perfil** — altura, objetivos, unidades, privacidad, exportación y borrado de datos.

## Principios clave

- **Privacidad primero**: datos multiusuario aislados con Row Level Security; sin datos personales reales en código, seeds ni documentación.
- **Sin diagnósticos**: solo registro y visualización; mensajes preventivos que remiten a profesionales sanitarios.
- **Mobile first**: navegación inferior, formularios simples, tarjetas de resumen.
- **SQL versionado**: todo cambio de base de datos pasa por `supabase/sql/script-NNN.sql`.

## Estado actual

- ✅ Edge Functions `auth-login` y `auth-register` creadas.
- ✅ Documentación inicial (constitución, requisitos, roadmap, tareas).
- ✅ Propuesta de modelo de datos y scripts SQL iniciales.
- ⬜ Aplicación Next.js (pendiente — ver `docs/03-tasks/tareas-iteracion-01.md`).

## Primeros pasos (desarrollo)

```bash
# Requisitos: Node 20+, Supabase CLI, Deno (para Edge Functions)

# Scripts SQL: script-001.sql documenta el esquema preexistente (NO ejecutar);
# aplicar script-002.sql en adelante, en orden, contra tu proyecto Supabase.
# Las tablas nuevas llevan el prefijo gessalud_ (p. ej. gessalud_weight_logs).

# Servir Edge Functions en local
supabase functions serve

# La app Next.js se creará en /app según las tareas de la iteración 1
```

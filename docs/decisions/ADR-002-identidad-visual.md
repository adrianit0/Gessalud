# ADR-002 — Identidad visual: tema oscuro permanente con verde oscuro

- **Fecha**: 2026-06-12
- **Estado**: Aceptada
- **Decisión del propietario del producto**

## Contexto

La documentación inicial fijaba "modo claro inicialmente, modo oscuro como evolución futura" (constitución §2, arquitectura §2), pero no existía ninguna paleta concreta. Las pantallas de auth usaban grises neutros provisionales. El propietario del producto ha decidido la identidad visual definitiva.

## Decisión

1. **Tema oscuro permanente (modo nocturno)**. No hay modo claro ni conmutación por `prefers-color-scheme`: la app es siempre oscura. Esto invierte la decisión anterior; el "modo claro opcional" pasa a ser, como mucho, una posibilidad futura no planificada.
2. **Verde oscuro como color predominante**, con estética de aplicación de salud: fondos verde-negro desaturados, primario esmeralda oscuro y acento esmeralda claro para elementos interactivos.
3. La paleta se materializa como **tokens de Tailwind 4** en `app/src/app/globals.css` (`@theme`). Ningún componente usa colores fuera de los tokens.

## Paleta

| Token | Valor | Uso | Contraste (sobre su fondo) |
|---|---|---|---|
| `background` | `#0B1210` | Fondo base de la app | — |
| `surface` | `#121B17` | Tarjetas y superficies | — |
| `surface-raised` | `#18241F` | Superficies elevadas, inputs | — |
| `border` | `#24332C` | Bordes y separadores | — |
| `foreground` | `#E6F0EB` | Texto principal | ≈15:1 sobre background (AA/AAA) |
| `muted` | `#94AAA0` | Texto secundario | ≈7:1 sobre background (AA) |
| `primary` | `#047857` | Botones y acciones principales | blanco sobre primary ≈5:1 (AA) |
| `primary-strong` | `#065F46` | Hover/pressed del primario | — |
| `accent` | `#34D399` | Enlaces, iconos activos, focos | ≈9:1 sobre background (AA) |
| `success` | `#4ADE80` | Estados positivos | AA sobre background |
| `warning` | `#FBBF24` | Avisos | AA sobre background |
| `danger` | `#F87171` | Errores | ≈7:1 sobre background (AA) |
| `kcal` | `#60A5FA` | Barra de calorías del diario (It-8) | ≥ 3:1 sobre background (no texto, WCAG 1.4.11) |
| `carbs` | `#2DD4BF` | Barra de carbohidratos | ≥ 3:1 sobre background |
| `fat` | `#C084FC` | Barra de grasas | ≥ 3:1 sobre background |
| `protein` | `#FB923C` | Barra de proteínas (distinto de `warning`) | ≥ 3:1 sobre background |

> Ampliación 2026-12-16 (It-8, referencia visual del propietario): colores propios para calorías y macros en las barras del diario. El exceso sobre el objetivo se dibuja **rayado** y se acompaña de texto ("de más" / "por encima"), nunca solo con color.

Reglas de uso:
- El color nunca es el único canal de información (RAC-04): estados acompañados de texto o icono.
- `primary` para la acción principal de cada pantalla; `accent` para interactivos secundarios (enlaces, pestaña activa).
- Errores de formulario: texto `danger` sobre `danger/10`.
- `color-scheme: dark` en `<html>` y `theme-color` `#0B1210` para WebView/navegador.

## Consecuencias

- Se actualizan constitución §2, arquitectura §2, roadmap (el "modo oscuro" deja de ser funcionalidad futura) y la skill `modern-front`.
- Las pantallas existentes (login, registro, home, guard) migran de grises provisionales a los tokens.
- El ADR de confirmación de email previsto en T-04 pasa a numerarse **ADR-003**.

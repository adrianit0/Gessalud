# ADR-002 — Identidad visual: tema oscuro permanente con azul y fondo degradado

- **Fecha**: 2026-06-12
- **Estado**: Aceptada (paleta revisada el 2026-12-16: verde → azul)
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
| `background` | `#070D1A` | Fondo base (final del degradado) | — |
| `gradient-top` | `#0B3A8C` | Arriba del degradado de fondo; también `theme-color` y cabecera (70 %) | — |
| `gradient-mid` | `#0A1D45` | Parada intermedia del degradado (30 %) | — |
| `surface` | `#151C2E` | Tarjetas y superficies (gris azulado) | — |
| `surface-raised` | `#1E2740` | Superficies elevadas, inputs | — |
| `border` | `#2A3552` | Bordes y separadores | — |
| `foreground` | `#EEF2FB` | Texto principal | ≈15:1 sobre surface (AA/AAA) |
| `muted` | `#9AA8C4` | Texto secundario | ≈7:1 sobre surface (AA) |
| `primary` | `#2563EB` | Botones y acciones principales | blanco sobre primary ≈5,2:1 (AA) |
| `primary-strong` | `#1D4ED8` | Hover/pressed del primario | — |
| `accent` | `#60A5FA` | Enlaces, iconos activos, focos | ≈6,7:1 sobre surface (AA) |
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
- `color-scheme: dark` en `<html>` y `theme-color` `#0B3A8C` (arriba del degradado) para WebView/navegador.

## Consecuencias

- Se actualizan constitución §2, arquitectura §2, roadmap (el "modo oscuro" deja de ser funcionalidad futura) y la skill `modern-front`.
- Las pantallas existentes (login, registro, home, guard) migran de grises provisionales a los tokens.
- El ADR de confirmación de email previsto en T-04 pasa a numerarse **ADR-003**.

## Revisión 2026-12-16 — de verde a azul

Decisión del propietario con una app de nutrición como referencia visual: el verde dominaba toda la interfaz y faltaba color. Cambios:

- **Azul como color predominante**: primario `#2563EB`, acento `#60A5FA`; superficies gris azulado.
- **Fondo con degradado** vertical `gradient-top` → `gradient-mid` → `background`, pintado en una capa fija (`body::before`, no `background-attachment: fixed`, que va a tirones en el WebView de Android). La cabecera es translúcida (`gradient-top` al 70 % con desenfoque) para fundirse con él.
- **Más color**: los iconos de la página «Más» llevan cada uno un círculo tintado con un token existente (kcal, carbs, fat, protein, success, warning, danger…); el color sigue siendo decorativo, la etiqueta de texto informa.
- `success` sigue siendo verde: es semántico (estado positivo), no de marca.

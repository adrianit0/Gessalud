# ADR-004 — Gráficas con Recharts (DP-04)

- **Fecha**: 2026-06-12
- **Estado**: Aceptada
- **Decisión del propietario del producto** · Cierra la decisión pendiente DP-04 del roadmap y la tarea T2-01.

## Contexto

It-2 introduce la primera gráfica: la evolución de peso (línea, 7/30 días) en `/health` (T2-04). El roadmap prevé gráficas futuras para sueño y actividad. RAC-04 exige que la gráfica nunca sea el único canal: el delta numérico del período acompaña siempre como texto.

Condicionantes del proyecto:

- **Bundle del APK**: la app se empaqueta con Capacitor; cada dependencia se paga en el tamaño del APK y en el arranque del WebView.
- **Export estático**: todo debe renderizar como componente cliente sin SSR.
- **Tema oscuro por tokens (ADR-002)**: ningún componente usa colores fuera de los tokens de Tailwind definidos en `globals.css`.
- **Tests (T2-07)**: Vitest + jsdom.

## Candidatas evaluadas

| Criterio | Recharts | uPlot | SVG propio |
|---|---|---|---|
| Tamaño añadido (min+gzip aprox.) | ~100–130 KB (arrastra módulos de D3) | ~12 KB | 0 KB |
| Render | SVG declarativo | Canvas imperativo | SVG declarativo |
| Integración React 19 | Nativa | Requiere wrapper propio (ciclo de vida manual) | Nativa (es JSX) |
| Theming con tokens CSS | Sí (props de color / variables CSS) | Por opciones JS, no hereda CSS | Total |
| Export estático / WebView | Sí | Sí, con gestión manual de `devicePixelRatio` y resize | Sí |
| Testable en jsdom | Sí (mockeando medidas de `ResponsiveContainer`) | No (canvas no renderiza en jsdom) | Sí |
| Capacidad futura (tooltips, multi-serie, áreas, barras) | Completa de serie | Buena, con trabajo de wrapper | Habría que construirla |
| Esfuerzo de implementación | Bajo | Medio | Medio-bajo por gráfica, crece con cada necesidad |

## Decisión

**Recharts.** El propietario del producto prioriza la velocidad de desarrollo y la capacidad futura sobre el tamaño del bundle: las gráficas de sueño, actividad e informes posteriores se construirán sobre la misma librería sin reabrir la decisión ni mantener código de gráficas propio. Es SVG declarativo (compatible con export estático y WebView sin trabajo extra) y testable en jsdom.

Reglas de uso en el proyecto:

1. **Colores solo por tokens (ADR-002)**: los componentes de Recharts reciben los colores vía las variables CSS del tema (`var(--color-accent)` para la serie, `var(--color-border)` para rejilla/ejes, `var(--color-muted)` para textos). Nada de colores literales.
2. **Importaciones por componente** (`LineChart`, `Line`, `XAxis`…) para que el tree-shaking limite el coste real del bundle a lo usado.
3. **Accesibilidad (RAC-04)**: contenedor con `role="img"` y `aria-label` descriptivo; la información cuantitativa (delta del período, valores) vive siempre como texto fuera de la gráfica.
4. **Envoltorio propio**: las pantallas no usan Recharts directamente sino un componente del proyecto (p. ej. `src/components/charts/WeightLineChart.tsx`) que encapsula tema y configuración; si algún día se cambiara de librería, el cambio queda localizado.

## Consecuencias

- Se añade `recharts` a `app/package.json` en T2-04, que queda desbloqueada.
- Se asume el coste de bundle (~100 KB gz) en el APK; se vigilará el tamaño del build en el cierre de iteración y se reabriría la decisión solo si el arranque en WebView se degradara de forma medible.
- Los tests de componente de gráficas (T2-07 y futuros) deben mockear las medidas de `ResponsiveContainer` (jsdom no aporta layout real).
- El roadmap marca DP-04 como decidida.
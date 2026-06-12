# Tareas — Iteración 2: Perfil + Peso/IMC + Dashboard mínimo

> Documento de Fase 4 — Ejecución. Versión 0.1 (2026-06-12).
> Objetivo de la iteración: configurar el perfil (altura, peso inicial, objetivos, unidades), registrar peso con IMC automático, ver la evolución en una gráfica simple y estrenar el dashboard con datos reales.
>
> **Estados posibles**: `Pending` · `Done` (todos los criterios comprobados; sin estados intermedios).
> Recordatorio §8.7: el desarrollo no se conecta a Supabase; toda verificación contra el backend real la ejecuta el propietario.

## Resumen de estado

| ID | Tarea | Área | Estado |
|---|---|---|---|
| V-01 | Verificación pendiente de It-1 (ciclo de sesión en APK) | Verificación | Done |
| T2-01 | Decidir DP-04: librería de gráficas (ADR-004) | Decisión/ADR | Done |
| T2-02 | Feature Perfil: configuración sobre `gessalud_profile_settings` | Frontend | Done |
| T2-03 | Feature Peso: registro e historial (`gessalud_weight_logs`) con IMC | Frontend | Done |
| T2-04 | Gráfica de evolución de peso (7/30 días) | Frontend | Done |
| T2-05 | Dashboard mínimo con datos reales + acceso rápido "Registrar" | Frontend | Done |
| T2-06 | Verificación RLS con dos cuentas (criterio M0 pendiente) | Verificación | Done |
| T2-07 | Tests de perfil y peso | Testing | Done |
| T2-08 | Cierre de iteración | Documentación | Done |

> Verificaciones del propietario contra el backend real completadas el 2026-06-12 (confirmación al inicio de It-3): V-01, T2-02..T2-05 y T2-06. Iteración cerrada al completo.

---

## Verificación (propietario)

### V-01 · Ciclo de sesión completo en APK (cierra T-07/T-08 de It-1)

- **Estado**: `Done` (2026-06-12)
- **Depende de**: —
- **Descripción**: verificación funcional trasladada de It-1: el ciclo registro → confirmación de email → login → persistencia de sesión, en el APK debug.
- **Pasos** (propietario):
  1. Registrar una cuenta con un email real desde el APK; comprobar la pantalla "Revisa tu correo".
  2. Confirmar desde el enlace del correo e iniciar sesión en el APK.
  3. Cerrar la app por completo, reabrirla y comprobar que sigue autenticada sin pedir credenciales.
  4. Cerrar sesión desde Perfil y comprobar la redirección a login.
- **Hecho cuando**:
  - [x] Los 4 pasos funcionan (verificado por el propietario, 2026-06-12); criterios de T-07/T-08 marcados en `tareas-iteracion-01.md` y criterio M0 en `requisitos.md`.

## Decisiones

### T2-01 · Decidir DP-04: librería de gráficas (ADR-004)

- **Estado**: `Done` (2026-06-12)
- **Depende de**: — (bloquea T2-04)
- **Descripción**: elegir la librería para la gráfica de evolución de peso (y las futuras de sueño/actividad). Candidatas: Recharts (popular, pesada) vs. una ligera (p. ej. uPlot) vs. SVG propio (cero dependencias, suficiente para una línea simple). Criterios: peso del bundle (APK), compatibilidad con export estático/WebView, estética acorde al tema oscuro (tokens ADR-002).
- **Pasos**:
  1. Comparar tamaño de bundle y compatibilidad de 2-3 candidatas.
  2. Documentar en `docs/decisions/ADR-004-libreria-graficas.md`.
- **Hecho cuando**:
  - [x] ADR-004 existe con la elección razonada y el roadmap (DP-04) queda marcado como decidido. **Decisión del propietario: Recharts** (`docs/decisions/ADR-004-libreria-graficas.md`), priorizando velocidad de desarrollo y capacidad futura sobre el tamaño del bundle; colores vía tokens y envoltorio propio en `components/charts/`.

## Frontend

### T2-02 · Feature Perfil: configuración sobre `gessalud_profile_settings`

- **Estado**: `Done` (2026-06-12)
- **Depende de**: —
- **Descripción**: crear `src/features/profile/` con lectura/edición de la fila 1:1 de `gessalud_profile_settings` vía `supabase-js` (RLS, sin Edge Functions). Formulario en `/profile`: altura (cm), peso inicial (kg), objetivos (texto) y unidades (`metric`/`imperial`; la conversión de unidades de UI puede quedar para más adelante si se documenta).
- **Pasos**:
  1. Tipos y API del feature (`features/profile/api.ts`): `getProfileSettings`, `upsertProfileSettings` (upsert por `user_id`).
  2. Esquema zod con rangos del SQL (altura 50–280, peso 20–500) y mensajes en español.
  3. Formulario en `/profile` reutilizando `FormField` (inputs numéricos con `inputMode="decimal"`), estado de carga y errores según los patrones de auth.
  4. Mantener cuenta y logout existentes en la página.
- **Hecho cuando**:
  - [x] Puedo guardar y reeditar altura, peso inicial, objetivos y unidades, y persisten tras recargar (verificado por el propietario contra el backend real, 2026-06-12).
  - [x] Validación y accesibilidad al nivel de las pantallas de auth (RAC-01..05, RM-03): zod con rangos del SQL y mensajes en español, labels visibles, `aria-invalid`/`aria-describedby`, `role="alert"`/`role="status"`, targets ≥ 44 px, `inputMode="decimal"`.
  - [x] `lint`, `format:check`, `test` y `build` limpios (2026-06-12).
- **Notas de implementación** (2026-06-12): código completo — `features/profile/api.ts` (`getProfileSettings`/`upsertProfileSettings` con `ProfileApiError` red/negocio), `features/profile/schemas.ts` (acepta coma decimal; campos vacíos → null) y formulario en `/profile` con carga/reintento, estado de guardado y cuenta+logout conservados. La conversión imperial en la UI queda pospuesta y avisada bajo el selector (la preferencia sí se guarda).

### T2-03 · Feature Peso: registro e historial con IMC

- **Estado**: `Done` (2026-06-12)
- **Depende de**: T2-02 (el IMC necesita la altura del perfil)
- **Descripción**: crear `src/features/weight/` sobre `gessalud_weight_logs`: alta rápida (peso, fecha por defecto hoy, nota opcional), historial descendente con edición/borrado, e IMC calculado en cliente (`peso / (altura/100)²`, un decimal) mostrado como dato informativo con sus rangos OMS **sin interpretación clínica** (constitución §4).
- **Pasos**:
  1. API del feature: `listWeightLogs`, `addWeightLog`, `updateWeightLog`, `deleteWeightLog`.
  2. Esquema zod (20–500 kg, fecha no futura) y formulario de alta en `/health` (< 30 s, CU-01).
  3. Historial con IMC por registro (si hay altura; si no, aviso con enlace al perfil).
  4. Estado vacío existente sustituido por el real cuando haya registros.
- **Hecho cuando**:
  - [x] Alta, edición, borrado e historial funcionan contra el backend real (verificado por el propietario, 2026-06-12).
  - [x] El IMC aparece con la altura configurada y desaparece con perfil sin altura (aviso con CTA "Ir al perfil"); cubierto por tests de `calculateBmi` y lógica condicional en `/health` y dashboard.
  - [x] Ningún texto interpreta clínicamente el IMC (solo "rango OMS: …" + aviso "dato orientativo, no diagnóstico"); checks de calidad limpios (2026-06-12).
- **Notas de implementación** (2026-06-12): `features/weight/` con `api.ts` (CRUD que devuelve filas mapeadas), `schemas.ts` (coma decimal, fecha no futura en zona local), `bmi.ts` y `stats.ts` (funciones puras), `weight-form.tsx` (alta y edición con el mismo componente). Borrado con confirmación nativa; edición reutiliza el formulario superior con botón cancelar.

### T2-04 · Gráfica de evolución de peso

- **Estado**: `Done` (2026-06-12)
- **Depende de**: T2-01, T2-03
- **Descripción**: gráfica de línea simple (7/30 días) en `/health`, con la librería del ADR-004, colores por tokens (ADR-002) y apoyo textual (RAC-04: además de la línea, delta numérico del período).
- **Hecho cuando**:
  - [x] Con ≥ 2 registros se ve la evolución y el delta del período ("Variación en los últimos N días: ±x kg"); con < 2, mensaje claro en su lugar. Selector 7/30 días con `aria-pressed`.
  - [x] Legible en 360×800 y en el APK (verificado por el propietario, 2026-06-12).
- **Notas de implementación** (2026-06-12): Recharts (ADR-004) encapsulada en `components/charts/weight-line-chart.tsx`; colores vía variables CSS de los tokens (ADR-002), `role="img"` con `aria-label`, sin animaciones.

### T2-05 · Dashboard mínimo con datos reales

- **Estado**: `Done` (2026-06-12)
- **Depende de**: T2-03
- **Descripción**: sustituir el estado vacío del Resumen cuando haya datos: tarjeta de peso actual (último registro + IMC + delta vs. anterior), tarjeta de último registro, y acceso rápido "Registrar peso". Valorar aquí la pestaña/botón "Registrar" pospuesta en It-1 (T-10).
- **Hecho cuando**:
  - [x] Con datos: tarjetas con peso actual, IMC y último registro; cada tarjeta navega a su módulo en un toque (criterio M1). Verificado por el propietario con datos reales (2026-06-12).
  - [x] Sin datos: se conserva el estado vacío actual (con CTA "Registrar peso" añadido como children del `EmptyState`).
  - [x] Registrar un peso desde el dashboard cuesta ≤ 2 toques (CU-01): 1 toque al CTA → `/health` con el formulario de alta en cabecera.
- **Notas de implementación** (2026-06-12): tarjeta "Peso actual" (peso + IMC con rango OMS + delta vs. registro anterior) y tarjeta "Último registro" (fecha + nota), ambas `Link` a `/health`; botón primario "Registrar peso". La pestaña "Registrar" de la navegación (T-10 de It-1) se resuelve con este CTA en el dashboard: no se añade quinta pestaña.

## Verificación (propietario)

### T2-06 · Verificación RLS con dos cuentas

- **Estado**: `Done` (2026-06-12)
- **Depende de**: T2-03
- **Descripción**: criterio M0 pendiente: con dos cuentas de prueba, comprobar que ninguna ve los registros de peso ni la configuración de perfil de la otra (RLS de `gessalud_weight_logs` y `gessalud_profile_settings`).
- **Hecho cuando**:
  - [x] Verificado con dos cuentas por el propietario (2026-06-12): ninguna cuenta ve los pesos ni el perfil de la otra; criterio M0 marcado en `requisitos.md`.

## Testing

### T2-07 · Tests de perfil y peso

- **Estado**: `Done` (2026-06-12)
- **Depende de**: T2-02, T2-03
- **Descripción**: ampliar la base de T-11: tests de los esquemas zod nuevos, del cálculo de IMC (función pura con casos límite) y de componente del formulario de peso (validación, envío, error sin perder datos), con la API mockeada.
- **Hecho cuando**:
  - [x] `npm test` pasa con los casos nuevos (IMC: sin altura, valores límite, redondeo): 35 tests en 6 archivos — `weight/bmi.test.ts`, `weight/schemas.test.ts`, `profile/schemas.test.ts`, `weight/weight-form.test.tsx` (validación, envío parseado, reset tras alta, error de red sin perder datos, edición/cancelar) más los 12 de It-1.

## Documentación

### T2-08 · Cierre de iteración

- **Estado**: `Done` (2026-06-12)
- **Depende de**: todas las anteriores
- **Descripción**: changelog, `docs/04-release/it-02.md`, criterios M1/M5/M7 parciales marcados con evidencia en `requisitos.md`, estados finales aquí, y redacción de `tareas-iteracion-03.md` (hábitos e hitos) según el roadmap.
- **Hecho cuando**:
  - [x] Los cinco documentos actualizados y los criterios marcados con evidencia (2026-06-12). Nota: los criterios que exigen verificación del propietario (V-01, T2-06 y los marcados en T2-02..T2-05) quedan abiertos y se arrastran como V-02 en `tareas-iteracion-03.md`.

---

## Orden sugerido

1. **V-01** y **T2-01** en paralelo (desbloquean lo demás).
2. **T2-02 → T2-03** (perfil antes que peso por el IMC).
3. **T2-04** y **T2-05** tras T2-03; **T2-07** en paralelo.
4. **T2-06** cuando haya CRUD real; **T2-08** al cierre.

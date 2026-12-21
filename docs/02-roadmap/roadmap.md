# Hoja de ruta de Gessalud

> Documento de Fase 3 — Planificar. Versión 0.2 (2026-12-16): se prioriza el **diario nutricional** (It-8..It-12).

## Orden recomendado y dependencias

```txt
It-0 Documentación ─→ It-1 Base técnica + Auth ─→ It-2 Salud/Peso + Perfil
                                                      │
                          It-3 Hábitos e hitos ←──────┤ (necesita perfil para altura/IMC)
                          It-4 Sueño + Deporte ←──────┤
                          It-5 Alimentos + Recetario ←┘
                          It-6 Lista de la compra (necesita It-5: recetas/ingredientes)
                          It-7 Alimentación + Hidratación (necesita It-5: alimentos/recetas)
                          It-8..It-12 Diario nutricional (kcal + macros, offline-first; necesita It-5/It-7)
                          It-13 Objetivos calculados con límites de seguridad (necesita It-12)
                          It-14 Dashboard completo (necesita datos de It-2..13)
                          It-15 Privacidad (exportar/borrar) + pulido + APK release
```

> Dominio de Alimentación (módulo M2) repartido en tres iteraciones por decisión del propietario (2026-06-13): It-5 (alimentos + recetario), It-6 (lista de la compra), It-7 (alimentación + hidratación). El antiguo It-6 (dashboard completo) pasa a It-8 y el antiguo It-7 (privacidad) a It-9.

> **Prioridad del propietario (2026-12-16)**: se pausa el cierre de It-7 (verificaciones aparcadas) y se prioriza un **diario nutricional** de calorías y macros en 5 iteraciones (It-8..It-12). El dashboard completo pasa a **It-13** y la privacidad a **It-14**. Offline-first solo para nutrición (ADR-007).

Dependencias clave:
- Todo depende de **It-1** (proyecto Next.js, Capacitor, auth, SQL base aplicado).
- El IMC (It-2) depende de la altura del perfil → Perfil mínimo va en It-2.
- El Dashboard completo (It-14) depende de que existan datos de los módulos; en It-2 se entrega un dashboard mínimo.

## MVP (iteraciones 0–3)

El MVP cubre el caso de uso nuclear: *controlar peso y sostener un hábito sin recaídas*.

| Iteración | Contenido | Entregable comprobable |
|---|---|---|
| **It-0** ✅ | Documentación SDD inicial | Esta documentación + scripts SQL propuestos |
| **It-1** ✅ | Proyecto Next.js + Tailwind + Capacitor; aplicar `script-001/002`; pantallas de registro/login contra las Edge Functions; sesión persistente; layout con navegación inferior | Me registro, inicio sesión y navego entre pestañas vacías en un APK debug |
| **It-2** ✅ | Perfil (altura, peso inicial, objetivos, unidades) + módulo Salud-Peso (registro de peso, IMC, gráfica simple) + dashboard mínimo (peso actual + último registro) | Registro mi peso, veo IMC y evolución |
| **It-3** ☑ | Hábitos e hitos: crear hábito, días acumulados, recaídas, riesgos, hitos (página propia en "Más"), contador en dashboard | Sigo un hábito con racha visible y registro recaídas/riesgos |

> Estado (2026-06-12): It-1 e It-2 cerradas al completo (verificaciones del propietario incluidas). It-3 ☑ = código cerrado con checks limpios; el MVP queda completo en código a falta de la verificación V-03 (`tareas-iteracion-04.md`).

## Post-MVP (iteraciones 4–14)

| Iteración | Contenido |
|---|---|
| **It-4** | Sueño y Deporte: formularios completos, medias de 7 días, frecuencia semanal |
| **It-5** | Alimentos + Recetario: catálogo de alimentos reutilizable (`gessalud_foods`), recetas e ingredientes (alimento + cantidad + unidad ud/gr/ml) |
| **It-6** | Lista de la compra: "Enviar a comprar" desde recetas, gestos (eliminar/editar cantidad), marcar comprado y "Compra completa" (archivar) |
| **It-7** | Alimentación + Hidratación: registro de comidas (receta / alimento / libre + calorías) e hidratación de agua (objetivo diario, tamaño de vaso, vasos del día con reinicio diario). *Decisiones del propietario (2026-06-13): el azúcar líquido/bebidas (HU-021) y los grupos de alimentos (HU-022) quedan aparcados.* |
| **It-8** ☑ | **Diario nutricional · fase 1**: modelo de datos (`gessalud_diary_entries`, notas del día, macros en alimentos), diario por día con 5 comidas (Desayuno, Almuerzo, Merienda, Cena, Aperitivo), registro rápido, navegación por fechas; capa local Dexie (ADR-007). Sustituye a `/food` |
| **It-9** ☑ | **Diario · fase 2** (código 2026-12-16): mis alimentos con macros completos, comidas guardadas, recetas como alimento, recientes/frecuentes/favoritos, copiar/mover/duplicar |
| **It-10** ☑ | **Diario · fase 3** (código 2026-12-16; incluye deporte): offline completo y sincronización automática (indicador de pendientes, LWW, apertura sin red) |
| **It-11** ☑ | **Diario · fase 4** (código 2026-12-16): importar CSV de nutrición y ejercicio (kcal opcionales en deporte) y exportar CSV resumen/detallado |
| **It-12** 🔄 | **Diario · fase 5** (código 2026-12-16): objetivos (kcal y macros en g o %, por día de la semana, % de kcal de ejercicio) e informes semanales/mensuales |
| **It-13** 🔄 | **Objetivos calculados** (código 2026-12-16): cuestionario de 7 datos, BMR Mifflin-St Jeor + actividad, tres límites de seguridad (velocidad, ingesta mínima, déficit máximo) y propuesta de plazo; sin objetivos por día (ADR-008) |
| **It-16** 🔄 | **Escáner de código de barras** (código 2026-12-17; adelantada a It-14/It-15 por prioridad del propietario): Open Food Facts desde el móvil, ficha con Nutri-Score/NOVA/alérgenos/ingredientes/aditivos, histórico solo local, añadir al diario y pasar a «Mis alimentos» en un toque (ADR-009) |
| **It-17** 🔄 | **Racha del diario de comida** (código 2026-12-18): días seguidos con al menos un alimento, récord, hitos, aviso «en riesgo», recuperar ayer y celebración; llama en la cabecera y tarjeta en Resumen; calculada en el móvil sin backend |
| **It-18** 🔄 | **Informe de progreso** (código 2026-12-19): refuerzo positivo en Informes con el tiempo que queda al ritmo real (días ahorrados o de más), aviso directo sin estimaciones si la ingesta no es saludable; hoy fuera de las medias; mínimo 7 días seguidos |
| **It-19** 🔄 | **Gimnasio** (código 2026-12-21; módulo entero en una iteración, DG-1): catálogo de 63 ejercicios + propios, rutinas por días, entrenamiento sin conexión con el borrador solo en el móvil, sustitución de ejercicios, historial por ejercicio y registro de la sesión en Deporte (día + duración, sin horas). ADR-010, `script-017.sql`, `gimnasio.md` |
| **It-20** 🔄 | **Lista de la compra mejorada** (código 2026-12-21): popup «Añadir a la compra» como el del diario (Recientes de la compra, Favoritos, Alimentos, buscador con escáner, «Registro rápido» solo con el nombre, «Nuevo alimento»), cantidad opcional, «Compra» en el «+» y aviso en Resumen bajo la racha. `script-018.sql` + nueva versión de `gessalud-shopping` |
| **It-14** | Dashboard completo: todas las tarjetas, progreso semanal/mensual, alertas configurables, síntomas (catálogo + registro) y avisos sanitarios |
| **It-15** | Exportación JSON, borrado de cuenta (Edge Function), accesibilidad, estados vacíos finales, APK firmado. (El endurecimiento de CORS queda descartado por decisión del propietario, 2026-06-13: las funciones de auth se comparten entre sus 3 proyectos personales — ver RS-04) |

## Funcionalidades posteriores (sin iteración asignada)

- Offline completo con cola de sincronización para el resto de módulos (nutrición: It-10).
- Recordatorios/notificaciones locales (Capacitor Local Notifications).
- Vistas SQL agregadas para estadísticas pesadas.
- Gráficas avanzadas y correlaciones (sueño ↔ síntomas, etc.).

## Priorización

1. **Crítico (MVP)**: auth, perfil, peso/IMC, hábitos, RLS, navegación móvil.
2. **Alto**: sueño, deporte, dashboard completo.
3. **Medio**: alimentación detallada, síntomas, alertas configurables.
4. **Bajo**: exportación, modo oscuro, notificaciones, offline.

## Riesgos técnicos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| RT-01: Next.js export estático + Capacitor (rutas, assets, deep links) | Alto | Probar APK debug desde It-1, no al final |
| RT-02: Registro parcialmente inconsistente si falla perfil/rol tras `signUp` | Medio | Upsert ya mitiga; valorar trigger en BD (DP-01) |
| RT-03: RLS mal configurado expone datos | Alto | Patrón estándar de 4 políticas + prueba con dos cuentas en cada iteración |
| RT-04: Confirmación de email de Supabase rompe el flujo de registro | Medio | Decidir configuración (DP-03) y contemplar el caso en UI |
| RT-05: Rendimiento de agregados en cliente con muchos datos | Bajo | Migrar a vistas SQL si se nota; volumen de un solo usuario es pequeño |

## Riesgos funcionales

| Riesgo | Mitigación |
|---|---|
| RF-01: Registrar datos a diario cansa y se abandona | Formularios < 30 s, valores por defecto inteligentes, registro desde dashboard |
| RF-02: Mensajes de salud malinterpretados como diagnóstico | Revisión de textos contra la constitución (sección 4) en cada iteración |
| RF-03: Sobrecarga de funciones → app compleja | Respetar el orden de iteraciones; no adelantar módulos |

## Decisiones pendientes (DP)

| ID | Decisión | Cuándo decidir |
|---|---|---|
| DP-01 | ¿Mover creación de perfil/rol a trigger de BD en vez de en `auth-register`? | Antes de It-15 (robustez) |
| DP-02 | ~~¿Offline completo con cola de sincronización?~~ **Decidida: sí, solo para nutrición** (ADR-007, 2026-12-16) | — |
| DP-03 | ~~¿Confirmación de email activada en Supabase Auth?~~ **Decidida: activada** (ADR-003, 2026-06-12) | — |
| DP-04 | ~~Librería de gráficas (Recharts vs. ligera tipo uPlot)~~ **Decidida: Recharts** (ADR-004, 2026-06-12) | — |
| DP-05 | ¿Exportación desde cliente o vía Edge Function? | It-15 (el CSV del diario de It-11 se genera en cliente) |

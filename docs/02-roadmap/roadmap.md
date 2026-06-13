# Hoja de ruta de Gessalud

> Documento de Fase 3 — Planificar. Versión 0.1 (2026-06-12).

## Orden recomendado y dependencias

```txt
It-0 Documentación ─→ It-1 Base técnica + Auth ─→ It-2 Salud/Peso + Perfil
                                                      │
                          It-3 Hábitos e hitos ←──────┤ (necesita perfil para altura/IMC)
                          It-4 Sueño + Deporte ←──────┤
                          It-5 Alimentos + Recetario ←┘
                          It-6 Lista de la compra (necesita It-5: recetas/ingredientes)
                          It-7 Alimentación + Hidratación (necesita It-5: alimentos/recetas)
                          It-8 Dashboard completo (necesita datos de It-2..7)
                          It-9 Privacidad (exportar/borrar) + pulido + APK release
```

> Dominio de Alimentación (módulo M2) repartido en tres iteraciones por decisión del propietario (2026-06-13): It-5 (alimentos + recetario), It-6 (lista de la compra), It-7 (alimentación + hidratación). El antiguo It-6 (dashboard completo) pasa a It-8 y el antiguo It-7 (privacidad) a It-9.

Dependencias clave:
- Todo depende de **It-1** (proyecto Next.js, Capacitor, auth, SQL base aplicado).
- El IMC (It-2) depende de la altura del perfil → Perfil mínimo va en It-2.
- El Dashboard completo (It-8) depende de que existan datos de los módulos; en It-2 se entrega un dashboard mínimo.

## MVP (iteraciones 0–3)

El MVP cubre el caso de uso nuclear: *controlar peso y sostener un hábito sin recaídas*.

| Iteración | Contenido | Entregable comprobable |
|---|---|---|
| **It-0** ✅ | Documentación SDD inicial | Esta documentación + scripts SQL propuestos |
| **It-1** ✅ | Proyecto Next.js + Tailwind + Capacitor; aplicar `script-001/002`; pantallas de registro/login contra las Edge Functions; sesión persistente; layout con navegación inferior | Me registro, inicio sesión y navego entre pestañas vacías en un APK debug |
| **It-2** ✅ | Perfil (altura, peso inicial, objetivos, unidades) + módulo Salud-Peso (registro de peso, IMC, gráfica simple) + dashboard mínimo (peso actual + último registro) | Registro mi peso, veo IMC y evolución |
| **It-3** ☑ | Hábitos e hitos: crear hábito, días acumulados, recaídas, riesgos, hitos (página propia en "Más"), contador en dashboard | Sigo un hábito con racha visible y registro recaídas/riesgos |

> Estado (2026-06-12): It-1 e It-2 cerradas al completo (verificaciones del propietario incluidas). It-3 ☑ = código cerrado con checks limpios; el MVP queda completo en código a falta de la verificación V-03 (`tareas-iteracion-04.md`).

## Post-MVP (iteraciones 4–7)

| Iteración | Contenido |
|---|---|
| **It-4** | Sueño y Deporte: formularios completos, medias de 7 días, frecuencia semanal |
| **It-5** | Alimentos + Recetario: catálogo de alimentos reutilizable (`gessalud_foods`), recetas e ingredientes (alimento + cantidad + unidad ud/gr/ml) |
| **It-6** | Lista de la compra: "Enviar a comprar" desde recetas, gestos (eliminar/editar cantidad), marcar comprado y "Compra completa" (archivar) |
| **It-7** | Alimentación + Hidratación: registro de comidas (receta / alimento / libre + calorías) e hidratación de agua (objetivo diario, tamaño de vaso, vasos del día con reinicio diario). *Decisiones del propietario (2026-06-13): el azúcar líquido/bebidas (HU-021) y los grupos de alimentos (HU-022) quedan aparcados.* |
| **It-8** | Dashboard completo: todas las tarjetas, progreso semanal/mensual, alertas configurables, síntomas (catálogo + registro) y avisos sanitarios |
| **It-9** | Exportación JSON, borrado de cuenta (Edge Function), accesibilidad, estados vacíos finales, APK firmado. (El endurecimiento de CORS queda descartado por decisión del propietario, 2026-06-13: las funciones de auth se comparten entre sus 3 proyectos personales — ver RS-04) |

## Funcionalidades posteriores (sin iteración asignada)

- Offline completo con cola de sincronización.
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
| DP-01 | ¿Mover creación de perfil/rol a trigger de BD en vez de en `auth-register`? | Antes de It-9 (robustez) |
| DP-02 | ¿Offline completo con cola de sincronización? | Post-MVP, según uso real |
| DP-03 | ~~¿Confirmación de email activada en Supabase Auth?~~ **Decidida: activada** (ADR-003, 2026-06-12) | — |
| DP-04 | ~~Librería de gráficas (Recharts vs. ligera tipo uPlot)~~ **Decidida: Recharts** (ADR-004, 2026-06-12) | — |
| DP-05 | ¿Exportación desde cliente o vía Edge Function? | It-9 |

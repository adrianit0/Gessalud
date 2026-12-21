# Requisitos iniciales de Gessalud

> Documento de Fase 2 — Especificación. Versión 0.1 (2026-06-12).

## 1. Módulos principales

| # | Módulo | Resumen |
|---|---|---|
| M1 | Dashboard | Resumen de estado, últimos registros, progreso, alertas |
| M2 | Alimentación | Comidas (receta/alimento/calorías), recetario e ingredientes, lista de la compra e hidratación de agua |
| M8 | Diario nutricional | Diario por día con 5 comidas, kcal y macros (grasa, carbohidratos, proteína), registro rápido, alimentos con macros, comidas guardadas, objetivos, informes, CSV y modo sin conexión (It-8..It-12) |
| M3 | Deporte y actividad | Actividades, duración, intensidad, fatiga, progreso |
| M4 | Sueño | Horarios, despertares, siestas, calidad, somnolencia |
| M5 | Salud | Peso, IMC, síntomas, antecedentes opcionales |
| M6 | Hábitos e hitos | Rachas, recaídas, motivaciones, eventos importantes |
| M7 | Perfil | Altura, objetivos, unidades, privacidad, exportar/borrar datos |
| M9 | Gimnasio | Rutinas por días, entrenamiento de fuerza sin conexión (series con peso y repeticiones), sustitución de ejercicios, historial por ejercicio y registro de la sesión en Deporte (It-19, `gimnasio.md`) |
| M0 | Autenticación | Registro, login, sesión (Edge Functions existentes) |

## 2. Historias de usuario (selección inicial)

### Autenticación (M0)
- **HU-001**: Como persona nueva, quiero registrarme con email y contraseña para tener un espacio privado de datos.
- **HU-002**: Como usuaria registrada, quiero iniciar sesión y que la sesión se mantenga para no autenticarme cada vez.

### Dashboard (M1)
- **HU-010**: Como usuaria, quiero ver en una sola pantalla mi peso actual, resumen de sueño, actividad y alimentación recientes para conocer mi estado general.
- **HU-011**: Como usuaria, quiero ver los días acumulados desde un hito configurable (p. ej. "sin bebidas energéticas") para mantener la motivación.
- **HU-012**: Como usuaria, quiero ver mis últimos registros y mi progreso semanal/mensual.

### Alimentación (M2)
> Revisión del propietario (2026-06-13): el dominio M2 se amplía a comidas + recetario + lista de la compra + hidratación, y se reparte en It-5 (alimentos + recetario), It-6 (lista de la compra) e It-7 (alimentación + hidratación). El "alimento" pasa a ser un catálogo reutilizable (`gessalud_foods`).
- **HU-020** (It-7): Como usuaria, quiero registrar una comida eligiéndola de mis recetas, o seleccionando un alimento, o con una entrada libre y calorías aproximadas, indicando tipo de comida y fecha.
- **HU-021** *(aparcada)*: ~~registrar bebidas marcando si contienen azúcar para vigilar el azúcar líquido~~. La hidratación de It-7 cubre solo agua; el seguimiento de bebidas con azúcar se reevaluará más adelante.
- **HU-022** *(aparcada)*: ~~registrar el consumo de grupos configurables (pan, pasta, arroz...) para detectar patrones~~. Sustituida por el catálogo de alimentos (`gessalud_foods`); los patrones por grupo se reevaluarán más adelante (posible reimplementación sobre alimentos).
- **HU-023** (It-5): Como usuaria, quiero crear recetas con ingredientes reutilizables, donde cada ingrediente es un alimento (elegido o creado) con una cantidad y una unidad (unidad/peso/líquido).
- **HU-024** (It-6): Como usuaria, quiero enviar los ingredientes de una receta a una lista de la compra, marcar lo comprado y archivar la compra completada conservando lo pendiente.
- **HU-110** (It-20): Como usuaria, quiero añadir productos a la lista de la compra sin pasar por una receta: desde mis alimentos (Recientes, Favoritos, Alimentos, buscador y escáner), creando un alimento nuevo o apuntando solo el nombre, también desde el botón «+» (Compra), y ver en Resumen que tengo productos por comprar.
- **HU-025** (It-7): Como usuaria, quiero fijar un objetivo de agua diario y un tamaño de vaso, e ir marcando los vasos que bebo, reiniciándose cada día.

### Diario nutricional (M8) — prioridad del propietario (2026-12-16)
> Sustituye a HU-020 (registro de comidas de It-7): las comidas pasan al diario. Fases It-8..It-12 (ver roadmap y ADR-007).
- **HU-080** (It-8): Como usuaria, quiero ver un día con 5 comidas (Desayuno, Almuerzo, Merienda, Cena, Aperitivo), sus alimentos y sus totales de kcal, grasa, carbohidratos y proteína, y un resumen objetivo − comido = restante.
- **HU-081** (It-8): Como usuaria, quiero moverme entre días con flechas o un calendario y registrar en cualquier fecha, pasada o futura.
- **HU-082** (It-8): Como usuaria, quiero un registro rápido (kcal obligatorio; grasa, carbohidratos, proteína, nombre y hora opcionales) con opción de guardarlo también como alimento.
- **HU-083** (It-8): Como usuaria, quiero editar la cantidad, la comida y la hora de una entrada, y borrarla con opción de deshacer.
- **HU-084** (It-8): Como usuaria, quiero una nota de texto por día.
- **HU-085** (It-8): Como usuaria, quiero que cada entrada guarde los valores del momento en que la registré, para que editar un alimento no cambie días anteriores.
- **HU-086** (It-9): alimentos con macros completos, comidas guardadas, recetas como alimento, buscador con recientes/frecuentes/favoritos, copiar/mover/duplicar.
- **HU-087** (It-10): usar el diario sin conexión y que se sincronice solo al volver la red.
- **HU-088** (It-11): importar el historial desde CSV y exportar a CSV.
- **HU-089** (It-12): objetivos de kcal y macros en g o % (también por día de la semana y con el % de kcal de ejercicio que se suma) e informes semanales/mensuales (medias, días por encima, reparto por comida, alimentos que más kcal aportan). *Las kcal manuales y los objetivos por día los sustituye HU-090 (It-13).*
- **HU-090** (It-13): Como usuaria, quiero que la app calcule mis kcal diarias a partir de edad, sexo biológico, altura, peso actual y objetivo, plazo y actividad, sin permitirme un plazo que no sea seguro y proponiéndome uno que sí lo sea (`docs/01-specs/objetivos-calculados.md`).
- **HU-091..HU-095** (It-16): escanear el código de barras de un producto y ver sus datos de Open Food Facts (kcal, macros, Nutri-Score, NOVA, alérgenos, ingredientes, aditivos), histórico solo en el móvil, añadirlo al diario sin crear alimento, pasarlo a «Mis alimentos» con un toque y crear el alimento si no existe (`docs/01-specs/escaner-codigo-barras.md`).

### Deporte (M3)
- **HU-030**: Como usuaria, quiero registrar una actividad (pádel, senderismo, gimnasio u otra) con duración, intensidad percibida, fatiga y notas.
- **HU-031**: Como usuaria, quiero ver mi frecuencia semanal de actividad y mi progreso cardiovascular percibido.

### Gimnasio (M9) — It-19 (`docs/01-specs/gimnasio.md`)
- **HU-100**: Como usuaria, quiero crear, renombrar, reordenar y borrar (con deshacer) rutinas propias; una rutina nueva trae un «Día 1» vacío.
- **HU-101**: Como usuaria, quiero organizar cada rutina en días con nombre libre, reordenables, y en cada día añadir ejercicios del catálogo con sus series, repeticiones objetivo y peso inicial.
- **HU-102**: Como usuaria, quiero empezar el entrenamiento con un toque, con la rutina usada la última vez y el día siguiente al último hecho ya elegidos.
- **HU-103**: Como usuaria, quiero registrar cada serie (peso y repeticiones con − / + y ✓) en menos de 5 segundos viendo el objetivo y lo que hice la última vez, y corregir cualquier serie después, sin perder nada si se cierra la app.
- **HU-104**: Como usuaria, quiero moverme con Anterior · Lista · Siguiente, ver el estado de cada ejercicio y que se me avise al pasar uno incompleto; y continuar, finalizar o descartar un entrenamiento que dejé abierto.
- **HU-105**: Como usuaria, quiero sustituir un ejercicio por otro del mismo grupo muscular en la misma posición, y cambiarlo también en la rutina solo si lo marco.
- **HU-106**: Como usuaria, quiero ver el historial de cada ejercicio (fecha, series, peso, repeticiones y mejor serie), también cuando entró por sustitución.
- **HU-107**: Como usuaria, quiero confirmar al finalizar la fecha y la duración propuesta (corregida si olvidé finalizar), sin que se guarde ninguna hora.
- **HU-108**: Como usuaria, quiero registrar la sesión en Deporte con el formulario de siempre prellenado (deporte, duración, kcal, cómo terminó) o dejarlo para después.
- **HU-109**: Como usuaria, quiero abrir, editar y borrar (con deshacer) un entrenamiento terminado y decidir si se borra también su actividad.

### Sueño (M4)
- **HU-040**: Como usuaria, quiero registrar hora de acostarme, hora estimada de dormir, hora de despertar, despertares nocturnos, siestas, ronquidos y calidad subjetiva.
- **HU-041**: Como usuaria, quiero registrar somnolencia diurna para relacionarla con mi descanso.

### Salud (M5)
- **HU-050**: Como usuaria, quiero registrar mi peso y ver mi IMC calculado automáticamente con mi altura del perfil.
- **HU-051**: Como usuaria, quiero registrar síntomas (sed, orina frecuente, fatiga, somnolencia postprandial, dolor de cabeza, sudoración nocturna u otros configurables) con intensidad y notas.
- **HU-052**: Como usuaria, quiero registrar opcionalmente antecedentes familiares y condiciones personales para tener mi contexto centralizado.
- **HU-053**: Como usuaria, quiero ver avisos claros de que la app no diagnostica y de cuándo consultar a un profesional.

### Hábitos (M6)
- **HU-060**: Como usuaria, quiero crear un hábito con fecha de inicio y ver los días acumulados.
- **HU-061**: Como usuaria, quiero registrar recaídas y riesgos de recaída con notas contextuales para prevenir futuras recaídas.
- **HU-062**: Como usuaria, quiero registrar hitos importantes y motivaciones.

### Perfil (M7)
- **HU-070**: Como usuaria, quiero configurar altura, peso inicial, objetivos, unidades y preferencias.
- **HU-071**: Como usuaria, quiero exportar todos mis datos en un formato legible (JSON).
- **HU-072**: Como usuaria, quiero eliminar todos mis datos y mi cuenta de forma definitiva.

## 3. Casos de uso transversales

- **CU-01 Registro rápido diario**: desde el dashboard, llegar a cualquier formulario de registro en ≤ 2 toques y completarlo en < 30 segundos.
- **CU-02 Revisión semanal**: consultar la evolución de peso, sueño y actividad de los últimos 7/30 días con gráficas sencillas.
- **CU-03 Prevención de recaída**: ante un momento de riesgo, registrar el evento de riesgo y consultar motivaciones e historial del hábito.

## 4. Requisitos de autenticación

- RA-01: Registro y login mediante las Edge Functions existentes (`auth-register`, `auth-login`).
- RA-02: Sesión persistente en el dispositivo con renovación automática de token.
- RA-03: Logout disponible desde Perfil.
- RA-04: Sin acceso a ninguna pantalla de datos sin sesión válida.

## 5. Requisitos de seguridad

- RS-01: RLS habilitado en todas las tablas de datos de usuario; políticas `auth.uid() = user_id` por operación.
- RS-02: La service role key nunca se expone al cliente.
- RS-03: Validación de entrada en cliente (zod) y en Edge Functions.
- RS-04: ~~CORS restringido al origen de la app antes de producción.~~ **Decisión del propietario (2026-06-13)**: las Edge Functions `auth-login`/`auth-register` se comparten entre 3 proyectos personales del propietario, por lo que el CORS `*` se mantiene a propósito. Uso exclusivamente personal; se reevaluará solo si la app se distribuye a terceros.
- RS-05: Sin registro (logs) de datos de salud en Edge Functions.

## 6. Requisitos de privacidad

- RP-01: Sin datos personales reales en código, seeds, fixtures ni documentación.
- RP-02: Exportación completa de datos del usuario (HU-071).
- RP-03: Borrado completo de datos y cuenta (HU-072).
- RP-04: Antecedentes y condiciones médicas siempre opcionales.
- RP-05: Sin analítica de comportamiento sobre datos de salud ni terceros.

## 7. Requisitos de accesibilidad

- RAC-01: Objetivos táctiles ≥ 44×44 px.
- RAC-02: Contraste AA (WCAG 2.1) en texto e indicadores.
- RAC-03: Etiquetas en todos los campos de formulario; errores descriptivos.
- RAC-04: La información transmitida por color tiene apoyo textual o de icono.
- RAC-05: Tipografía legible y escalable (respetar ajustes de tamaño del sistema).

## 8. Requisitos mobile first

- RM-01: Diseño base para viewport ~360×800 (Android común); el resto son mejoras progresivas.
- RM-02: Navegación inferior con los módulos principales.
- RM-03: Formularios optimizados para teclado móvil (tipos de input correctos: numérico, hora, fecha).
- RM-04: Funciona como APK Android mediante Capacitor; tiempo de arranque y peso contenidos.

## 9. Tolerancia a conexión débil

- RC-01: Los últimos datos consultados se muestran desde caché si falla la red, con indicación de "datos no actualizados".
- RC-02: Los envíos fallidos por red muestran error claro y permiten reintentar sin perder lo escrito.
- RC-03: Offline completo con cola de sincronización: fuera del MVP (decisión pendiente DP-02 en el roadmap).

## 10. Criterios de aceptación por módulo

### M0 Autenticación
- [x] Puedo registrarme con email, contraseña, nombre y username (It-1: registro 201 con perfil y rol verificado; con confirmación de email activada —ADR-003— la autenticación llega tras confirmar, mostrando la pantalla "Revisa tu correo").
- [x] Puedo iniciar sesión y la sesión persiste tras cerrar y abrir la app (V-01 verificada en APK por el propietario, 2026-06-12).
- [x] No puedo ver datos de otro usuario en ninguna circunstancia (T2-06: verificado con dos cuentas de prueba sobre `gessalud_weight_logs` y `gessalud_profile_settings`, propietario, 2026-06-12; se repite en cada iteración con las tablas nuevas — RT-03).

### M1 Dashboard
- [~] Con datos, veo peso actual, último sueño, actividad de la semana y días de hábito principal. *Parcial: peso verificado (It-2); tarjetas de hábito principal e hito destacado implementadas en It-3 (verificación V-03 pendiente); sueño/actividad llegan en It-4.*
- [x] Sin datos, veo estados vacíos con llamadas a la acción claras (It-1: estados vacíos verificados en APK; It-2: CTA "Registrar peso" añadida al vacío del dashboard).
- [~] Cada tarjeta lleva a su módulo en un toque. *Parcial: tarjetas de peso → `/health` (verificadas, It-2); hábito → `/habits` e hito → `/milestones` (It-3, verificación V-03 pendiente).*

### M2 Alimentación, recetario, compra e hidratación
- [~] (It-5) Puedo gestionar un catálogo de alimentos (propio) y crear recetas con ingredientes (alimento + cantidad decimal + unidad ud/gr/ml heredada del alimento), reutilizando alimentos entre recetas. *Implementado en It-5 (HU-023): `/foods` (catálogo propio creado vacío, edición de solo nombre/calorías, borrado lógico, aviso `(!)` sin calorías) y `/recipes` (info completa + foto privada, ingredientes con alta al vuelo, calorías por ración autocalculadas, borradores con aviso `(!!)` y guard de salida sin guardar). El catálogo es solo propio (sin seed global, decisión del propietario). Checks limpios; verificación del propietario pendiente (T5-07).*
- [ ] (It-6) Puedo enviar los ingredientes de una receta a la lista de la compra, eliminar/editar cantidad/marcar comprado, y archivar la compra completada conservando lo no comprado.
- [ ] (It-20) Puedo añadir a la compra desde el popup «Añadir a la compra» (Recientes / Favoritos / Alimentos, buscador con escáner, «Registro rápido» solo con el nombre y «Nuevo alimento»), con cantidad opcional, sin duplicar lo que ya está pendiente; el «+» de la barra ofrece «Compra»; y Resumen avisa, bajo la racha, de los productos por comprar (HU-110).
- [ ] (It-7) Puedo crear, ver, editar y borrar comidas (receta / alimento / libre con calorías) y consultar el historial por día.
- [ ] (It-7) Puedo fijar objetivo de agua y tamaño de vaso, marcar los vasos bebidos y el contador se reinicia cada día.
- [ ] *(Aparcado)* ~~Las bebidas permiten marcar contenido de azúcar y se totaliza el azúcar líquido del día~~ (HU-021, reevaluación posterior).

### M8 Diario nutricional
- [ ] (It-8) Veo un día con las 5 comidas, sus entradas y totales; el resumen muestra objetivo − comido = restante y barras de grasa, carbohidratos y proteína.
- [ ] (It-8) Los totales del día coinciden con la suma de sus entradas.
- [ ] (It-8) Puedo registrar en cualquier fecha (pasada o futura) con registro rápido, editar cantidad/comida/hora y borrar con deshacer.
- [ ] (It-8) Editar un alimento no cambia las entradas ya registradas.
- [ ] (It-8) Las comidas registradas en It-7 aparecen migradas en el diario.
- [ ] (It-9) Gestiono mis alimentos con marca, ración y kcal/grasa/grasa saturada/carbohidratos/azúcar/fibra/proteína/sal, introducidos por 100 g o por ración, con aviso si las kcal no cuadran (±15 %) y favoritos.
- [ ] (It-9) Añado al diario buscando en mis alimentos, comidas guardadas y recetas, con pestañas Recientes/Frecuentes/Favoritos y elección de ración con recálculo en vivo; registrar algo existente lleva ≤ 3 toques.
- [ ] (It-9) Guardo una comida del diario como "comida guardada" y la añado otro día con un toque.
- [ ] (It-9) Muevo, copio y duplico entradas; copio una comida o el día entero desde otra fecha (atajo "Copiar desde ayer").
- [ ] (It-10) Con modo avión registro 3 comidas, cierro la app, la abro y reconecto: todo llega al servidor sin duplicados.
- [ ] (It-11) Importar el mismo CSV dos veces no añade nada la segunda vez.
- [ ] (It-16) Escaneo un producto y veo kcal, macros, Nutri-Score, NOVA, alérgenos, ingredientes y aditivos; queda en un histórico del móvil que se consulta sin conexión (HU-091, HU-092).
- [ ] (It-16) Desde el histórico lo añado al diario sin crear alimento, o lo paso a «Mis alimentos» con un toque; volver a escanearlo abre mi alimento (HU-093, HU-094, HU-095). Ver `escaner-codigo-barras.md`.

### M3 Deporte
- [ ] (It-9) Mis deportes propios guardan duración aproximada y kcal gastadas, y los gestiono (crear, editar, borrar) en "Mis deportes".
- [ ] (It-9) Al registrar una actividad (en Deporte o desde el Diario) indico duración y kcal; las kcal se suman al objetivo del día y los macros crecen en proporción; cómo terminó y la calidad no las cambian.
- [ ] Puedo registrar actividad con tipo, duración, intensidad (1–10), fatiga y notas.
- [ ] Veo frecuencia semanal (sesiones y minutos) de las últimas 4 semanas.

### M9 Gimnasio (It-19)
- [ ] Creo una rutina con tres días con nombre propio, añado ejercicios del catálogo, los reordeno y fijo series, repeticiones y peso (HU-100, HU-101).
- [ ] Desde «Gimnasio» empiezo el día sugerido con un toque y veo el ejercicio, su objetivo y lo que hice la última vez (HU-102, HU-103).
- [ ] Registro una serie (peso, repeticiones, ✓) en menos de 5 segundos y puedo corregir cualquier serie después (HU-103).
- [ ] Navego con Anterior / Lista / Siguiente; pasar un ejercicio incompleto pide confirmación y no borra nada (HU-104).
- [ ] Sustituyo un ejercicio por otro del mismo grupo muscular sin perder la posición; la rutina solo cambia si lo marco (HU-105).
- [ ] Cierro la app a mitad del entrenamiento (o en modo avión) y al volver todo sigue ahí; puedo continuar, finalizar o descartar un entrenamiento olvidado (HU-104).
- [ ] Al finalizar confirmo la fecha y la duración propuesta (corregida si olvidé finalizar a tiempo); no se guarda ninguna hora (HU-107).
- [ ] Si acepto, se crea **un** registro en Deporte (deporte «Gimnasio», duración, kcal editables, cómo terminó, estrellas, nota) y sus kcal se suman al objetivo del día en el Diario; si no acepto, el entrenamiento queda solo en el historial del gimnasio (HU-108).
- [ ] El historial de un ejercicio muestra fecha, serie, peso y repeticiones, también de cuando entró por sustitución (HU-106).
- [ ] Todo funciona sin conexión y se sincroniza al volver la red o con «Actualizar»; durante el entrenamiento no se hace ninguna petición.
- [ ] RLS comprobada con dos cuentas; tests de la lógica pura (estado de ejercicios, sugerencia de «cómo terminó», duración, historial, última vez) y de los repositorios.

### M4 Sueño
- [ ] Puedo registrar un sueño con todos los campos de HU-040.
- [ ] La duración estimada se calcula automáticamente a partir de las horas introducidas.
- [ ] Veo la media de duración y calidad de los últimos 7 días.

### M5 Salud
- [x] Puedo registrar peso y el IMC se calcula con la altura del perfil (It-2: CRUD de peso, IMC en cliente con rangos OMS sin interpretación clínica y gráfica 7/30 días; verificado por el propietario contra el backend real, 2026-06-12).
- [ ] Puedo registrar síntomas de un catálogo ampliable, con intensidad y nota. *(It-6)*
- [ ] Toda pantalla de síntomas muestra el aviso sanitario obligatorio. *(It-6; `/health` ya muestra el aviso de IMC orientativo.)*
- [~] No existe ningún texto que afirme o sugiera un diagnóstico. *Revisado en It-2 (textos de IMC/rangos OMS); requisito vivo: se revisa en cada iteración (RF-02).*

### M6 Hábitos
- [~] Puedo crear un hábito con fecha de inicio y ver los días acumulados en tiempo real. *Implementado en It-3 (`/habits`, `habitDays` con tests); verificación del propietario pendiente (V-03).*
- [~] Puedo registrar una recaída (reinicia o anota según configuración del hábito) y un riesgo de recaída con nota. *Implementado en It-3 (riesgo en ≤ 2 toques con la motivación visible, CU-03); verificación del propietario pendiente (V-03).*
- [~] Puedo registrar hitos con fecha y descripción y verlos en una línea temporal. *Implementado en It-3 (`/milestones` desde "Más", destacado único con contador en el Resumen); verificación del propietario pendiente (V-03).*

### M7 Perfil
- [~] Puedo configurar altura, peso inicial, objetivos y unidades, y se reflejan en el resto de la app. *Parcial (It-2): formulario en `/profile` verificado por el propietario (2026-06-12); la altura se refleja en el IMC de `/health` y dashboard; la conversión imperial de la UI queda pospuesta y avisada.*
- [ ] Puedo exportar mis datos en JSON. *(It-7)*
- [ ] Puedo eliminar mi cuenta y todos mis datos tras una confirmación explícita. *(It-7)*

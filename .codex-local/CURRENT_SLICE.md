# Incremento vigente — RELEASE CANDIDATE V30, 04/12/2026

> Consolidación 04/12/2026: el repositorio es reproducible desde un clon limpio (`scripts/Configurar.ps1 -Entorno QA|DEMO`,
> `docs/instalacion/INSTALACION.md`). Fuentes en `scripts/`, estado privado en `.local/`. Sin funcionalidad nueva.
> Publicación en GitHub solo con autorización expresa del PO. Detalle en TRACEABILITY.md.

Solicitud PO: cerrar comprobaciones y detener desarrollo. No regenerar datos, rediseñar, restaurar bases ni stage/commit/push/reset/clean. Trabajo acumulado sobre main preservado. Siguiente paso: aceptación PO, QA física Redmi15C y decisión de CODE FREEZE; no implementar más funcionalidad por iniciativa propia.

Regresión recuperada más reciente: .local/qa/cierre-handoff-regresion-final-3.log, 461 IT (458 pasan,1 falla,2 omitidas). El único fallo pendiente estaba en el ayudante E2E: tras Cargar más, details.open precedía a la visibilidad del popover y sus botones aún ocultos se interpretaban como fin del directorio. Corregida espera de respuesta/render y del fieldset visible, sin retirar aserciones. Reproducción de solo lectura con480 referencias DEMO aprobada. FlujoMunicipalNavegadorIT reforzado con205 referencias adicionales en BD efímera:1/1 pasa (48,782s). Ningún defecto funcional nuevo de producción demostrado; solo arnés/prueba/documentación en este cierre.

Resultados actuales recuperados por clase (no una nueva corrida completa): Java unitarios102/102; IT479 casos,477 pasan/2 omitidos,0fallos/errores en99clases. Las dos omitidas son AndroidEmuladorQaIT y FlujoMovilIT opt-in; no cuentan como QA física. SeguridadCapitulo9IT V30:9/9 reejecutados, revocación por token/otra sesión e IDOR incluidos. Todas las fuentes IT tienen un resultado posterior a su última modificación. No sumar los reruns a los479. Web131/131 y build/tsc recuperados; Flutter63/63 y analyze10informaciones,0errores/advertencias recuperados (salida1 por infos), sin cambios móviles posteriores al APK. Sin repetición completa de suites.

DEMO final:48 comprobaciones API reales repetidas,10 exportaciones de5plantillas; PDF abiertos8/2/3/3/60páginas y DOCX22/4/4/4/6tablas, cabeceras y edición/serialización/reapertura correctas. Resumen legible en página1, detalle conservado como soporte; colectiva7servicios/7placas, consolidado404servicios originales+nuevos. Búsqueda/paginación, aislamiento4/3 y403 cruzados/globales empresariales, siete conductores con futuro propio. Navegador sin capturas nuevas: siete marcadores encuadrados, Solo plan/Solo GPS/Plan y GPS, referencias independientes, aislamiento, Óscar Nogales histórico y preview aprobados. Sin errores JS. No informes/mapas/sellos inventados ni cumplimiento desdeGPS.

Runtime: QA15173/18080 y DEMO15174/18081 UP. Ambos JAR SHA256 257875087684b74762a198de00bab50db511395d14943a96a5e1473de7133e7e; módulos GIS/reportes servidos idénticos, FlywayV1–V30 mismos checksums. Preservación revalidada56tablas originales por base yV30 exacta, QA idéntica (salvo V30 ya existente),9actualizaciones deliberadas de tipo DEMO previamente autorizadas. Sin nuevas mutaciones de preparación; el único simulador DEMO52628 continúa7servicios hasta14:15, sin ciclos. Datos territoriales previos conservados,183092GPS históricos,30/210pasados,actual7,futuros7/49. No repetir semillas.

APK final existente: apps/mobile/build/app/outputs/flutter-apk/app-debug.apk,178947328bytes, SHA256402f1cae4f56edefee365b1cb5ec0b5d32f2d4b6450b3bad860a4cbaa8c507af. Paquete bo.gob.warnes.gamw.gamw_mobile,0.1.0+1,minSDK24,target36,arm64 incluido. Endpoint18080 confirmado dentro del artefacto; código móvil y MainActivity son anteriores a su compilación06:18. Contrato realV30 login/mis-jornadas/ejecución verificado sin registrar INICIO/GPS. No es evidencia de instalación o GPS físico ni APK de distribución institucional firmada.

QA física seleccionada en gamw_qa_local: cuentaqa_a5b,vehículoSYNTHETIC-QA-B,servicio6915d8ec-59c7-56bd-bc8f-b50d408a0d4c,asignación885ce140-9153-5169-afa7-a60732b9efbd; sin eventos/GPS, asignación abierta y contexto elegible consultable. Distinto de7conductores/vehículos del simulador DEMO. Inicio previsto04/12 07:00–11:00Bolivia; el inicio físico tardío queda con hora real (contrato lo permite), sin editar programación ni cerrar legado. Preflight de solo lectura node .local/qa/rc-movil-contrato.mjs antes de usar; no reutilizar trasFIN. Comandos exactos/checklist en docs/qa/QA_FISICA_REDMI_15C_CU13_CU14.md; no se ejecutóADB sobre dispositivo.

Veredicto: candidato técnico preparado para aceptación, condicionado a QA física y aprobación visual/funcional PO antes de CODE FREEZE. Conteo31CU sin elevar estados:10IMPLEMENTED técnico/18PARTIAL/3INSTITUTIONALLY BLOCKED/0NOT IMPLEMENTED. D1/roles-delegación institucional, catálogo de determinaciones/verificaciones, fuente territorial oficial, CU25público/CU31 y KPIs oficiales conservan bloqueos. Ningún CU aceptado por GAMW por estas pruebas. Desarrollo detenido al terminar esta entrega.

---

# Incremento vigente — DEMO territorial municipal (2026-12-04)

Trabajo sobre main conservado, sin staging/commit/push/reset/clean. La solicitud territorial PO es el incremento activo; preservar V29 colectiva, GIS, RBAC, CU-30 y Flutter. No repetir campañas de rediseño ni sembrar QA.

Reparación expresamente autorizada por el PO: «Autorizar restauración de DEMO y carga corregida». Se restauró únicamente gamw_demo_local desde el respaldo anterior y se reaplicó el lote corregido, sin desactivar triggers/constraints. El primer intento transaccional se revirtió; la restauración corregida terminó correctamente. Se detectó V30 concurrente (token_acceso_revocado): se preservaron exactamente su esquema, permisos y fila Flyway; tabla vacía en ambas bases. QA no se restauró. Respaldos protegidos territorial-antes.dump, territorial-lote-rechazado.dump y territorial-pre-restauracion-v30.dump. No repetir esta reparación rutinariamente ni reutilizar la autorización para otro reset.

Verificado persistido: 30 colectivas históricas (2026-11-04..12-03), 210 servicios, 210 INICIO y 210 FIN; actual DEMO-MUN-2026-12-04 con 7; 7 futuras (12-05..11), 49 servicios sin eventos/GPS. Cada padre tiene siete vehículos y siete responsables distintos, 4 Oriente/3 Guapay. Turno ilustrativo 10:15–14:15 Bolivia, no horario oficial. Reservas 3377-LCH/4519-LGT; recursos con legado abierto excluidos sin inventar FIN.

GPS histórico corregido: 183.092, máximo geodésico persistido 15,08 km/h, 0 intervalos >55; 7.522 recepciones con demora >2 min. JS/SQL rechazan discontinuidades antes de insertar. Umbral técnico del fixture, no KPI. Huecos, variación determinista, dos desvíos por calles y seis reasignaciones conservan identidad histórica. Cero GPS/cronología/empresa-período inválidos, cero conflictos de programación y FK sin validar. 35 incidencias, 40 inspecciones sin coordenadas inventadas, 40 reclamos, 15 candidatos sin validar, 20 correctivas/12 respuestas, ninguna determinación/verificación oficial añadida; 42 puntos/14 geocercas ilustrativas válidas.

Preservación: 56 tablas originales por base sin filas previas alteradas sin autorización ni cambios ajenos; V30 suplementaria preservada exacta. Única actualización deliberada: tipo ficticio válido de nueve vehículos DEMO mediante API, demás atributos intactos. Contraseñas y concesiones preservadas. Repetición de seed corregido: 57 tablas con filas y huellas completas idénticas (antes del vivo). Arranque normal no regenera mes, permisos ni credenciales; -Recrear bloqueado; simulación solo explícita.

Geografía cacheada: RPCF2023 pp.41–44/316–319, estudio GAD2025 apartado15.3/mapa8, PTDI identificado indirectamente y OSM/OSRM. Matriz docs/qa/MATRIZ_COBERTURA_TERRITORIAL_DEMO.md: once distritos 1–9,13,14 analizados; cinco con presencia parcial y seis rurales con limitaciones explícitas. Sin polígonos oficiales inventados. Nuevas referencias WAR-C01-TER..07-TER v1; longitudes PostGIS 15,049/48,922/50,277/13,793/45,069/25,539/27,419 km. driving no certifica HGV/transitabilidad física.

Cambios mínimos demostrados: CU-30 mensual admite lectura documental acotada500 (web200) y directorio consolidado compacto; 22/22 pruebas focalizadas backend. Mapa del día conserva el encuadre hasta recibir rutas: antes podía consumirlo vacío y ocultar sectores lejanos. Build web/tsc correcto (aviso chunk>500k). Verificación navegador del encuadre exige siete marcadores dentro del mapa; cuatro capturas exactas en .local/demo/verificacion/territorial (conjunto, Satélite Norte, Óscar Nogales histórico, preview). Sin rediseño.

48 comprobaciones API reales: búsqueda por código/placa/persona, paginación empresarial completa, 4/3 servicios propios, rechazo ajeno403 y reportes globales403, siete cuentas conductor con servicios futuros compatibles con mis-jornadas Flutter. Diez exportaciones de cinco plantillas: PDF abiertos con PDFBox (8/2/3/3/60 páginas), DOCX con POI (22/4/4/4/6 tablas), edición/serialización/reapertura y cabeceras repetidas correctas. Colectiva incluye siete placas; consolidado404 servicios originales+nuevos sin truncar. DEMO/zona verificadas; exportaciones <=1,069s en esta ejecución local. Sin capturas de mapa fabricadas en documentos.

Entornos activos: QA web15173/API18080, DEMO web15174/API18081; mismo JAR y apps/web. PIDs QA53008/41892, DEMO50556/49028 (consultar listeners tras reiniciar). Simulador único PID52628: siete INICIO autenticados, siete vehículos con muestras; pausa y reanudación probadas sin rellenar el hueco, final finito a14:15 sin siguiente jornada. Estado vivo cambia con el reloj; consultar --estado. Detención antes del inicio probada en ensayo previo sin escribir eventos.

Entrega técnica territorial comprobada; pendiente aceptación visual PO y transitabilidad física/adscripción territorial oficial. Bloqueos de catálogos, decisiones humanas, CU-25/CU-31 y QA Android física intactos. No se ejecutó otra regresión general ni otro build Flutter: conserva evidencia anterior web131/131, Flutter63/63 y APK debug; regresión combinada anterior461 (455 pasan,4 fallos,2 omitidas), sin declarar congelación global aprobada.

---

# Incremento vigente — pulido final y CU-30 (2026-12-04)

Continúa main y el trabajo acumulado; V29 operativa e inmutable, sin nuevas migraciones. La solicitud PO de centro de informes PDF/DOCX amplía CU-30 y sustituye límites antiguos del incremento. Sin staging, commit, push, reset ni limpieza de bases.

Implementado: corrección estructural del espacio GIS (mapa flexible, inspector apilado, directorio adaptable y detalles móviles), selector compartido en diálogo flotante accesible con búsqueda/paginación/cancelación, búsqueda colectiva autorizada por código/nombre/empresa/placa/responsable y rango. Inicialización de capas propias con style.load: las rutas ya no esperan la descarga de teselas. A4 recibe responsabilidad histórica en el DTO de su trayectoria, después de validar período/histórico/revocación y corte de recepción.

CU-30: cinco plantillas persistidas y autorizadas (colectiva, servicio, fiscalización, correctivas, consolidado), vista previa y exportación PDFBox/POI desde el mismo modelo; tablas y párrafos Word editables, paginación A4, cabeceras repetidas, gráficos descriptivos y marca DEMO. Sin almacenamiento permanente ni imágenes de mapa inventadas. Límites 31 días/200 servicios/500 actuaciones/5000 filas; ausencia de permiso se expresa como no autorizada. No se añaden cumplimiento, sanciones ni firmas oficiales.

Móvil: controles de ejecución antes del mapa, estado GPS/Internet/cola separado, conectividad observada por Android cada 15 s y al reanudar, cuenta/salida compactas. Cola, GPS nativo y contratos offline preservados. SDK compatible instalado 3.41.8; 63/63 pruebas; análisis 10 informaciones, sin errores/advertencias; APK debug generado. Sin aceptación física.

Verificación web final: 131/131 (37 archivos), TypeScript y build correctos. Regresión amplia backend inicial: 425 casos, 5 fallos/2 errores/2 omitidos; se corrigieron SQL de búsqueda, fixtures de paginación, esquema V29 esperado y recorridos antiguos. Regresión navegador inicial 36 casos/3 fallos; correcciones mapa/reportes/colectiva 10/10. Grupo backend correctivo 55/55; documentos 8/8; mapa propietario/no propietario 8/8 con responsabilidad histórica. Los dos recorridos antiguos se están validando con JWT real y bloqueo institucional de reprogramación ejecutada, sin retirar aserciones.

Pendiente de cierre: resultado del último recorrido legado, reinicio con JAR actual, smoke visual/descargas reales final, actualización de resultados/PID. No declarar congelación aceptada hasta terminar estas comprobaciones. Aceptación visual PO, QA física y bloqueos institucionales se conservan.

---

# Trabajo vigente — CR-JOR-01, entrega técnica 2026-12-04

## Cierre de verificación — 2026-12-04
Creación WEB completa verificada en navegador aislado: período/ruta/versión, dos vehículos y responsables, edición/retiro en borrador, confirmación REST 201, persistencia y retorno al mapa de ocho servicios. Se corrigió el control del acordeón y se incluyó empresa/período en la revisión; sin retirar aserciones de negocio o denegación.

Corrección adicional de integridad: Mapa del día identifica vehículo/persona por la asignación de la última captura GPS (o evento autorizado), no por una reasignación posterior. Tramos y distancia se interrumpen al cambiar la asignación; muestras originales intactas. Monitoreo municipal/empresarial añade responsable al contexto existente. Justificación: A4 no debe consultar un directorio municipal para identificar al responsable de su evidencia. Los listados empresariales ahora aplican ANTES de paginar el mismo alcance histórico/fecha de concesión/revocación que el detalle; sin permisos nuevos ni nueva política.

Pruebas adicionales finales: MapaDiaIT 4/4 + no propietario 4/4, incluida reasignación, responsable empresarial, período distinto, historial no concedido y revocación con JWT vigente. Navegador mapa/monitoreo/colectiva 3/3; alta web ampliada 1/1. Los fixtures unitarios de mapas y el E2E global por fecha se ejecutaron en JVM/clústeres efímeros separados (juntarlos agrega filas ajenas al escenario; no se flexibilizaron sus aserciones). Web focalizada final 4/4 y build; Flutter 48/48 previos + contexto 5/5. Sin QA física.

Runtime final: web 15173 PID 46112 / backend 18080 PID 12960; DEMO web 15174 PID 9224 / backend 18081 PID 19564. Ambos health UP, V29; PostGIS/volumen intactos. Backend actualizado otra vez para la corrección de responsabilidad/alcance. DEMO 03 y 04 terminadas con ocho FIN cada una, sin reabrir servicios; las 17 ejecuciones antiguas sin FIN se conservan. Simulador finito ya finalizado. Para manual QA elegir los grupos por fecha; los conductores actuales de referencia incluyen eflores/ghurtado. Contraseñas en hojas locales, sin cambios. Aceptación visual detallada/QA física y decisiones institucionales pendientes.


## Contexto de ejecución preservado

# Trabajo vigente — CR-JOR-01 y calidad de producto (2026-12-03, sin commit)

Se conserva el trabajo acumulado de Claude/Codex sobre main. La solicitud actual sustituye los antiguos límites CU-29/Slice 4A de los contextos históricos. No staging, commit, push, reset, clean ni cambios de rama.

IMPLEMENTADO: V29 aditiva, padre colectivo y servicios existentes con identidad histórica intacta; alta transaccional multicompañía, bloqueo ordenado de recursos/código y validación de vigencias/horarios. Consulta municipal y denegación empresarial global. Recuentos de ejecución/GPS null sin permiso. Directorio colectivo primario, paginación 25/50/100, asistente con servicios editables y una confirmación; legado individual accesible. Mapa por agrupación persistida, un marcador por vehículo, gaps conservados. Tablero distingue padres/servicios/vehículos. Flutter recibe contexto colectivo solo de servicios propios, sin alterar captura/colas.

RUNTIME: ambos Vite sirven apps/web; hashes de main, router, fuente colectiva, CSS e Inter coinciden. No se confirmó frontend antiguo. Sí había desfase: ambos backends V28 rechazaban el endpoint colectivo de la UI actual. Reiniciados con V29 mediante scripts existentes en 15173/15174/18080/18081. Inter local/OFL; en móvil SIG los filtros secundarios se pliegan y el mapa precede al directorio. Comprobar también un contexto móvil recién abierto.

VERIFICADO: Vitest 124/124 + nuevos 3/3; tsc/build. Regresión previa de navegador 30/30; conjunto ampliado 53: 52 aprobados y un fallo de arranque del Vite del arnés (HTTP/2 por defecto), corregido a HTTP/1.1 y reejecutado 1/1 aprobado. Incluye propietario/no propietario, rollback, multicompañía, JWT revocado, fecha Bolivia/medianoche, legado, reprogramación, mapa, reportes y móvil. Flutter pub get; 48/48 auth/GPS/incidencias; analyze 0 errores/advertencias, 27 informativos. Corregida colisión Path de Flutter/latlong2. Sin QA física ni aceptación visual institucional.

DATOS: respaldos y huellas antes del reinicio. Las 54 tablas previas de QA conservan sus filas; DEMO conserva las previas salvo revision_acceso_qa (revisión interna incrementada por el arranque RBAC). Una nueva cabecera DEMO con ocho servicios/ocho vehículos, dos empresas y rutas OSM/OSRM en caché; preparación repetida devuelve el mismo grupo. Simulador antiguo detenido (17 ejecuciones antiguas abiertas sobre dos vehículos, conservadas); reemplazo finito/candado, sin micro-jornadas ni cierres inventados. Accesos/scripts solo en .local; 7 QA y 7 DEMO autentican; catálogo colectivo denegado a empresas/conductores.

PENDIENTE: aceptación visual PO, QA física Flutter, facultades/catálogos institucionales y CU-25/31. No se declara cierre de 31 CU ni rediseño nuevo por solo importar CSS. Historial preservado debajo, con fechas heredadas de otro agente.

# Corte anterior — Cierre del producto web (2026-12-03, sin commit)

HECHO:
- Contexto unificado: adaptadores `contextoDesdeMonitoreo` / `contextoDesdeMapaDia` en `PanelVehiculoJornada`; usado en Mapa del día, Últimas posiciones, Trayectorias (responsable histórico vía mapa-dia con el mismo permiso), tablero municipal, tablero de empresa y Monitoreo de mi empresa.
- Tableros: métricas municipales y de empresa enlazan a su módulo autorizado; «Jornadas programadas» → planificación (`/jornadas?desde&hasta`, `/empresa/jornadas?periodo`). El destino aplica el filtro y lo muestra con «Quitar filtro» (no se descarta en silencio).
- Administración: resumen del acceso muestra «Operación móvil» para perfiles de asignación sin permisos web; historial sigue bajo demanda.
- UI: encabezado institucional (`EncabezadoPagina`) en reclamos, historial, reportes, bitácora, planificación, programación de empresa, correctivas de empresa, operadores y referencias; sin enlaces «Inicio» redundantes; tabla de planificación compacta con fechas legibles; directorio de solicitudes en correctivas de empresa.

- Navegación: «Inicio» único en la barra superior (todas las vistas salvo /acceso); separador decorativo fuera del nombre accesible.

VERIFICADO: tsc; Vitest 124/124; build; DEMO 1440/390 sin desborde ni errores JS. E2E aislada (`*NavegadorIT` + AutenticacionWebIT): 9/29 pasan. Las 20 restantes fallan en pasos propios de cada flujo por textos/selectores de UI rediseñada en cortes anteriores (p. ej. «Programación histórica <UUID>», «Monitorear posición de jornada», selectores por UUID, «Autenticarse en GAMW» con sesión, validación de rango en reportes); no se debilitaron aserciones.

ESTABILIZACIÓN E2E (2026-12-04): los 20 IT de navegador que fallaban se adaptaron a la UI vigente y pasan individualmente; nueva aceptación MapaDiaNavegadorIT (multijornada, plan vs GPS, responsable histórico, panel → vistas con rango conservado, aislamiento empresa/A4) 1/1.
Causas: navegación (redirección tras ingreso, cierre en menú de cuenta, «Inicio» con separador en el nombre accesible, directorios y expedientes por pestañas, Centro de monitoreo); selectores obsoletos (UUID ya no visibles, selección buscable, redacción institucional, formatos legibles); fixtures (consulta propia del panel, revocación al cerrar sesión, período y PERIODOS_CONSULTAR para incorporar personal); acciones ocultas sin permiso (trayectoria desde monitoreo).
Defectos reales corregidos: reporte sin «Fuente» (CA-30-03); permiso inexistente INSPECCION_CONSULTAR en CampoAntecedente (no se podía relacionar una inspección); revisor sin listado no podía registrar vínculos (se ofrece referencia documentada, el servidor valida); aviso informativo del mapa como role=alert en referencias; fechas de personal en ISO crudo y date inputs inválidos; texto «validacion» sin tilde.
Pruebas solo ajustadas a la UI vigente; aserciones de negocio, seguridad y persistencia conservadas (identidades verificadas por atributos data-*, sin UUID visible).
VERIFICADO: regresión aislada completa `*NavegadorIT` + AutenticacionWebIT = 30/30 (23 clases, 0 fallos; 29 previas + MapaDiaNavegadorIT). tsc limpio; Vitest 124/124 (App.test «falla de red / historial» es sensible al tiempo bajo carga: falló una vez en suite completa y pasó aislado y en la repetición); vite build correcto. Sin cambios de backend de producción ni migraciones; QA/DEMO activos.
PENDIENTE: Flutter (fuera de este corte); QA física; revisión visual manual del PO.

# Corte anterior — Cierre de calidad: contexto, fiscalización, correctivas (2026-12-03, sin commit)

HECHO (sobre lo anterior, sin rehacerlo):
- Panel único `PanelVehiculoJornada` (Mapa del día y Últimas posiciones): identificación (empresa, período, responsable = persona de la ASIGNACIÓN histórica, ruta/versión), operación (programado/registrado, última captura/recepción/precisión, muestras, distancia estimada, longitud planificada, intervalos, incidencias con permiso propio) y acciones (centrar, aislar vehículo, ver sus jornadas del día; enlaces a trayectoria/revisión/expediente/correctivas solo si autorizados). No se muestra supervisor (sin relación histórica jornada-supervisor).
- `mapa-dia` amplía: período, incidencias (null sin CORRECTIVA_CONSULTAR), última recepción y precisión. IT MapaDia 3/3 + no propietario 3/3 (responsable histórico, null ≠ cero).
- Marcadores de camión SVG con placa, color de vehículo, reciente/antiguo, selección, foco accesible y rótulos ocultos a bajo zoom; sin rotación (sin rumbo confiable).
- Fiscalización: entrada = `DirectorioJornadas` (fecha, empresa, ruta, ejecución, GPS, inspección; filtros en URL, prioriza jornadas ya programadas); expediente con cabecera, métricas, línea de tiempo de eventos registrados y pestaña «Resumen». Selector anterior solo si no hay JORNADAS_CONSULTAR.
- Correctivas: entrada = directorio de jornadas con incidencias/acciones; línea de tiempo por acción (incidencia → solicitud → respuestas → verificaciones registradas); incidencias marcadas «No georreferenciada».
- Tablero: métricas enlazadas a la vista filtrada (fiscalización, mapa del día con fecha, correctivas, reclamos) conservando el rango.
- Perfil Conductor: describe el acceso operativo móvil en tarjeta y ficha.

PENDIENTE: pulido visual de reclamos/historial/reportes/operadores/referencias; trayectorias aún con su panel propio; E2E completo; Flutter (hooks; comandos en `.local/demo/PENDIENTES.md`); QA física.

# Trabajo anterior — Espacio SIG del día y corrección de marcadores (2026-12-03, sin commit)

HECHO:
- `GET /api/monitoreo/mapa-dia?fecha&empresaId&periodoId&huecoSegundos` (TRAYECTORIA_JORNADA_CONSULTAR; ejecución solo con MONITOREO_JORNADA_CONSULTAR): jornadas cuya fecha de servicio = inicio programado en America/La_Paz (nocturnas pertenecen al día de inicio), versión HISTÓRICA de ruta, vehículo/conductor, ejecución, resumen GPS (muestras, primera/última, intervalos sin muestras según parámetro técnico 120 s, distancia ESTIMADA por tramos válidos) y tramos reducidos solo para dibujo (≤400 puntos, conserva extremos y bordes de intervalos). Máx. 200 jornadas. IT MapaDia 3/3 + no propietario 3/3.
- Web `/monitoreo/mapa-dia` (pestaña «Mapa del día» del Centro de monitoreo): filtros (fecha, empresa, ruta, ejecución, evidencia), directorio por vehículo con selección múltiple por vehículo y jornada, árbol de capas con conteos (planificadas, trayectorias, muestras, última posición, referencias), comparación plan/GPS/ambos, opacidad, ajustar a lo visible, color estable por vehículo, panel contextual con enlaces a expediente/trayectoria/revisión.
- Marcadores duplicados: causa = jornadas abiertas sin FIN creadas por el simulador DEMO (ciclos cortados por reinicios del backend y dos simuladores simultáneos) y monitoreo que dibuja una marca por JORNADA. Corrección: una marca por vehículo (jornada abierta con captura más reciente) + aviso de inconsistencia; simulador de instancia única con reintentos y FIN garantizado. No se fabricaron FIN históricos: las jornadas abiertas anteriores quedan visibles como inconsistencia.
- Reconciliación DEMO: facultades con id determinista + ON CONFLICT (no se recrean si se revocan).

PENDIENTE (exacto, para retomar sin rehacer):
1. Fiscalización: entrada con directorio filtrable (fecha, empresa, ruta, ejecución) en lugar de selector; expediente con pestañas Resumen/GPS/Inspecciones/Fiscalización/Incidencias con mapa contextual y línea de tiempo.
2. Correctivas: directorio de incidencias y acciones (búsqueda, rango de fechas, empresa) con línea de tiempo incidente → solicitud → respuesta → verificación.
3. Administración: ficha de cuenta compacta y tarjeta del perfil Conductor que explique el acceso móvil.
4. Tablero: métricas que abren la vista filtrada; filtros compartidos mapa/gráficos/tabla.
5. Marcadores con icono de camión y supresión de rótulos a bajo zoom; capa de incidencias georreferenciadas (incidencia_operativa no tiene coordenadas: requiere decisión/cambio de modelo).
6. Rutas/referencias: barra de herramientas unificada y selección en mapa (base existente funciona).
7. Flutter: diseño final + `flutter pub get/analyze/test/build apk --debug` (bloqueado por hooks; comandos en `.local/demo/PENDIENTES.md`).
8. E2E de navegador completo y ajuste de selectores (no reejecutado).
9. Actualizar `docs/ui-ux/ESTANDAR_UI_UX_CIVITRAZA.md` con los patrones SIG/directorio/expediente.

# Trabajo anterior — Paridad funcional QA/DEMO (2026-12-03, sin commit)

- Causa: DEMO arrancaba sin `qa-rbac-local`/`gamw.rbac.qa-habilitado=true` y ambos guardas (Java `ActivacionRbacQa` y SQL `rbac_qa_activo()`) solo reconocían `gamw_qa_local|gamw_v8_clean`; sin RBAC la web cae a la administración anterior y el asistente no puede asignar perfiles.
- Corrección: guard Java + V28 (`rbac_qa_activo()` admite `gamw_demo_local`; sigue exigiendo bandera de sesión, perfil y loopback). `Iniciar-Demo.ps1` arranca con el mismo perfil/bandera que QA, reinicia un backend DEMO sin RBAC y aborta si `/capacidades` no informa RBAC; aplica `demo-rbac.sql` idempotente: 5 perfiles (A1 protegido), asignaciones por ámbito, soporte de los permisos existentes (sin duplicar), facultades del administrador y versión 2 del supervisor con CUENTAS_EMPRESA_APROVISIONAR.
- Datos DEMO conservados (sin recrear BD). Mismo JAR y misma web para QA y DEMO.

# Trabajo anterior — Entrega DEMO, rutas por calles y monitoreo consolidado (2026-12-02/03, sin commit)

- DEMO aislada `gamw_demo_local` (mismo contenedor PostGIS; QA intacta) con backend 18081 (Flyway V1–V27, SIN RBAC QA, permisos explícitos) y web 15174. Comando único idempotente: `.local/demo/Iniciar-Demo.ps1` (`-SinVivo` sin actividad en vivo; `-Recrear` solo para la BD DEMO). Accesos: `.local/demo/ACCESOS_DEMO.md`.
- Dataset (verificado por API): 2 empresas, 25 personas, 23 cuentas, 12 vehículos, 10 rutas/13 versiones por calles (OSRM sobre OSM, `rutas-warnes.json`), 24 puntos de control, 8 geocercas, 130 jornadas (30 días + próximas), 23.122 muestras GPS simuladas (hueco, desvío por calle alternativa, grabación parcial, sincronización tardía, precisión variable), 25 incidencias, 20 inspecciones, 18 reclamos, 12 correctivas (6 respondidas). Sin resultados de fiscalización ni verificaciones (catálogos pendientes). Actividad en vivo por la API real (programar, asignar, INICIO, GPS, FIN).
- Web: ingreso → panel autorizado; «Centro de monitoreo» con pestañas (posiciones, trayectorias, revisión) que conservan la jornada; marcadores con placa seleccionables; pantalla completa; tablero con mapa operativo, serie diaria, «requieren revisión», actividad reciente y atajos (sin tarjetas duplicadas); panel de empresa con últimas posiciones; editor «Trazar por calles» (`VITE_ROUTING_URL`, vista previa, deshacer, longitud); indicador «Entorno de demostración». Backend: `GET /api/empresa/monitoreo/disponible`.
- PENDIENTE: Flutter (hooks bloquean pub get/analyze/test/build), E2E de navegador completo, QA física.

# Trabajo anterior — Cierre SIG, tableros y UX (2026-12-02, sobre 8cb96b1, sin commit)

Estado: IMPLEMENTADO y verificado de forma focalizada; aceptación institucional, QA móvil física y E2E completo pendientes.
- SIG web: `mapConfig` (estilo con fuentes → `VITE_MAP_TILES_URL` raster → fondo neutro con aviso; un `data:` sin fuentes ya no se presenta como mapa base) y `mapaBase.ts` común (escala, atribución, `ResizeObserver`→`resize`, encuadre diferido para pestañas/plegables). QA: OSM `tile.openstreetmap.org` vía `Iniciar-Qa.ps1` (bajo volumen, atribución, sin precarga). Verificado en navegador: 232 teselas HTTP 200, 0 errores.
- Espacios mapa-primero: monitoreo (vehículos, frescura, detalle, ruta histórica, respaldo tabular), trayectoria (jornada reciente con evidencia por defecto, mayor separación observada), revisión GPS (resultado primero, parámetros en sección avanzada, intervalos sin muestras en rojo, sin JSON), rutas (directorio, versiones, longitud aproximada, vértices), referencias (filtros, enfoque, cerradas). Fechas/horas Bolivia, duraciones y coordenadas legibles (`shared/ui/fecha.ts`); tablas sin corte letra a letra y sin desborde a 1440/390 px.
- Tableros: municipal con filtros reales (fechas, empresa, período), métricas compactas, gráfico de una serie y tabla por jornada `GET /api/reportes-servicio/jornadas` (cada fuente solo con su permiso; null ≠ cero; ejecución solo con MONITOREO_JORNADA_CONSULTAR). Empresa: programadas/próximas/sin recursos/reprogramadas, correctivas, personal/vehículos.
- Empresa (propuesta PO, D1 pendiente en producción): V27 `GPS_EMPRESA_CONSULTAR` por período; `/api/empresa/periodos/{id}/monitoreo|trayectorias`, `/api/empresa/jornadas/{id}/trayectoria`; vista `/empresa/monitoreo`. Solo la plantilla QA del supervisor la recibe. CU-09 sigue con actor municipal en código (desajuste documentado, no cambiado).
- Flutter: `flutter_map` 8 + `latlong2`, teselas por `GAMW_MAP_TILES_URL`, atribución, aviso sin conexión y alternancia con la vista vectorial existente. NO verificado: los hooks bloquean `flutter pub get/analyze/test`.
- Datos QA por API real (sin SQL): rutas QA-WAR-CENTRO/NORTE (trazado aproximado, no sobre calles verificadas), 2 puntos de control, 2 geocercas, jornada A4→A5 con 40 muestras, hueco de 3 min y desvío; queda en ejecución.

# Trabajo anterior — Consolidación final de CiviTraza (2026-12-02)

Estado: implementación y verificación focalizada realizadas; aceptación visual/manual y QA física pendientes. No equivale a aceptación institucional ni cierre global de los 31 CU.

- Administración: asistente Persona → Cuenta → Perfil y ámbito → Confirmación; selección empresarial única, vínculo operativo explícito, municipal sin empresa, A2 «Autoridad municipal». A1 continúa protegido y no asignable desde el alta. Se conserva V26: correo, credencial temporal generada por el servidor, entrega manual, primer cambio obligatorio, reemisión y límites del supervisor.
- Sistema visual: tokens #075640 / #0D7965 / #F5F8F7, superficies operativas compartidas, selección buscable/paginada, formularios y estados. Se conserva shell, sidebar, marca y navegación autorizada. Sin capturas ni auditoría visual automatizada.
- Inicio: recuentos reales del reporte autorizado, recursos institucionales y contexto empresarial; sin inferir perfiles del usuario, sin KPI oficiales ni interpretar ausencia de GPS como incumplimiento.
- GIS/GPS: ruta histórica azul discontinua, muestras observadas verde azulado, conectores inferidos grises opcionales, capas, ajuste y leyenda. Selectores legibles en rutas, programación, monitoreo, revisión, fiscalización y correctivas. La revisión técnica conserva parámetros provisionales y respuestas obsoletas canceladas.
- Fiscalización: pestañas de jornada/recursos, GPS, inspecciones y resultado humano; atención empresarial y verificación municipal separadas. Reclamos/puntos críticos e historial/reportes seleccionan antecedentes existentes sin exigir UUID ordinarios. CU-25 permanece sin canal público.
- Corrección funcional de permisos: consulta de rutas/jornadas/referencias no ofrece escritura; el detalle de jornada de un lector no solicita catálogos adicionales. La reprogramación municipal que el servidor prohíbe se retira de esa vista; permanece el espacio empresarial autorizado.
- Flutter: marca/tema/icono CiviTraza, primer acceso con rotación de sesión y bloqueo del trabajo hasta completar contraseña, cierre local antes de esperar red, mapa vectorial interactivo de la versión asignada y muestras locales separadas. Sin teselas oficiales ni cambio de captura Kotlin/SQLite/colas. Configuración local preparada para loopback mediante adb reverse; sin ejecutar ADB, instalación ni QA física.
- API: únicamente se amplía la lectura existente `/api/mis-jornadas` con `contextoOperativo.ruta.geometria`, obtenida de su propia versión histórica. Sin endpoint nuevo, permisos nuevos, migración nueva ni cambios de seed en esta consolidación. V1–V26 conservadas.
- Verificación: 21/21 IT aisladas (aprovisionamiento 11, RBAC no propietario 6, contexto conductor 4); última selección Vitest 40/40 en 11 archivos; tsc y build aprobados. Flutter: selección auth/GPS/app de 42 casos, con el único fallo del doble de cierre corregido y reejecutado; primer acceso final 2/2. Analyze ejecutado: 0 errores/advertencias, 24 informativos de SDK/estilo, salida 1. No se reejecutó la suite completa de navegador; se adaptaron selectores y se verificó sintaxis, sin eliminar aserciones de autorización.
- QA: siete logins reales, lecturas permitidas y denegaciones verificadas por HTTP; ambas empresas aisladas; catorce contextos de conductor con geometría histórica. Backend UP y web 200. Las 55 tablas, incluida Flyway, conservan exactamente sus huellas antes/después; esquema V26. Un reinicio de backend/web, volumen intacto. PID backend 29384, web 50260. Detalles/logs/hoja de acceso solo en `.local/qa/` ignorado.
- Pendientes institucionales: activación/catálogos/delegación de perfiles en producción, discrepancia del actor de CU-09, territorio oficial, resultados/rectificaciones, fotografías/anexos, validación de puntos críticos, canal ciudadano CU-25, indicadores oficiales y bitácora CU-31. La aprobación PO de producto no sustituye aprobación GAMW. No se inicia otro CU ni se generan diagramas de tesis.
- Sin staging, commit, push, reset, clean ni cambio de rama. Se preserva la rama encontrada y el trabajo previo.

## Contexto anterior preservado

# Trabajo vigente — Aprovisionamiento de cuentas y primer acceso (V26, autorizado por el PO, 2026-12-02)

Estado: IMPLEMENTED y VERIFIED técnicamente (IT aislada, pruebas de autenticación, Vitest, tsc y QA HTTP de solo lectura). Cierra el bloqueo D1/PENDING-12 en la parte de alta y activación por decisión del PO. Revisión visual pendiente.

- **V26 (aditiva):**
  - `usuario.correo` normalizado, con índice único y CHECK de formato.
  - `cambio_contrasena_requerido`, `credencial_temporal_emitida_en` y `version_credencial` (revocación de tokens).
  - Tipos de auditoría `CREDENCIAL_REEMITIR` y `CONTRASENA_CAMBIAR`.
  - Tabla inmutable `solicitud_aprovisionamiento_cuenta` para la idempotencia.
  - Permiso por período `CUENTAS_EMPRESA_APROVISIONAR`.
  - Nueva versión de la plantilla «A4 · Supervisor de empresa · QA», con facultad y materialización. Solo existe en QA.
- **Backend:**
  - `POST /api/administracion/identidad/cuentas` (municipal: USUARIOS_GESTIONAR; el perfil se asigna con `GestionarRbacQa.aplicar`, que exige período y vínculo para los perfiles de empresa).
  - `POST /api/empresa/periodos/{p}/cuentas`: personal vinculado y solo perfiles `ASIGNACION` sin permisos.
  - Reemisión en ambos ámbitos, solo con primer acceso pendiente.
  - La contraseña temporal (16 caracteres, SecureRandom) se guarda solo como hash BCrypt y se devuelve una vez.
  - Login por correo o usuario heredado.
  - `FiltroPrimerAcceso` responde 403 `CAMBIO_CONTRASENA_REQUERIDO` salvo en `actual`, `contrasena` y `cierre`.
  - `POST /api/autenticacion/contrasena` rota el token; `cierre` revoca la sesión temporal.
  - Claim `versionCredencial` solo cuando la versión es mayor que 0, para conservar los tokens heredados.
- **Web:**
  - Pantalla de primer acceso.
  - Asistente Persona → Cuenta (correo) → Perfil de acceso → Vínculo → Revisión con «Crear usuario», credencial revelada y botón para copiarla.
  - Reemisión en la ficha de persona y en «Mi personal»; «Crear acceso» de conductor para el supervisor.
  - Estados: Sin cuenta, Primer acceso pendiente, Activa y Suspendida.
- **VERIFIED:**
  - AprovisionamientoCuentasIT 11/11 (5 nuevas).
  - Directorio 11/11, Supervisor 9/9, Incorporación 10/10, RbacQaIT 6/6.
  - Autenticación y JWT 35/35, con el contrato HTTP actualizado a 6 y 4 campos.
  - Vitest 70/70 en 17 archivos; `tsc` sin errores.
  - QA HTTP: A1 `crearCuentas`; A4 `gestionarAccesos` con Conductor; alta municipal por A4 → 403; logins heredados sin cambio exigido.
  - No se ejecutaron E2E, capturas ni build.
- **Pendiente:**
  - La entrega de la credencial temporal es manual: no hay correo saliente.
  - `CrearAccesoPersona` (ruta heredada con contraseña escrita por el administrador) sigue oculta mientras `provision-manual-habilitada=false`.

## Contexto anterior preservado — UX-02.7

# Trabajo vigente — UX-02.7 · «Usuarios y permisos» canónico y rediseño visual (2026-12-02)

Estado: IMPLEMENTED y VERIFIED técnicamente (IT aislada, Vitest, tsc y HTTP en QA). La revisión visual del PO está pendiente; sin aceptación institucional.

- Se retiró la entrada y la ruta `/personal`, así como la vista `/personal` de las capacidades. `PaginaPersonal.tsx`, su prueba y `personal-municipal.css` quedaron como archivos inertes porque el hook bloquea borrar; el PO debe eliminarlos.
- «Usuarios y permisos» tiene dos pestañas, Usuarios y Perfiles de acceso. El directorio, paginado en servidor y basado en personas, usa `GET /api/incorporacion/personal`, ampliado con:
  - Filtro `perfil` (PERMISOS_ADMINISTRAR) y filtro `alcance` (MUNICIPAL o EMPRESA, que exige USUARIOS_, EMPRESAS_CONSULTAR y PERMISOS_ADMINISTRAR).
  - Perfiles vigentes por cuenta, con el nombre de la empresa y sin UUID de período.
  - Acceso con solo USUARIOS_CONSULTAR, limitado a titulares de cuenta.
  - Ámbito Municipal para la cuenta sin perfil por período ni vínculo vigente.
- «Nuevo usuario» guía Persona (búsqueda exacta por documento o alta en línea) → Cuenta → Acceso → Vínculo operativo opcional → Revisión. Reutiliza los endpoints existentes, con idempotencia y reintento por etapa, y no crea una segunda cuenta para quien ya tiene una.
  - Sin provisión habilitada, la cuenta queda «pendiente de activación institucional» y no se crea ningún registro de cuenta. No existe un estado PENDIENTE persistido: requeriría una decisión D1 y una migración.
- Detalle de cuenta: identidad y ámbito de la persona, acceso por módulo (UX-02.6) e historial. Nuevos `sistema.css`, `AvisoFlotante` y `PersonaPaneles`.
- VERIFIED: DirectorioPersonalMunicipalIT 11/11, PersonalEmpresaSupervisorIT 9/9; Vitest 67/67 en 16 archivos; `tsc`; QA HTTP con A1 200 (8 personas, ámbitos municipal 3 / empresa 4) y A4 403. Sin E2E, capturas ni build. `e2e/rbac-qa.test.mjs` se ajustó a la pestaña Usuarios, pero no se ejecutó.
- BLOQUEADO (D1/PENDING-12): provisión y activación de cuentas, y cuentas o perfiles otorgados por la empresa.

## Contexto anterior preservado — UX-02.6

# Trabajo vigente — UX-02.6 · Personal, cuentas y perfiles: experiencia institucional (2026-12-02)

Estado: IMPLEMENTED y VERIFIED técnicamente (IT aislada + Vitest + tsc). Revisión visual del PO pendiente; sin aceptación institucional. No iniciar UX-03.

- Causa del 403 municipal: el jar QA era anterior a V24/V25 (esquema en v23) y no exponía los endpoints de incorporación. Se reempaquetó y reinició QA con los scripts oficiales: Flyway aplicó V24–V25 y A1 obtiene 200. No se agregaron permisos: lo municipal sigue usando PERSONAS_*, EMPRESAS_*, PERIODOS_* y USUARIOS_*; lo empresarial, `PERSONAL_EMPRESA_GESTIONAR` por período.
- Backend: `GET /api/incorporacion/personal` es el directorio global con búsqueda por persona, documento o usuario, filtros por empresa, función y acceso, y páginas de 20. `GET /api/incorporacion/personas/{id}` devuelve la ficha. Exigen PERSONAS_CONSULTAR; las cuentas y su filtro solo aparecen con USUARIOS_CONSULTAR, y empresas y funciones con EMPRESAS_CONSULTAR, o responde 403. La vista `/personal` deriva solo de permisos municipales.
- Web: nueva página «Personal» con directorio, menú de acciones y paneles laterales: ficha, «Vincular a empresa» y asistente «Registrar persona» (datos → empresa y período → función → acceso). El asistente detecta documentos duplicados y no crea cuentas. El detalle de cuenta pasa a cifras, acceso efectivo por módulo y el panel «Ver todos los permisos». Las tarjetas de perfil muestran estado, alcance, módulos y cuentas; el editor marca altas/bajas, permite selección por módulo, resume lo elegido y avisa de cambios sin guardar. Se retira el rótulo QA del catálogo.
- VERIFIED: DirectorioPersonalMunicipalIT 9/9 (3 nuevos); Vitest 63/63 focalizados más 4/4 nuevos; `tsc`; comprobación HTTP en QA (A1 200, A4 403). Sin E2E, capturas ni build. Se ajustó un paso de `e2e/rbac-qa.test.mjs`, ya que «Acceso efectivo» dejó de ser acordeón; no se ejecutó.
- BLOQUEADO (D1/PENDING-12): creación y activación de cuentas (provisión manual deshabilitada) y asignación de perfiles por la empresa.

## Contexto anterior preservado — UX-02.5

# Trabajo vigente — UX-02.5 · Gestión de personal por supervisor de empresa (2026-12-02)

Estado: IMPLEMENTED y VERIFIED técnicamente (IT aisladas + Vitest). Revisión visual del PO pendiente; sin aceptación institucional. No iniciar UX-03.

- Backend: V25 (aditiva) agrega permiso por período `PERSONAL_EMPRESA_GESTIONAR` a concesiones y facultades de delegación, y la concesión usada a `actuacion_incorporacion_personal`. Sin grants/facultades precargados. Endpoints `GET /api/empresa/periodos/{p}/personas?documento=`, `POST .../personal`, `PUT .../personal/{vinculo}`; autorización en servidor por identidad, período vigente, empresa y concesión; propio vínculo denegado.
- Web: «Mi empresa → Mi personal» con directorio, incorporación guiada (documento → existente/nueva → vínculo y función), gestión de vínculo, estado de acceso y usuario, historial. Etiqueta del permiso para el administrador municipal.
- VERIFIED: PersonalEmpresaSupervisorIT 9/9, IncorporacionPersonalIT 10/10 (PostgreSQL aislado); Vitest 60/60 focalizados; `tsc --noEmit`. No se ejecutaron E2E, capturas ni build de producción. QA 15173/18080 requiere reempaquetar y reiniciar el backend para aplicar V25 (no realizado).
- BLOQUEADO (D1/PENDING-12): creación/activación/suspensión de cuentas y asignación de perfiles por la empresa; sin mecanismo seguro de entrega de credenciales.

## Contexto anterior preservado — UX-02.4

# Trabajo vigente — UX-02.4 · Experiencia institucional de administración (2026-12-02)

Estado: VERIFIED técnicamente en QA aislado; revisión visual del PO y aceptación institucional pendientes. Continúa UX-02.3 sin cambios backend/JWT/API/migraciones/seeds. No iniciar UX-03.

- RF-02 / CU-02/03: espacios Cuentas y Perfiles separados; directorio global buscable por persona/usuario, filtro perfil/estado, diez registros por página y detalle dedicado. API sin búsqueda global: cliente consume páginas autorizadas y metadatos con seis consultas concurrentes. No contratos inventados.
- Base/adicional/restricción/efectivo separados sin doble conteo por permiso/período. Concesiones anteriores preservadas y revocables; efectivos del servidor. Múltiples asignaciones y ámbitos/antecedentes intactos. Selección múltiple contextual, revisión/motivo únicos; afectados y versión antes de editar perfiles. Directorio recargado tras confirmación.
- Estándar durable y primitivas compartidas: botones, encabezado, tabla/lista móvil, búsqueda/filtros/selección, estados, notificación, campos y acciones. Diálogo/pestañas accesibles reutilizados. Marca/sidebar preservadas; operadores sin escritura inferida. Indicador de datos sintéticos por configuración y advertencia discreta de aprobación pendiente.
- VERIFIED: frontend 102/102 en 26 archivos y build; 55/55 PostgreSQL/JWT propietario/no propietario, cinco flujos de navegador y reinicio; 2/2 activación. RBAC Chromium repetido al finalizar: 7/7 con retiro múltiple y respuesta PUT confirmada antes de comprobar otro JWT. Siete cuentas QA verificadas por API/navegador; 44 tablas originales con hashes iguales.
- Evidencia ignorada `.local/ui-ux/UX-02.4/`: 15 antes / 24 después, 1440/1024/390, sin desborde/UUID/hash visible/errores JS; Tab/Shift+Tab/Escape y restauración de foco. Documentación: `docs/ui-ux/UX-02.4_ESTANDAR_INSTITUCIONAL.md` y `ESTANDAR_UI_UX_CIVITRAZA.md`.
- Sin migración nueva: Flyway 23, cinco perfiles/versiones, siete asignaciones, 81 grants municipales, 12 de período y 44 facultades conservadas. Sin seed/reset/limpieza Docker. Servicios activos en 15173/18080/55433; accesos en hoja local ignorada.
- D1/PENDING-12, catálogo/delegación/activación institucional, provisión/recuperación y CU-25 anónimo conservan bloqueos. Sin cierre adicional de CU, CI completa, certificación de accesibilidad o móvil físico. Rama/árbol previos preservados; sin staging, commit ni push.

## Contexto anterior preservado — UX-02.3

# Trabajo vigente — UX-02.3 · RBAC funcional exclusivo de QA (2026-12-02)

Estado: VERIFIED técnicamente en QA aislado. Cambio de producto autorizado por PO, **NO aprobación institucional GAMW**. D1/PENDING-12 y aceptación de CU permanecen bloqueados. No iniciar UX-03.

- CU-02/03 / RF-02: V22–V23 agregan roles persistentes/versionados, asignaciones, adicionales, exclusiones prioritarias, vigencia continua por permiso/versionado, revisión optimista, lote transaccional, idempotencia y auditoría por permiso/ámbito/actor/motivo. Se preservan grants explícitos e historia; V1–V21 intactas. Sin catálogo oficial ni privilegios administrativos delegables por HTTP.
- Activación apagada por defecto; exige bandera `gamw.rbac.qa-habilitado=true`, perfil `qa-rbac-local`, HTTP/JDBC loopback y BD QA permitida. No se usa seguridad de desarrollo. Sesión JWT vigente consulta acceso efectivo en cada operación. Roles no se infieren de nombres/cargos; A5 conserva asignación operativa sin dashboard web.
- CU-04/05/06/07 / RF-03/04: capacidad efectiva de escritura explícita; lectura no ofrece gestionar/activar/desactivar. No se agrega funcionalidad operativa ajena al corte.
- Web: marca/sidebar anteriores preservados; propuesta no operativa retirada de pantalla normal, catálogo QA funcional, grupos/búsqueda/multiselección, rol/base/adicional/exclusión/historial separados, lote con diferencias y justificación única; edición compartida muestra afectados. Capacidades autoritativas sustituyen sondeos en QA, con revalidación de navegación/foco y estado técnico sin falsa denegación.
- QA persistente: 5 roles, 5 versiones y 7 asignaciones explícitas (A1–A5/A4b/A5b); plantillas 18/16/24/6/0 permisos base. A1 mantiene sus grants previos como adicionales, no se copian al asignar plantillas. Seed local repetido sin duplicados; 44 tablas originales intactas y 12 facultades QA añadidas (44 total). Contraseñas, empresas, períodos, GPS y antecedentes preservados; respaldo previo local. Sin resets ni borrado de Docker/volúmenes.
- VERIFIED: 55/55 PostgreSQL/JWT (propietario y no propietario), cinco flujos E2E reales, reinicio de dos procesos Java con acceso persistente, 2/2 unitarias de frontera, 43/43 frontend (11 archivos), TypeScript/Vite build. Capturas 1440/1024/390, teclado/diálogo, lectura de operadores, sin desborde/UUID/hash visible/errores JS. No CI completa ni móvil físico.
- Evidencia ignorada: `.local/ui-ux/UX-02.3/`; matriz real + API + BD V22–V23 + pruebas en `docs/ui-ux/UX-02.3_RBAC_QA_FUNCIONAL.md`. Runbook y checklist actualizados; accesos/IDs/secrets exclusivamente en `.local/qa/ACCESOS_QA_LOCAL.md` y configuración ignorada.
- Servicios quedan activos en 15173/18080/55433; PID actual en `.local/qa/backend.pid` y `web.pid`. Rama previa preservada; sin staging, commit, push ni modificación de CI/políticas/catálogos oficiales. CU-25 anónimo sigue ausente/bloqueado; no se expone API privada.

## Contexto anterior preservado — UX-02.2

# Trabajo vigente — UX-02.2 · Administración y RBAC (2026-12-02)

Estado: refinamiento de presentación VERIFIED en el árbol actual; propuesta RBAC NO OPERATIVA / PENDING APPROVAL. No hay aceptación institucional ni cierre adicional de CU.

- Alcance solicitado: CU-02/03 (RF-02) y presentación de CU-04/05/06/07 (RF-03/04), continuando UX-02.1. No se abre otro CU.
- Permisos: vocabulario español de 40 códigos técnicos existentes, agrupación funcional, búsqueda sin acentos, filtros de estado/área de la página cargada, fechas/ámbito e historial; identificadores en detalles. Facultades del servidor y APIs/payloads de concesión/revocación intactos.
- Diseño: Lucide React 1.85.0 local, verde institucional y superficies neutras; diálogos accesibles de revocación/desactivación; operadores con filtros, tarjetas móviles y pestañas responsivas. Sin dashboard ni métricas inventadas.
- RBAC: base por rol + adiciones − exclusiones solo como propuesta documental y panel informativo. Sin roles asignables, grants automáticos, persistencia/evaluación de exclusiones ni nueva delegación. D1/PENDING-12 permanecen bloqueados.
- Límite: registro operativo no expone autorización previa de cada escritura. No se deduce gestión de GET ni se agregan peticiones mutantes de comprobación; controles/formularios existentes siguen sujetos al servidor. Ocultamiento previo por capacidad de escritura requeriría otro contrato autorizado.
- VERIFIED: frontend focalizado 46/46 (9 archivos, 6 pruebas nuevas), TypeScript/Vite build; cuatro E2E aislados (AdministracionCuentasNavegadorIT, PermisosAdministracionNavegadorIT, EmpresasPeriodosNavegadorIT, VehiculosPersonalNavegadorIT) 4/4. Tras ajuste final de foco/historial se repitieron los dos administrativos: 2/2. Selectores y aserciones de seguridad originales conservados.
- Chromium local solo lectura/cancelación: 1440/1024/390 px, sin desborde/UUID/hash visible/errores JS; filtros/vacíos, pestañas/teclado, propuesta no operativa, diálogo Tab/Escape/retorno de foco sin escrituras, 403 para seis cuentas sin administración y 503 simulado sin falsa denegación.
- Evidencia: .local/ui-ux/UX-02.2/ (15 capturas antes, 24 después, 2 interacciones, resultados JSON y logs); ignorada. Documentación y matriz: docs/ui-ux/UX-02.2_ADMINISTRACION_RBAC_PROPUESTA.md. UX-02.1: evidencia y código existentes revisados; no se encontró narrativa de ese corte.
- Sin cambios backend/JWT/migraciones/BD/CI/móvil ni grants persistentes; sin regresión amplia, pruebas móviles o QA física. QA local continúa activo en 15173/18080/55433. Sin staging, commit, push ni cambio de rama; cambios previos preservados.

## Contexto anterior conservado

# Trabajo previo — remediación consolidada del corte V18

Estado: código incorporado; verificación independiente PENDING.
Ningún CU se acepta institucionalmente por esta actualización.
Fuente: DICTAMEN_AUDITORIA_INTEGRAL_GAMW_V18_20261109.md, prioridades 1–5.
Baseline funcional: GAMW_BASELINE_FUNCIONAL_CU01_CU31_v1_0.md.
Única matriz actual de 31 CU: TRACEABILITY.md. RF históricos preservados.

## Correcciones incorporadas

- H-01: SecurityConfiguration conserva stateless, JWT y denyAll. Excepción CSRF
  explícita para solicitudes /api con Authorization Bearer, además del login existente.
  No autentica por presencia del header: el resource server sigue validando el JWT.
  No se desactiva globalmente CSRF ni se habilita autenticación mediante cookies.
  SeguridadDesarrolloLocal conserva perfil, loopback, cabecera y origen permitido;
  su atributo interno de acceso validado distingue la excepción técnica local.
- H-02: AutorizacionModulosOperativos protege los controladores originales por CU:
  empresas, periodos, personas, vehículos, rutas y jornadas. Comprueba concesión
  municipal y cuenta activa en cada petición, con facultades separadas de escritura.
  Usa el patrón resuelto por Spring, no texto arbitrario de URL para decidir permiso.
- H-02/H-05: AutorizacionOperador, PlanificarJornadasOperador y el controlador
  JornadasOperador existente habilitan programación/asignación/reasignación por periodo.
  PLANIFICACION_CONSULTAR, JORNADA_PROGRAMAR y JORNADA_ASIGNAR son concesiones
  independientes de JORNADA_REPROGRAMAR. Empresa derivada en servidor; sin herencia
  de otros periodos ni acceso histórico implícito.
- Los metadatos de rutas activas se consultan para programar solo tras validar el
  permiso del periodo. No se exponen GPS ni edición de rutas compartidas por esa vía.
  Recursos elegibles: vínculos de la empresa/fecha, comprobados nuevamente por
  GestionarJornadas/ReferenciasJornadas al escribir. No se infiere CONDUCTOR como rol.
- H-05: React /empresa/jornadas programa y asigna a la sucesora sin copiar recursos,
  asignaciones ni evidencia del antecedente. SIN_ASIGNACIONES es disponibilidad técnica,
  no un estado institucional. Mis jornadas requiere asignación existente; C1 rechaza
  asignaciones inexistentes/ajenas. Actuación con UUID, actor y concesión transaccionales.
- H-02: requestJson tradicional usa Bearer del proveedor único en memoria, sin cookies,
  localStorage ni header de desarrollo en flujo institucional. Cambio/cierre de cuenta
  cancela peticiones y desmonta vistas anteriores. Acceso local solo con Vite dev,
  loopback y VITE_GAMW_DESARROLLO_LOCAL=true explícito.
- H-08: relacionar detecta destino existente bajo bloqueo. Mismo autor/fundamento
  devuelve historial original; otro fundamento/autor recibe 409 de negocio antes
  del índice único. El advice SQL 409 permanece como defensa.
- H-07: resuelve jornada real de cada antecedente. Nuevos enlaces interjornada
  ambiguos quedan 409/PENDING hasta decisión institucional, no prohibición definitiva.
  Antecedentes cruzados existentes se conservan consultables e inmutables.

## V19 y provisión

- V1–V18 sin modificar. V19__remediacion_autorizacion_operativa.sql nueva, NO aplicada.
  Amplía catálogos de concesión/delegación sin precargas; agrega actuación inmutable
  de programación/asignación, reutilizando relaciones y reglas históricas.
- Permisos municipales: EMPRESAS/PERIODOS/PERSONAS/VEHICULOS/RUTAS con sufijos
  _CONSULTAR/_GESTIONAR; JORNADAS_CONSULTAR/PROGRAMAR/ASIGNAR.
- CLI y PermisosDelegables reconocen las capacidades nuevas. A4 usa otorgar-periodo
  con planificacion-consultar|programar|asignar. No se ejecutó provisión ni se concedió
  permiso alguno; continúan los límites explícitos de delegación y revocación.

## H-04 — decisiones institucionales todavía bloqueadas

- CU-21/23/27: nombres y significado de resultados, fundamento y referencia aprobada.
  Los tres catálogos siguen vacíos hasta provisión controlada. No hay seeds oficiales
  ni provisionales; pruebas provisionales corresponden a verificación aislada posterior.
- CU-28/PENDING-10: criterios de identificación, validación y retiro. Requiere
  gamw.puntos-criticos.validacion-habilitada y referencia-politica; apagado por defecto.
- Fotografías: gamw.evidencias.fotografias-habilitadas y referencia-politica.
  Reclamos además requieren gamw.reclamos.anexos-habilitados y referencia-politica-anexos.
  Deben aprobarse acceso, privacidad, procedencia, retención y rectificación.
- CU-02: habilitar provisión/entrega solo con gamw.administracion.provision-manual-habilitada
  y referencia-provision. Reactivación/cambio de clave, gestión de administradores,
  auto-administración y relink de persona siguen bloqueados; no revivir JWT implícitamente.
- CU-03: catálogo de roles, límites A1 y separación de funciones pendientes.
- A4: escritura de identidades globales compartidas (CU-06/07) o geometrías de rutas sin
  propiedad/alcance definido (CU-09) permanece fuera de la concesión por periodo.
  A1 autorizado mantiene el registro; A4 consulta y asigna recursos elegibles sin reescribirlos.
- CU-14 A4/tardío; estados/plazos CU-22/23; rectificación; justificaciones adicionales
  CU-27; reprogramación de ejecutadas/fiscalizadas; semántica interjornada: PENDING.
  No se crean sanciones, obligaciones contractuales ni estados institucionales.

## Evidencia y límites

- Esta sesión NO ejecutó tests, compilación, builds, análisis, HTTP, SQL, migraciones
  ni servidores. No se afirma reproducción HTTP de H-01 ni cierre verificado de hallazgos.
- Evidencia HISTÓRICA del dictamen: compilación de 143 fuentes; 15/15 pruebas GPS;
  instalación limpia V1–V18, build web y análisis móvil. No prueba estos cambios,
  todos los CU ni upgrade poblado; no sumar esos resultados como evidencia nueva.
- CA-4A-12 física previa VERIFIED; CA-4A-21 PARTIAL. Evidencia 0061 intacta.
  Sin cambios de Flutter/Android, SQLite, GPS físico, backend/dev o bases existentes.
- H-03/H-09/H-10 y verificaciones H-11/12/15/16/17 siguen pendientes según dictamen.
  No se reescriben tests ni se refactoriza por suposición.

## CU-29 — primer corte (baseline bdcd7dd), IMPLEMENTED / NOT VERIFIED

- Backend modules/historial (api, aplicacion, persistencia): búsqueda paginada (50) por periodoId, empresaId,
  rutaId, desde/hasta (fecha de servicio America/La_Paz; rango contradictorio → 400) y detalle con cadena
  de reprogramación, asignaciones históricas y observaciones de inconsistencia. Solo SELECT; sin migraciones.
- Autorización: AutorizacionMunicipal.exigirConsultaHistorialServicio = JORNADAS_CONSULTAR (ya expone esos datos
  en /api/jornadas). No se creó permiso ni política histórica. Matcher GET añadido a SecurityConfiguration.
- Web: /historial-servicio (filtros, vacío, error, detalle, enlaces a trayectoria, revisión GPS, fiscalización
  y correctivas). Los enlaces no confirman existencia de evidencia; cada vista aplica su permiso (FA-03 parcial).
- VERIFIED (agente, PostgreSQL 16.6/PostGIS aislado): HistorialServicioIT 3/3 (autorización/revocación, filtros/vacío/
  400/404, detalle con cadena y asignaciones, solo lectura) y `npm run build` (tsc + vite) correctos.
  No se ejecutó la suite completa ni QA manual de navegador.
- BLOQUEADO (D1): acceso histórico específico, alcance A2/A3 vs A1, existencia/conteo de evidencias, reclamos,
  filtro por ruta en la UI, y acceso de A4 tras fin de periodo. Sin tests ni compilación ejecutados.

## CU-29 cierre técnico + CU-31 (baseline 6622115)

- CU-29: filtros ruta/jornada, estado de evidencia por permiso propio (CON_REGISTROS/SIN_REGISTROS/ACCESO_NO_PERMITIDO/NO_CONSULTADO),
  continuidad entre operadores verificada. Límite: razón social/placa/persona son del maestro vigente (sin snapshot histórico).
- CU-31: modules/bitacora (solo GET). Fuente: actuacion_administrativa, actuacion_planificacion_operador, reprogramacion_autorizada y
  concesiones de provisión local. AutorizacionBitacora exige BITACORA_CONSULTAR (no existe en el catálogo V19): acceso denegado a todos hasta decisión D1.
- VERIFIED (agente, PostgreSQL aislado): HistorialServicioIT 4, BitacoraEventosIT 4, BitacoraAutorizacionIT 1, AutorizacionOperativaV19IT 6; `npm run build` OK.
  Sin suite completa, sin prueba automatizada de UI ni navegador.

## Cadena CU-13 → CU-16 → CU-21 (baseline 17a3d2c)

- Cambio: el expediente de fiscalización (GET /api/fiscalizacion/jornadas/{id}) añade `referencias` de incidencias, acciones
  correctivas y reclamos (directos o por relacion_reclamo) con conteo solo si el actor tiene el permiso propio; si no,
  ACCESO_NO_PERMITIDO. La UI las muestra. INICIO/FIN, GPS e inspecciones ya estaban en el expediente.
- VERIFIED (agente, PostgreSQL/PostGIS aislado, MockMvc+JWT): CadenaOperativaFiscalizacionIT 2/2 (A5 autenticado y aislamiento de cuentas,
  GPS fuera de orden/reintento idempotente/conflicto 409, orden por capturadoEn, [lon,lat], precisión y recepción originales, ruta histórica,
  jornada sin GPS vacía, A3 con/sin permiso, ningún resultado por INICIO/FIN/GPS, categoría inventada/retirada 409, conductor/solo-consulta 403,
  decisión idempotente y sin sustitución, evidencia y decisión inmutables). Regresión: PosicionesGpsIT 6, EventosEjecucionIT 13,
  EjecucionAutenticadaIT 12, ConsultaSeguimientoGpsIT 4, HistorialServicioIT 5, Bitacora* 5, AutorizacionOperativaV19IT 6; `npm run build` OK.
- NO ejecutado: Flutter analyze/tests y cualquier QA en dispositivo (bloqueados por el guard; fuera de la autorización vigente).
  Cola offline durable, reinicio de app, GPS en segundo plano y Android real: sin verificar en este corte (CA-4A-12 previa VERIFIED, CA-4A-21 PARTIAL).
- Pendiente institucional: catálogo oficial de resultados (PENDING-05; sin categorías no se puede emitir), rectificación, evidencias mínimas,
  acceso histórico/A4, reclamos/incidencias como evidencia de fiscalización. Visualización de intervalos sin GPS: solo UI existente, sin prueba nueva.

## Campaña de endurecimiento (baseline 0b94795) — ver docs/qa/QA_TECNICA_GAMW_20261118.md

- H-05: CU-31 salida por lista permitida (ProyeccionAuditoria), motivo libre nunca devuelto. H-04: arnés portable + job CI backend-integration (NO ejecutado en Actions).
- Corregidas pruebas obsoletas/rotas: 12 vitest (opt-in local), IdentidadPostgresIT (19 migraciones, V7→V19 poblada), arnés Playwright.
- VERIFIED: backend 199 (0 fallos, 1 omitida Android), navegador 4/4 (Autenticacion+RegistroPlanificacion), web 64/64 y build.
- BLOQUEADO: Flutter/Android (guard), Actions no ejecutado, QA física, V18→V19 poblada. BITACORA_CONSULTAR sigue sin existir (D1).

## QA Android en emulador bajo demanda (baseline ba9e700) — IMPLEMENTED, NOT EXECUTED

- Workflow android-emulator-qa.yml (solo workflow_dispatch; no altera verify.yml) + .github/scripts/android_emulador_qa.sh +
  qa_emulador/cadena_offline_emulador_test.dart (4 fases, app real, SQLite/KeyStore) + backend AndroidEmuladorQaIT (opt-in gamw.mobile.qa.emulador;
  compila y queda omitido por defecto). Red perdida = adb reverse retirado + Wi-Fi/datos apagados + comprobación explícita desde dispositivo y app.
- Cubre (cuando se ejecute): persistencia offline, reinicio, no envío sin red, FIN local, aislamiento de cuenta B, sincronización idempotente (2 pasadas),
  marcas de captura/recepción y coordenadas [lon,lat] sintéticas. GPS sintético en el almacén local, NO proveedor nativo.
- Artefactos: informe surefire, Maven y logcat sanitizados, capturas. Ninguna ejecución realizada aún: CA-4A-21 permanece PARTIAL.
- PENDING (dispositivo físico): GPS nativo real, batería, segundo plano, restricciones de fabricantes, permisos de ubicación en dispositivo.

## Flujo municipal en navegador + resiliencia de sesión móvil (baseline 26b4fa9)

- FlujoMunicipalNavegadorIT 1/1 (local, Playwright): trayectoria/expediente/historial con permisos separados, hueco GPS, duplicado idempotente, sin veredicto, denegaciones.
- GestorSesion.restaurar tolera copia cifrada ilegible (causa de los errores del emulador NO confirmada); prueba nueva validada solo por CI Flutter.
- No implementado (sin base institucional): categorías PENDING-05, permisos D1, snapshots. Incidencia→correctiva→verificación en navegador: no cubierto (solo IT HTTP).

## E2E correctivo + sesión segura + CI de navegador (baseline 124b0af)

- FlujoMunicipalNavegadorIT ampliada (1/1 local): UI de solicitud/verificación correctiva; REST real de roles, aislamiento de periodo y transiciones inválidas. Planificación sembrada por SQL, respuesta del operador por REST, categoría de verificación SINTÉTICA.
- GestorSesion.restaurar: borrado solo con ilegibilidad criptográfica confirmada; restauración obsoleta no borra; 6 pruebas Flutter (solo CI).
- browser-e2e.yml separado (Playwright + PostGIS efímero). Sin cambios en verify.yml ni emulador. Aceptación institucional y GPS físico: PENDING.

## Auditoría de cobertura 31 CU (baseline 6db0d1e) — docs/qa/MATRIZ_COBERTURA_31_CU.md

- Resultado (criterio estricto: UI bajo JWT + backend verificado): IMPLEMENTED 2 (01, 29), PARTIAL 25, INSTITUTIONALLY BLOCKED 3 (08, 25, 31), NOT IMPLEMENTED 1 (30).
- Siguiente corte recomendado: CU-22 (respuesta A4 por la UI en navegador); luego CU-20 alta de inspección sin fotos; luego CU-26 sin validación oficial.

## Próximo paso y checkpoint controlado

- Usuario verifica compilación/migración en infraestructura NUEVA aislada, sin .env;
  después HTTP Bearer sin CSRF, anónimo/denegado/revocado, A1 por CU, A4 interperiodo,
  programación→sucesora→asignación, idempotencia/concurrencia y relación de reclamos 409.
- No abrir otro CU antes del QA. No aceptación completa ni PR listo por inferencia.
- H-14: Git y revisión exhaustiva de secretos NO ejecutados. Rama/HEAD/working tree
  y secretos actuales PENDING comprobación independiente. No se declara checkpoint listo.
- Futuro staging solo por allowlist revisada de código/configuración/migraciones
  pertinentes V14–V19. Excluir AGENTS.md, .codex-local/**, backend/dev/**, EVIDENCIA*,
  VALIDACION*, SQLite, .env, APK y pruebas físicas. No git add . ni borrar untracked.
- .gitignore intacto. Sin staging, commit, push, merge ni cambio de rama.

## Referencias

ARCHITECTURE.md: diseño; DOMAIN.md: reglas; TRACEABILITY.md: matriz y evidencia.
PROMPTS.md: tareas reutilizables. Historia previa íntegra y separada:
history/estado-pre-remediacion-v18-20261109.md.

## Remediación auditoría estática 2026-11-19 (H-01…H-12) — base 4dd9d75

Commits en feat/gamw-checkpoint-fiscalizacion-20261109: a1c6aac (H-03 V20), 22c9884 (H-01),
dc8b7bb (H-02/H-04), 4fa3182 (H-05), 8d23d59 (H-06), 866502a (H-08/H-07), cbf97d6 (H-09/H-10 y pruebas).
- FIXED verificado localmente: H-01, H-03, H-05 (técnico), H-06 (técnico), H-08, H-09.
- FIXED sin verificación local: H-02, H-04 (el guardián bloquea Flutter; verificar en CI verify.yml / android-emulator-qa.yml).
- BLOCKED: H-07 (política offline de incidencias), H-12 (dispositivo físico). GAP: H-11. RISK: H-10 (apt externo).
- Riesgo nuevo para PO: DELETE sin protección en jornada/asignacion_jornada/ruta_version; rol de app dueño del esquema.
- Próximo paso: revisar CI de cbf97d6 y QA física CU-13 con dispositivo.

## Cierre funcional F1 — CU-04/CU-05 (A1, JWT)
- IMPLEMENTED técnico (matriz §23). Corregido: carga independiente por permiso en PaginaOperadores; 409 al corregir un periodo que dejaría jornadas fuera.
- Pendiente: D1, política de solapamiento y NIT. Siguiente CU sugerido: CU-06/07 (vehículos y personal, A1 bajo JWT), solo con nueva asignación del PO.
- F2 CU-10 (matriz §27): PARTIAL. Flujos verificados con lienzo real; 4 defectos corregidos. Pendiente D1, políticas espaciales y validación en campo.
- CU-30 (matriz §26): PARTIAL. Reporte descriptivo municipal /reportes-servicio; sin indicadores oficiales, exportación ni A2/A4. Conteos 10/18/3/0.
- F3 CU-13/CU-14 (matriz §25): ambos PARTIAL. CU-14 A5 en línea verificado (REST + Flutter en CI); corregidos fecha sugerida y 503. Pendiente: QA física Redmi 15C (docs/qa/QA_FISICA_REDMI_15C_CU13_CU14.md), A4/offline/categorías.
- F1 CU-06/CU-07 (matriz §24): IMPLEMENTED técnico A1 bajo JWT. Corregido: cierre de vínculo vehicular/personal que dejaría fuera jornadas asignadas = 409 (reproducido antes). VehiculosPersonalNavegadorIT 1/1; concurrencia 7/7 (+ no propietaria 7/7); fallo de persistencia 5/5. Pendiente: D1 (A4), catálogo real de tipos, criterio de conducción, cuenta obligatoria.
- Remediación F1 (auditoría 2026-11-19): H1 carrera periodo↔programación corregida (FOR SHARE periodo→empresa al programar/asignar; ConcurrenciaPeriodoJornadaIT + variante no propietaria, reproducida antes de corregir); H2 CA-04-04 con vínculo de personal y CA-04-07/05-07 por inyección (503 + reversión, antes 403 engañoso); H3 mensaje 400 por recurso. Regresión local 107/107.

## Mejora visual de producto v3 — 2026-12-03 (pendiente de aceptación visual del PO)
- IMPLEMENTADO: `shared/ui/civitraza.css` (tokens v1.0, tipografía y layout fluido, sin columna de documento), `PanelDetalle` (maestro-detalle o cajón) e iconos agregar/capas/encuadrar/actualizar. Tema Flutter `lib/app/tema_civitraza.dart`.
- Pantallas reestructuradas:
  - Panel principal: 5 KPI con unidad, recuentos secundarios, cola de revisión y solo las 8 jornadas recientes con la tabla completa bajo demanda. Defecto corregido: «Vehículos en jornada» contaba jornadas; ahora cuenta vehículos distintos e informa aparte las ejecuciones abiertas.
  - /jornadas: directorio con búsqueda, fechas y vigencia en la URL, paginación 25/50/100, alta en panel lateral y detalle adyacente.
  - /monitoreo/mapa-dia: filtros arriba, una fila por vehículo con su responsable histórico, mapa dominante, capas flotantes e inspector a demanda.
  - Fiscalización y correctivas: encabezado, directorio con filas clicables y expediente en página propia con URL.
  - Reclamos y puntos: registro bajo demanda y detalle lateral.
  - Historial: detalle junto a los resultados.
  - Programación de empresa: detalle lateral, sin UUID visibles.
  - Correctivas de empresa: un único directorio (se retiró el selector redundante) con detalle lateral.
  - Monitoreo: rótulo «Vehículos con ejecución abierta».
- Solo tokens y ancho completo, sin reestructurar: login, primer acceso, usuarios y perfiles, empresas, mi empresa, rutas, referencias, trayectorias, revisión GPS, reportes, bitácora y monitoreo de empresa.
- Cobertura completada en el mismo día (2026-12-03):
  - Acceso y primer acceso: panel de marca, validación por campo, barra de requisitos de contraseña.
  - Rutas y referencias: SIG de 3 columnas.
  - Trayectorias: inspector del vehículo y línea temporal de intervalos sin muestras.
  - Revisión GPS: mapa con resumen lateral; textos técnicos sustituidos (PENDING-04, código de permiso).
  - Monitoreo de empresa: patrón SIG con vehículos distintos.
  - Reportes: gráfico descriptivo.
  - Bitácora: detalle lateral; sigue bloqueada (CU-31).
  - Empresas: ficha adyacente.
  - Mi empresa: resumen y accesos autorizados.
  - Matriz de acceso por módulos.
  - Estado por pantalla: `docs/ui-ux/CIVITRAZA_MATRIZ_PANTALLAS.md`.
  - VERIFICADO:
    - tsc limpio; Vitest 124/124 (App.test falló una vez con la suite completa en paralelo; pasa aislado y en la nueva corrida); vite build correcto.
    - Regresión aislada 30/30 (23 clases, 0 fallos).
    - Corregido antes de la corrida final: el CSS ocultaba el NIT con la ficha abierta (EmpresasPeriodosNavegadorIT).
    - Selectores actualizados solo por textos técnicos retirados (desvíos GPS, revisión GPS).
- VERIFICADO:
  - tsc limpio; Vitest 124/124; vite build correcto.
  - Regresión aislada `*NavegadorIT` + AutenticacionWebIT = 30/30 (23 clases, 0 fallos). La primera corrida falló en el flujo correctivo 1b por el selector retirado; se corrigió solo el selector, conservando la aserción de aislamiento por período.
  - QA (15173/18080) y DEMO (15174/18081) siguen activos: Vite sobre la misma fuente, sin cambios de backend ni migraciones.
- PENDIENTE:
  - Aceptación visual del PO a 1440/1024/390.
  - Los comandos Flutter están bloqueados por hooks: falta `flutter analyze/test` y la QA física.
  - Inter no está empaquetada (se usa la fuente del sistema).
  - Siguiente cambio funcional: CR-JOR-01 (jornada colectiva), aún no implementado.

## Verificación final — 2026-12-04
Correcciones posteriores: rango de fecha conserva el extremo no editado; desborde SIG a 1024 corregido con toolbar en rejilla; móvil nuevo con filtros plegados y mapa antes del directorio. Correctivas empresariales como lista móvil, nombres de documentos en vez de UUID. Nuevo navegador colectivo final 1/1 y respuesta empresarial final 1/1. Rollback tardío (falla real al insertar el segundo servicio) 2/2, con propietario/no propietario: no quedan cabecera, primer servicio ni asignación. Web focalizada 4/4 y tsc/build final aprobados; Flutter contexto 5/5 (incluye un caso nuevo, adicional a los 48/48 previos). Analyze anterior: 27 informativos, 0 errores/advertencias. Las reejecuciones fueron focalizadas por fallos/cambios; no se repitió la regresión completa de 30.

DEMO: grupo del 03/12 terminado con ocho FIN; grupo del 04/12 nuevo con ocho servicios/vehículos y captura activa. Un grupo por fecha, sin ciclos automáticos; ventanas de reloj DEMO, no horarios oficiales. Preparación repetida sin duplicados. Simulador PID 51012. 410 clases del jar activo coinciden con el último jar compilado. Dos backends UP, dos Vite activos. Paridad raw de fuentes/router/CSS/Inter, no comparación literal de módulos HMR (sus sellos de tiempo difieren).

Cierre de traspaso (2026-12-04, Claude):
- La regresión completa de Codex (06:29) dio 461 pruebas con 4 fallos; todos eran supuestos de las pruebas E2E con la base llena (paginación de referencias, conteos absolutos del mapa del día, directorio de 25 por página).
- Corregido solo en pruebas y helpers, sin cambios de producto ni debilitar aserciones:
  - `interfaz.mjs`: carga más referencias, espera la carga, cierra el selector con Escape y admite búsqueda.
  - Mapa del día: conteos contra la respuesta del servidor.
  - `jornadas.test`: búsqueda por empresa.
  - Jornadas colectivas: espera registrada antes del clic.
  - Flujo municipal y reportes: buscador del selector.
- VERIFICADO:
  - Última regresión completa (`-Ppostgres-integration verify`): 460/461. Su único fallo (FlujoMunicipalNavegadorIT) se corrigió después y pasa aislado.
  - La regresión completa no se repitió tras esa última corrección.
  - Web 131/131 y build (Codex, 06:17). Flutter 63/63; analyze con 10 avisos solo informativos. APK debug 06:18 apunta a `http://127.0.0.1:18080/api`.
  - Documentos: 5 plantillas con vista previa, PDF y DOCX (DocumentosServicioIT 4/4, no propietario 4/4). Llevan gráficos, sin imagen cartográfica.
  - QA y DEMO usan el mismo jar y la misma fuente, sin reinicio.
- PENDIENTE: QA física en el Redmi 15C, aceptación del PO y una regresión completa final confirmatoria.

Verificación final adicional (2026-12-04): el tablero empresarial recorre todas las páginas autorizadas de servicios y correctivas, deduplica por identidad y no publica subtotales si falla una página. Vitest focalizado 6/6 en tres archivos; TypeScript y build de producción aprobados (advertencia de tamaño de paquete cartográfico). Ambos health UP, web HTTP 200 y Flyway 29 exitoso. Comparación de las 54 tablas previas: QA sin alteraciones; DEMO únicamente revision_acceso_qa, contador interno actualizado por el arranque existente.

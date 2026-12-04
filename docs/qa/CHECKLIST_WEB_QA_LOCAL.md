# Checklist manual WEB — entorno QA local

**RC local V30 — 04/12/2026. Aceptación manual PO pendiente.** Se recuperaron pruebas completas y cerró el único fallo pendiente del arnés; los resultados automatizados no marcan las casillas manuales. Árbol main sin commit/congelación; identificar el artefacto por SHA256 en CURRENT_SLICE y [protocolo Redmi](QA_FISICA_REDMI_15C_CU13_CU14.md). Consultar [runbook](RUNBOOK_QA_LOCAL.md) y hoja privada `.local/qa/ACCESOS_QA_LOCAL.md`.

Datos exclusivamente **SYNTHETIC QA DATA**. A1–A5 designan cuentas de ensayo con permisos técnicos existentes, sin aprobar roles institucionales. URL base: http://127.0.0.1:15173. Para cada prueba registrar resultado y observaciones en la herramienta elegida por el usuario, sin copiar secretos a Git. Navegar con los enlaces internos: recargar pierde la sesión en memoria.

## Sesión y denegaciones transversales — CU-01/02/03

- [ ] Sin sesión, abrir vistas municipales y empresariales: no mostrar registros privados; API 401.
- [ ] Ingresar cada cuenta de la hoja; comprobar identidad, cuenta activa, cierre y nuevo ingreso.
- [ ] Clave incorrecta rechazada; recarga requiere nuevo login; cambiar A1 → A4 no conserva datos municipales.
- [ ] A1 en `/administracion/usuarios`: listado, detalle, permisos, facultades e historia; provisión apagada y cuentas administrativas protegidas. Consultar bloqueos antes de alterar permisos.
- [ ] En una cuenta de prueba elegible, verificar cambio de nombre/desactivación y delegación/revocación dentro de facultades existentes. Conservar al menos una cuenta administrativa operativa. El seed no reactiva ni repone permisos revocados.
- [ ] A2/A3/A4/A5 sin concesión administrativa: `/administracion/usuarios` denegada; enlaces visibles no equivalen a autorización.
- [ ] Toda cuenta en `/bitacora`: denegación esperada, CU-31 bloqueado. No intentar crear el permiso faltante.

## Registro y planificación municipal — A1, CU-04–12

- [ ] `/operadores`: diferenciar empresas A/B, períodos actuales e históricos, personal y vehículos vinculados; altas/correcciones de ensayo con marcador sintético.
- [ ] Revisar filtros, vacíos, campos inválidos y conflictos de vigencia con recursos asignados, sin reescribir historia.
- [ ] `/rutas`: consultar las dos rutas y versiones 1/2; histórica cerrada conserva geometría y vigencia. A4 no obtiene edición municipal.
- [ ] `/referencias`: punto y geocerca de cada ruta; versionado/cierre sin pérdida histórica. Geometrías ficticias, sin afirmar validación en campo.
- [ ] `/jornadas`: revisar período, versión de ruta, fecha/hora La Paz, recursos y asignaciones; identificar antecedente/sucesora.
- [ ] CU-08: anotar bloqueo por fuentes territoriales; no interpretar rutas sintéticas como estructura oficial.

## Consulta municipal — A2/A3 y A1 con concesión, CU-15–21/29/30

- [ ] `/monitoreo`: últimas posiciones de jornadas iniciadas/finalizadas, edad del dato y jornada sin muestras; no presentar una posición antigua como seguimiento en vivo.
- [ ] `/trayectorias`: 20 posiciones en cada jornada con GPS, orden por captura, coordenadas `[lon,lat]`, precisión y recepción diferida; huecos de 22 y 14 minutos. Activar trazos inferidos solo como ayuda visual.
- [ ] `/revision-gps`: integridad, coincidencias y desvíos/detenciones con referencias sintéticas; advertencias de umbrales provisionales y ausencia de causalidad automática.
- [ ] `/fiscalizacion`: revisar INICIO/FIN, GPS, inspecciones y referencias de incidencias/correctivas/reclamos. Jornada sin GPS sigue mostrando ausencia explícita.
- [ ] A3: registrar inspección textual, ubicación y fecha pasada válida. Fotos apagadas; inspección no emite resultado de cumplimiento.
- [ ] Emisión CU-21: catálogo vacío/bloqueo esperado; no inventar categorías ni decisiones.
- [ ] `/historial-servicio`: filtrar empresas, períodos, rutas, fechas y jornada; abrir histórica 2025 con versión 1 y cadena de reprogramación sin copiar evidencias a sucesora.
- [ ] Revisar nombres del maestro vigente como limitación conocida: no son snapshots nominales históricos.
- [ ] `/reportes-servicio`: conteos descriptivos con fuente/alcance; sin indicadores oficiales, exportación ni veredicto automático.
- [ ] A2: consultas permitidas, operaciones de escritura sin permiso denegadas. A3: administración de cuentas y recursos maestros sin permiso de gestión denegada.

## Inspecciones, correctivas y reclamos — A3, CU-14/20–23/26–28

- [ ] `/correctivas`: revisar incidencias atribuibles al conductor/asignación, inspecciones, solicitudes y respuesta de la empresa; no confundir respuesta con verificación municipal.
- [ ] Solicitar una acción desde un antecedente permitido; revisar historial de autor, fechas y descripción. No inventar plazos contractuales.
- [ ] CU-23: verificación bloqueada sin catálogo; no crear resultados ni cambiar la solicitud original.
- [ ] `/reclamos`: revisar seis reclamos institucionales, origen sintético, jornada e historia de observaciones sin valoración.
- [ ] Registrar reclamo textual de ensayo y una revisión humana sin resultado oficial; no habilitar anexos o valoración por suposición.
- [ ] Vincular solo antecedentes de la misma jornada con fundamento verificable; situaciones interjornada pendientes no se fuerzan.
- [ ] Registrar candidato a punto crítico y observación si se desea ensayar CU-28; no hay candidatos iniciales. Validación oficial apagada; no inventar criterio de recurrencia.
- [ ] Comprobar inmutabilidad de antecedentes desde las acciones disponibles; no usar SQL destructivo para provocar errores.

## Empresa — A4 y cuenta de empresa B, CU-11/12/22/24

- [ ] `/empresa/jornadas`: listar solo períodos concedidos, programar/asignar con recursos elegibles; no editar maestros compartidos.
- [ ] Comparar cuenta A/B: jornadas, vehículos y conductores de la otra empresa no son elegibles ni consultables.
- [ ] Período histórico 2025 sin concesión: denegado aunque pertenezca a la misma empresa. `incluye_historico` del período actual no extiende su alcance a otro período.
- [ ] Revisar una reprogramación de jornada futura no ejecutada: nueva jornada enlazada, sin copiar asignaciones/evidencias; ejecutadas/fiscalizadas bloqueadas según reglas actuales.
- [ ] `/empresa/correctivas`: solicitudes pendientes y respuesta ya existente; responder una pendiente y revisar historial, sin verificarla como empresa.
- [ ] Cuenta B no puede abrir una acción de A ni responderla; revisar tanto URL directa como listado.
- [ ] `/operadores`, `/rutas`, `/trayectorias`, `/monitoreo`, `/fiscalizacion`, `/historial-servicio` y administración: sin concesión municipal, acceso privado denegado. No concederlo para ocultar el bloqueo D1.

## Conductor y ciudadanía — A5/A6, CU-13/14/25

- [ ] A5 puede autenticarse en `/acceso`, consultar su identidad y cerrar sesión. No existe dashboard web del conductor; CU-13 y alta de incidencia A5 se difieren a móvil.
- [ ] A5/A5B: vistas administrativas, municipales y empresariales sin concesión denegadas; nunca reutilizar la sesión A4 para conducir.
- [ ] Sin sesión, `/reporte-ciudadano` muestra página inexistente; **CU-25 bloqueado institucionalmente y sin vertical pública**. No exponer APIs privadas ni reutilizar `/reclamos` como formulario ciudadano.
- [ ] Diferenciar CU-26 (recepción institucional autenticada) de CU-25 (reporte público ausente). Política de privacidad/controles públicos pendientes.

## Límites del ensayo

- [ ] Marcar por separado errores reales, denegaciones esperadas y bloqueos institucionales de la matriz de 31 CU.
- [ ] No afirmar prueba de GPS físico, offline SQLite, sincronización móvil, batería ni segundo plano por visualizar fixtures SQL.
- [ ] Al concluir, dejar los servicios activos o usar el script de apagado por decisión del usuario; nunca borrar volúmenes para repetir QA.


## UX-02.3 — administración funcional en QA

- [ ] Con A1, comprobar plantilla protegida, rol de A2/A3, supervisor A4/A4b y conductor A5/A5b. No derivar el rol del nombre ni del cargo.
- [ ] En una cuenta sintética de prueba no protegida, asignar un rol delegable y comprobar sus permisos base con la sesión de esa cuenta ya abierta.
- [ ] Seleccionar varios adicionales y exclusiones; revisar añadidos, retirados y sin cambios, justificar una vez y confirmar. Recargar/login: conservar estado e historial de actor/ámbito/fecha/motivo.
- [ ] Crear un rol personalizado QA y asignarlo; editar con vista previa de todas las cuentas afectadas. Revisión concurrente obsoleta debe dar 409 y requerir otra revisión.
- [ ] Retirar adicional conservando base; excluir base y adicional; retirar exclusión; comprobar efecto inmediato con el mismo JWT. Reiniciar backend con el runbook y verificar persistencia.
- [ ] A1 propio/protegido: sin modificación. Otros actores: URL directa administrativa denegada por servidor. Lote mixto no autorizado: no debe dejar ningún elemento aplicado.
- [ ] A4/A4b: empresa/período propios solamente; otro período, empresa B/A e histórico no autorizado deben denegarse. A5/A5b no reciben dashboard web por rol.
- [ ] A2/A3 con consulta de operadores: sin acciones de crear/editar/activar/desactivar si falta permiso de gestión. API directa debe seguir devolviendo 403.
- [ ] 1440/1024/390 px: búsqueda, grupos, foco, Tab/Shift+Tab/Escape, diálogo, vacío, carga y error de red; no mostrar códigos/UUID ni hashes como información principal.
- [ ] CU-25: confirmar bloqueo del canal anónimo; no usar ni abrir APIs privadas como sustituto público.

La automatización de mutaciones de este corte usa bases efímeras; este checklist es para ejecución manual deliberada y no autoriza borrar/restaurar la base QA.


## Gate de release candidate V30 — 04/12/2026

- [x] Recuperar última corrida completa461IT y corregir su único fallo restante del arnés; FlujoMunicipalNavegadorIT1/1con205referencias adicionales, sin retirar aserciones.
- [x] Recuperar resultados por clase:479IT (477PASS/2SKIP Android),0FAIL/ERROR; unitariosJava102/102. No es nueva corrida completa. SeguridadV30 focalizada9/9.
- [x] Web131/131 y build/tsc; Flutter63/63 y analyze10infos sin errores/advertencias, recuperados sin repetir campañas.
- [x]48comprobacionesAPI: búsqueda, paginación,7vehículos,4/3por empresa, denegaciones403 y contexto móvil futuro.
- [x] GIS real: encuadre7marcadores, Plan/GPS/referencias independientes, aislamiento y responsable histórico; sin nuevas capturas masivas.
- [x]5plantillas/10documentos válidos; PDF8/2/3/3/60páginas, DOCX22/4/4/4/6tablas editables; resumen al inicio y detalle conservado, sin mapas/firma inventados.
- [x] APK existente localizado/hash/paquete/SDK/arm64/API18080 y contratoV30 verificados. ServicioQA aislado seleccionado, sin iniciar ni enviarGPS.
- [x] QA/DEMO UP, mismoJAR y módulos web, V1–V30checksums iguales;56tablas originales por base+V30preservadas; no reset/seed ni alteración de credenciales.
- [ ] PO: aceptar visualmente colectiva histórica01/12, SatéliteNorte, responsable ÓscarNogales y reportes, sin interpretarGPS como cumplimiento.
- [ ] PO: ejecutar [QA física Redmi15C](QA_FISICA_REDMI_15C_CU13_CU14.md) enQA18080 conqa_a5b/SYNTHETIC-QA-B; registrarPASS/FAIL reales deGPS/cola/offline/segundo plano/FIN/incidencia.
- [ ] PO: aprobar candidato y declarar CODE FREEZE. No afirmar liberación institucional, catálogos oficiales o aceptación GAMW.

**Veredicto:** candidato técnico preparado para aceptación; CODE FREEZE condicionado a los gates manuales anteriores. Desarrollo detenido tras esta entrega. Las limitaciones institucionales no se sustituyen por datos sintéticos ni nuevas funcionalidades.

# Inventario técnico — ingeniería inversa GAMW (F8)

Baseline de código congelado: **`19348b7`** (sin cambios en `backend/`, `apps/` ni `.github/` hasta el HEAD de documentación `cb21235`). Fuente: código real; nada se infiere de tecnologías planificadas. Pruebas no reejecutadas: se reutiliza la evidencia de CI de `docs/qa/CODE_FREEZE_READINESS.md`.
Raíz Java: `backend/src/main/java/bo/gob/warnes/gamw/residuos/` (abreviada `…/`). Verificación técnica ≠ aceptación institucional.

Leyenda de estado: **CONFIRMADO** (código + prueba automatizada en CI) · **PARCIAL** (subconjunto verificado) · **BLOQUEO** (decisión institucional) · **NO VERIFICADO** (código sin prueba que lo demuestre).

## 1. Backend — paquetes, servicios, dominio y persistencia

Spring Boot 4.1.2, Java 21 (`backend/pom.xml`): webmvc, validation, security + oauth2-resource-server/jose (JWT), data-jpa (`ddl-auto: validate`), Flyway + PostgreSQL. Arquitectura por módulo `api / aplicacion / dominio / persistencia` (160 clases).

| Módulo (`…/modules/`) | API (controladores) | Aplicación | Dominio | Persistencia |
|---|---|---|---|---|
| `administracion/identidad` | `AutenticacionController`, `ManejadorErroresAutenticacion` | `ServicioAutenticacion`, `LimitadorIntentosAcceso`, `CredencialesInvalidas` | `Usuario`, `RepositorioUsuarios` | `RepositorioUsuariosPostgres` |
| `…/identidad/autorizacion` | — (CLI: `ProvisionarPermisoMunicipal`, `ProvisionarPeriodoOperador`, `ProvisionarDelegacion`) | `AutorizacionMunicipal`, `AutorizacionOperador` | — | JDBC directo |
| `…/identidad/gestion` | `AdministracionIdentidadController`, `ManejadorErroresAdministracion` | `AdministrarIdentidad` | `PermisosDelegables`, `RepositorioAdministracionUsuarios` | `RepositorioAdministracionUsuariosPostgres` |
| `administracion/registrooperativo` | `EmpresasOperadorasController`, `PersonasController`, `VehiculosController`, `VinculosVehiculoEmpresaController`, `ContratosRegistroOperativo`, `ContratosVehiculos` | `GestionarEmpresasOperadoras`, `GestionarPeriodosServicio`, `GestionarPersonas`, `GestionarPersonalEmpresa`, `GestionarVehiculos`, `GestionarVinculosVehiculoEmpresa`, `GestionarCatalogosVehiculares` | `EmpresaOperadora`, `PeriodoServicio`, `PersonaNatural`, `FuncionOperativa`, `VinculoPersonaEmpresa`, `VinculoPersonaFuncion`, `Vehiculo`, `MarcaVehiculo`, `ModeloVehiculo`, `TipoVehiculo`, `VinculoVehiculoEmpresa`, `ReglasRegistroOperativo` | `RepositorioRegistroOperativoPostgres`, `RepositorioVehiculosPostgres` |
| `planificacion/rutas` | `RutasReferenciaController`, `ContratosRuta` | `GestionarRutasReferencia` | `Ruta`, `RutaVersion`, `GeometriaRuta` | `RepositorioRutaPostgis` |
| `planificacion/referencias` | `ReferenciasEspacialesController` | `GestionarReferenciasEspaciales` | `RepositorioReferenciasEspaciales` | `RepositorioReferenciasEspacialesPostgres` |
| `planificacion/jornadas` | `JornadasController`, `JornadasOperadorController`, `MisJornadasController`, `PeriodosPlanificacionController`, `ContratosJornadas` | `GestionarJornadas`, `PlanificarJornadasOperador`, `ReprogramarJornadasOperador`, `ReferenciasJornadas`, `ConsultarMisJornadas` | `Jornada`, `AsignacionJornada`, `JornadaAsignada`, `ContextoOperativoJornada` | `RepositorioJornadasPostgres`, `RepositorioReprogramacionesOperadorPostgres` |
| `ejecucion/jornadas` | `EjecucionJornadasController`, `EjecucionPropiaController` | `RegistrarEventosEjecucion` | `EventoEjecucionJornada`, `TipoEventoEjecucion` | `RepositorioEventosEjecucionPostgres` |
| `ejecucion/gps` | `PosicionesGpsController` | `RegistrarPosicionesGps` | `PosicionGps` | `RepositorioPosicionesGpsPostgres` |
| `monitoreo/posicion` | `MonitoreoController` | `ConsultarMonitoreo` | `RepositorioMonitoreo` | `RepositorioMonitoreoPostgres` |
| `monitoreo/seguimiento` | `TrayectoriasController` | `ConsultarTrayectoriasAutorizadas`, `ConsultarSeguimientoGps` | `RepositorioConsultaGps`, `RepositorioContextoTrayectoria` | `…Postgres` |
| `monitoreo/revision` | `RevisionGpsController` | `RevisarEvidenciaGps` | `RepositorioRevisionGps` | `RepositorioRevisionGpsPostgres` |
| `fiscalizacion` | `FiscalizacionController` | `GestionarFiscalizacion`, `PoliticaEvidenciasCampo` | `RepositorioFiscalizacion` | `RepositorioFiscalizacionPostgres` |
| `correctivas` | `ActuacionesController`, `CorrectivasEmpresaController` | `GestionarActuaciones`, `AtenderCorrectivasEmpresa` | `RepositorioActuaciones` | `RepositorioActuacionesPostgres` |
| `reclamos` | `ReclamosController`, `PuntosCriticosController` | `GestionarReclamos` | `RepositorioReclamos` | `RepositorioReclamosPostgres` |
| `historial` | `HistorialServicioController`, `ReportesServicioController` | `ConsultarHistorialServicio`, `ConsultarReportesServicio` | — | `RepositorioHistorialServicio`, `RepositorioReportesServicio` |
| `bitacora` | `BitacoraController` | `ConsultarBitacora`, `AutorizacionBitacora`, `ProyeccionAuditoria`, `RedactorSensible` | — | `RepositorioBitacora` |
| `…/shared` | `config/HealthController`, `error/ApiExceptionHandler` | `security/*` (ver §2) | — | — |

Nota para el diagrama de clases: varios módulos (monitoreo, fiscalización, correctivas, reclamos, historial) **no tienen entidades de dominio propias**: el dominio es la interfaz del repositorio y los `record` anidados en el servicio de aplicación. No se deben inventar clases de entidad para ellos.

## 2. Autorización real

| Capa | Fuente | Regla |
|---|---|---|
| Cadena HTTP | `…/shared/security/SecurityConfiguration.java` | lista blanca método+ruta `authenticated()`; `/api/technical/health` y `POST /api/autenticacion/login` públicos; `anyRequest().denyAll()`; STATELESS; CSRF solo exceptuado para login y peticiones `/api/` con `Authorization: Bearer`; sin formLogin/basic/logout; 401/403 `problem+json` |
| JWT | `ConfiguracionJwt`, `EmisorTokensJwt`, `ConvertidorJwtUsuario`, `PropiedadesJwt` (perfil `!desarrollo-local & !smoke`) | HMAC con `GAMW_JWT_SECRET`, duración `PT30M` por defecto; el token solo identifica, **no** lleva permisos |
| Módulos maestros | `AutorizacionModulosOperativos.java` (interceptor `/api/**`) | Empresas/Periodos/Personas/Vehículos/Rutas/Jornadas municipales: `<MODULO>_CONSULTAR` (GET) o `_GESTIONAR`; jornadas `JORNADAS_PROGRAMAR`/`JORNADAS_ASIGNAR`; concesión `MUNICIPAL_GAMW` vigente y cuenta activa consultadas **en cada petición**; reprogramación municipal prohibida |
| Fachadas municipales | `…/identidad/autorizacion/AutorizacionMunicipal.java` | `exigir*` por permiso (trayectoria, monitoreo, referencias, inspección, fiscalización, revisión GPS, reclamos, puntos críticos, correctivas, historial) |
| Ámbito empresa/periodo | `AutorizacionOperador.java` | `concesion_periodo_operador`: empresa derivada en servidor, histórico solo con `incluye_historico`, `JORNADA_PROGRAMAR/ASIGNAR/REPROGRAMAR`, `PLANIFICACION_CONSULTAR`, `CORRECTIVA_CONSULTAR/RESPONDER` |
| Ejecución A5 | `RegistrarEventosEjecucion`, `RegistrarPosicionesGps`, `ConsultarMisJornadas` | sin permiso: el JWT debe corresponder a la persona de la `asignacion_jornada` vigente |
| Administración | `AdministrarIdentidad`, `PermisosDelegables` | `USUARIOS_CONSULTAR/GESTIONAR`, `PERMISOS_ADMINISTRAR` + `facultad_delegacion`; sin auto-administración |
| Bitácora | `…/bitacora/aplicacion/AutorizacionBitacora.java` | `BITACORA_CONSULTAR` **fuera del catálogo CHECK** → inalcanzable (BLOQUEO D1) |
| Desarrollo local | `SeguridadDesarrolloLocal.java` (perfil `desarrollo-local`) | loopback, cabecera y origen; **no** es autenticación institucional |

Catálogo de permisos de producción: CHECK de `concesion_permiso`, `concesion_periodo_operador` y `facultad_delegacion` (última redefinición en `V19__remediacion_autorizacion_operativa.sql`). Lista delegable: `PermisosDelegables.java`.

## 3. Endpoints REST

Tipos de petición y respuesta: son `record` anidados en el servicio o en `Contratos*` del mismo módulo; donde el controlador devuelve `ResponseEntity<?>`, la forma está en el servicio citado. Permiso = concesión municipal salvo indicación.

| Controlador (`…/modules/`) | Método y ruta | Actor / permiso | Tipos |
|---|---|---|---|
| `administracion/identidad/api/AutenticacionController` | `POST /api/autenticacion/login` · `GET /api/autenticacion/actual` | público / autenticado | `ServicioAutenticacion` |
| `…/gestion/api/AdministracionIdentidadController` (`/api/administracion/identidad`) | `GET /usuarios`, `/usuarios/{id}`, `/personas?ci`, `/opciones`, `/usuarios/{id}/permisos`, `/usuarios/{id}/actuaciones` · `POST /usuarios` · `PUT /usuarios/{id}` · `PATCH /usuarios/{id}/estado` · `POST /usuarios/{id}/permisos` · `POST /usuarios/{id}/permisos/{concesion}/revocacion` | A1: `USUARIOS_CONSULTAR`, `USUARIOS_GESTIONAR`, `PERMISOS_ADMINISTRAR` + facultad | `NuevaCuenta`, `NombreCuenta`, `EstadoCuenta`, `Otorgar`, `Revocar` |
| `registrooperativo/api/EmpresasOperadorasController` (`/api/empresas-operadoras`) | CRUD sin borrado de `/`, `/{empresaId}`, `/{empresaId}/estado`; `/{empresaId}/periodos[/{periodoId}[/estado]]`; `/{empresaId}/personal[/{vinculoId}]`; `GET /funciones-operativas` | A1: `EMPRESAS_*`, `PERIODOS_*`, `PERSONAS_*` | `ContratosRegistroOperativo` |
| `…/PersonasController` (`/api/personas`) | `POST`, `GET`, `GET/PUT /{personaId}`, `PATCH /{personaId}/estado` | A1: `PERSONAS_*` | ídem |
| `…/VehiculosController` (`/api/vehiculos`) | `POST`, `GET`, `GET/PUT /{vehiculoId}`, `PATCH /{vehiculoId}/estado`, `GET/POST /marcas`, `/modelos`, `/tipos` | A1: `VEHICULOS_*` | `ContratosVehiculos` |
| `…/VinculosVehiculoEmpresaController` | `POST`, `GET`, `PUT /{vinculoId}` en `/api/empresas-operadoras/{empresaId}/vehiculos` | A1: `VEHICULOS_*` | ídem |
| `planificacion/rutas/api/RutasReferenciaController` (`/api/rutas`) | `POST`, `GET`, `GET /{rutaId}`, `GET/POST /{rutaId}/versiones`, `GET /{rutaId}/versiones/{numeroVersion}` | **A1 municipal** `RUTAS_*` (baseline: A4, ver §8) | `ContratosRuta` |
| `planificacion/referencias/api/ReferenciasEspacialesController` | `GET /api/referencias-espaciales`, `GET …/versiones-ruta`, `POST`, `POST /{id}/versiones`, `POST /{id}/cierre` | `REFERENCIA_ESPACIAL_CONSULTAR/GESTIONAR` | `GestionarReferenciasEspaciales.Entrada/Vista/Pagina` |
| `planificacion/jornadas/api/JornadasController` (`/api/jornadas`) | `POST`, `GET`, `GET /{jornadaId}`, `POST/GET /{jornadaId}/asignaciones`, `POST /{jornadaId}/reasignaciones`, `POST /{jornadaId}/reprogramaciones` (denegada) | municipal `JORNADAS_*` | `ContratosJornadas` |
| `…/JornadasOperadorController` (`/api/empresa`) | `GET /jornadas`, `/jornadas/{jornada}`, `/jornadas/{jornada}/recursos`, `/periodos-servicio`, `/periodos/{periodo}/referencias` · `POST /periodos/{periodo}/jornadas`, `/jornadas/{jornada}/asignaciones`, `/reasignaciones`, `/reprogramaciones` | A4 por periodo: `PLANIFICACION_CONSULTAR`, `JORNADA_PROGRAMAR/ASIGNAR/REPROGRAMAR` | `PlanificarJornadasOperador.Programar/Asignar`, `ReprogramarJornadasOperador.Solicitud` |
| `…/MisJornadasController`, `…/PeriodosPlanificacionController` | `GET /api/mis-jornadas` · `GET /api/periodos-servicio` | A5 autenticado / `PERIODOS_CONSULTAR` | `ConsultarMisJornadas` |
| `ejecucion/jornadas/api/EjecucionJornadasController` | `POST /api/jornadas/{id}/ejecucion/inicio`, `/fin` · `GET /api/jornadas/{id}/ejecucion` | A5 por asignación | `RegistrarEventosEjecucion` |
| `…/EjecucionPropiaController` | `GET /api/mis-jornadas/{jornada}/ejecucion` | A5 | ídem |
| `ejecucion/gps/api/PosicionesGpsController` | `POST /api/jornadas/{jornadaId}/ejecucion/posiciones-gps` | A5 por asignación | `RegistrarPosicionesGps` |
| `monitoreo/posicion/api/MonitoreoController` | `GET /api/monitoreo/jornadas` | A3 `MONITOREO_JORNADA_CONSULTAR` | `ConsultarMonitoreo.Vista` |
| `monitoreo/seguimiento/api/TrayectoriasController` | `GET /api/trayectorias/jornadas`, `/{jornadaId}` | A3 `TRAYECTORIA_JORNADA_CONSULTAR` | `ConsultarTrayectoriasAutorizadas.ListaJornadas/Detalle` |
| `monitoreo/revision/api/RevisionGpsController` | `GET /api/revision-gps/jornadas/{jornadaId}/{tipo}` | A3 `GPS_INTEGRIDAD/COINCIDENCIAS/DESVIOS_REVISAR` | `RevisarEvidenciaGps.Resultado` |
| `fiscalizacion/api/FiscalizacionController` (`/api/fiscalizacion/jornadas`) | `GET /`, `/{id}`, `/{id}/gps`, `/{jornada}/evidencias/{archivo}` · `POST /{id}/inspecciones` (JSON y multipart) · `POST /{id}/resultado` | A3 `FISCALIZACION_CONSULTAR`, `INSPECCION_REGISTRAR`, `FISCALIZACION_EMITIR` | `GestionarFiscalizacion.ListaJornadas/Expediente/DecisionEntrada` |
| `correctivas/api/ActuacionesController` | `GET /api/jornadas/{j}/incidencias-propias`, `POST /api/jornadas/{j}/incidencias` · `GET /api/correctivas/jornadas[/{j}]`, `POST …/{j}/acciones`, `POST /api/correctivas/acciones/{a}/verificaciones` | A5 (incidencias) · A3 `CORRECTIVA_CONSULTAR/SOLICITAR/VERIFICAR` | `GestionarActuaciones` |
| `correctivas/api/CorrectivasEmpresaController` (`/api/empresa/correctivas`) | `GET /`, `/{accion}`, `/{accion}/evidencias/{evidencia}` · `POST /{accion}/respuestas` | A4 por periodo `CORRECTIVA_CONSULTAR/RESPONDER` | `NuevaRespuesta` |
| `reclamos/api/ReclamosController` (`/api/reclamos-institucionales`) | `GET /opciones`, `/`, `/{id}`, `/{id}/anexos/{anexo}` · `POST /`, `/{id}/revisiones`, `/{id}/relaciones`, `/{id}/anexos` (multipart) | A3 `RECLAMO_CONSULTAR/REGISTRAR/REVISAR` | `NuevoReclamo`, `NuevaRevision`, `NuevaRelacion` |
| `reclamos/api/PuntosCriticosController` (`/api/puntos-criticos`) | `GET /`, `/{id}` · `POST /`, `/{id}/observaciones`, `/{id}/validacion` | A3 `PUNTO_CRITICO_CONSULTAR/REGISTRAR/VALIDAR` | `NuevoPunto`, `NuevaObservacion`, `ConfirmarPunto` |
| `historial/api/HistorialServicioController` | `GET /api/historial-servicio/jornadas`, `/{jornadaId}` | A1/A2/A3 `JORNADAS_CONSULTAR` + permiso por fuente | `ConsultarHistorialServicio` |
| `historial/api/ReportesServicioController` | `GET /api/reportes-servicio/resumen` | municipal `JORNADAS_CONSULTAR` + permiso por fuente | `ConsultarReportesServicio` |
| `bitacora/api/BitacoraController` | `GET /api/bitacora/eventos`, `/{eventoId}` | `BITACORA_CONSULTAR` (**inalcanzable**) | `ConsultarBitacora` |
| `…/shared/config/HealthController` | `GET /api/technical/health` | público | — |

## 4. Base de datos (Flyway V1–V21, `backend/src/main/resources/db/migration/`)

PostgreSQL 16 + PostGIS (`V2`, imagen de desarrollo `postgis/postgis:16-3.7` en `backend/compose.dev.yml`). PK `id uuid` en 38 de las 46 tablas; las 8 restantes usan otra clave (compuesta o natural), que se debe leer en su migración antes de modelarla. Mínimo privilegio opcional: `db/privilegios/afterMigrate.sql` con `GAMW_ROL_EJECUCION` (INT-04). `clean-disabled: true`.

| Mig. | Tablas creadas (→ FK) | Espacial / restricciones / triggers |
|---|---|---|
| V1 | ninguna (baseline técnico) | — |
| V2–V3 | `ruta`, `ruta_version` → ruta (creadas como `route*`, renombradas en V3) | `geometria geometry(LineString,4326)` + GiST; una versión abierta (único parcial); `route_version_history_guard` |
| V4 | `persona_natural`; `empresa_operadora`; `periodo_servicio` → empresa; `vinculo_persona_empresa` → persona, empresa; `funcion_operativa`; `vinculo_persona_funcion` → vínculo, función | — |
| V5 | `marca_vehiculo`; `modelo_vehiculo` → marca; `tipo_vehiculo`; `vehiculo` → modelo, tipo; `vinculo_vehiculo_empresa` → vehículo, empresa | — |
| V6 | `jornada` → periodo, ruta_version, jornada (antecedente); `asignacion_jornada` → jornada, vínculo vehículo, vínculo persona | una asignación abierta; `jornada_historia_inmutable`, `asignacion_jornada_historia_inmutable` |
| V7 | `evento_ejecucion_jornada` → jornada, asignación | `evento_ejecucion_inmutable` |
| V8 | `usuario` → persona_natural; FK usuario en eventos | — |
| V9 | `posicion_gps` → jornada, asignación, usuario | `geometry(Point,4326)` + GiST; `posicion_gps_inmutable` |
| V10–V11 | `concesion_permiso` → usuario | única vigente por usuario/permiso; `concesion_permiso_historia` (solo revocación); CHECK de catálogo; índice de última captura |
| V12 | `referencia_espacial`; `referencia_espacial_version` → referencia, ruta_version, usuario | `geometry(Geometry,4326)` + GiST; una abierta; inmutable |
| V13 | `catalogo_resultado_fiscalizacion` (**vacío**, PENDING-05); `inspeccion` → jornada, usuario (`Point,4326`); `evidencia_inspeccion`; `fiscalizacion` → jornada, usuario, catálogo; `fiscalizacion_inspeccion` | 4 triggers inmutables + catálogo protegido |
| V14 | `incidencia_operativa`; `accion_correctiva` → jornada, incidencia, inspección, fiscalización; `respuesta_correctiva`; `catalogo_verificacion_correctiva` (PENDING-07); `verificacion_correctiva` | 4 triggers inmutables + catálogo protegido |
| V15 | `concesion_periodo_operador` → usuario, periodo; `respuesta_correctiva_evidencia` | única vigente; historia solo revocación; procedencia de respuesta (CHECK) |
| V16 | `reprogramacion_autorizada` → jornada, usuario, concesión periodo | inmutable; CHECK de permisos de periodo |
| V17 | `facultad_delegacion` → usuario, periodo; `actuacion_administrativa` → usuario | únicas municipal/periodo; historia; auditoría inmutable |
| V18 | `reclamo_institucional` (`Point,4326`); `catalogo_valoracion_reclamo` (vacío); `revision_reclamo`; `relacion_reclamo` → reclamo, jornada, incidencia, acción, inspección; `anexo_reclamo`; `punto_critico` (`Point,4326`); `observacion_punto_critico`; `validacion_punto_critico` | 7 triggers inmutables; vínculos únicos por destino |
| V19 | `actuacion_planificacion_operador` → jornada, asignación, usuario, concesión | redefine CHECK de los 3 catálogos de permisos; inmutable |
| V20 | — | `evento_ejecucion_sin_borrado`, `…_sin_vaciado`, `posicion_gps_sin_vaciado` |
| V21 | — | sin borrado en jornada/asignación/ruta_version; vigencias de ruta sin superposición; FK compuestas evento/posición/incidencia → asignación **de la misma jornada** |

Total: 46 tablas (incluidas `ruta` y `ruta_version`) y 6 columnas geométricas SRID 4326 (ruta, posición, referencia, inspección, reclamo, punto crítico). Principio verificable en el esquema: la historia se conserva mediante triggers que impiden UPDATE/DELETE/TRUNCATE (`IntegridadHistoricaIT`).

## 5. Web (React 19.3, Vite, MapLibre GL 6.17, terra-draw; `apps/web/`)

Rutas: `apps/web/src/app/router.tsx` (lazy + `Suspense`). Cliente: `src/shared/api/http.ts` (`requestJson`; Bearer en memoria, `credentials:'omit'`, sin localStorage/cookies; cabecera de desarrollo solo en modo local). Proxy de Vite `/api` → `BACKEND_PROXY_TARGET` (por defecto `127.0.0.1:8080`). Mapa base: `src/shared/map/mapConfig.ts` (estilo configurado; en producción sin mapa base si no se configura).

| Ruta | Página (`src/modules/…`) | Cliente API | Backend | Mapa |
|---|---|---|---|---|
| `/acceso` | `administracion/identidad/paginas/PaginaAcceso` | `api/autenticacion.ts` | Autenticación | — |
| `/administracion/usuarios` | `…/PaginaAdministracionUsuarios` | `api/administracion.ts` | AdministracionIdentidad | — |
| `/operadores` | `administracion/registro-operativo/paginas/PaginaOperadores` (+ `componentes/SeccionVehiculos`) | `registroOperativo.ts`, `vehiculos.ts` | Empresas, Personas, Vehículos, Vínculos | — |
| `/rutas` | `planificacion/rutas/paginas/PaginaRutasReferencia` | `rutas.ts` | RutasReferencia | `MapaRuta`, `adaptadorMapaRuta` (terra-draw) |
| `/referencias` | `planificacion/referencias/paginas/PaginaReferenciasEspaciales` | `referenciasEspaciales.ts` | ReferenciasEspaciales | `adaptadorReferenciasEspaciales` |
| `/jornadas` | `planificacion/jornadas/paginas/PaginaJornadas` (+ `ejecucion/…/ResumenEjecucion`) | `jornadas.ts`, `ejecucion.ts` | Jornadas municipal, Ejecución | — |
| `/empresa/jornadas` | `…/PaginaReprogramacionEmpresa` | `jornadasEmpresa.ts` | JornadasOperador | — |
| `/monitoreo` | `monitoreo/posicion/paginas/PaginaMonitoreo` | `monitoreo.ts` | Monitoreo | `MapaMonitoreo` |
| `/trayectorias` | `monitoreo/trayectorias/paginas/PaginaTrayectorias` | `trayectorias.ts` | Trayectorias | `MapaTrayectoria`, `adaptadorMapaTrayectoria` |
| `/revision-gps` | `monitoreo/revision/paginas/PaginaRevisionGps` | `revisionGps.ts` | RevisionGps | `MapaRevisionGps` |
| `/fiscalizacion` | `fiscalizacion/paginas/PaginaFiscalizacion` (+ `FormularioInspeccion`, `FormularioDecisionFiscal`) | `fiscalizacion.ts` | Fiscalización | — |
| `/correctivas` | `correctivas/paginas/PaginaCorrectivas` | `actuaciones.ts` | Actuaciones | — |
| `/empresa/correctivas` | `…/PaginaCorrectivasEmpresa` | `correctivasEmpresa.ts` | CorrectivasEmpresa | — |
| `/reclamos` | `reclamos/paginas/PaginaReclamosPuntos` | `reclamos.ts` | Reclamos, PuntosCriticos | `MapaReclamos` |
| `/historial-servicio` | `historial/paginas/PaginaHistorialServicio` | `historialServicio.ts` | HistorialServicio | — |
| `/reportes-servicio` | `…/PaginaReportesServicio` | `reportesServicio.ts` | ReportesServicio | — |
| `/bitacora` | `bitacora/paginas/PaginaBitacora` | `bitacora.ts` | Bitácora (denegada) | — |
| `/` | `app/TechnicalHome` | `shared/api/health.ts` | Health | — |

Sesión: `administracion/identidad/aplicacion/contextoAutenticacion.tsx`, `useAutenticacion.ts`.

## 6. Móvil (Flutter 3.35.4 + Kotlin Android; `apps/mobile/`)

Dependencias (`pubspec.yaml`): `sqflite`, `path`, `flutter_secure_storage`. Alcance real: solo ejecución A5 (CU-13/14); no hay reclamos, inspección ni monitoreo en el móvil.

| Componente | Fuente | Responsabilidad |
|---|---|---|
| Arranque | `lib/main.dart`, `lib/app/gamw_app.dart` | aplicación |
| Sesión | `lib/shared/auth/sesion.dart`, `almacen_sesion_seguro.dart` | login JWT (`/api/autenticacion/*`), token en almacenamiento seguro, modo offline |
| Cliente HTTP | `lib/shared/api/cliente_backend.dart` | Bearer |
| Jornadas asignadas | `ejecucion/jornadas/infraestructura/cliente_ejecucion_autenticada.dart`, `cache_jornadas.dart`, `presentacion/pagina_operacion.dart`, `contexto_jornada_asignada.dart`, `panel_ejecucion_tecnica.dart` | `/api/mis-jornadas`, `/api/mis-jornadas/{j}/ejecucion`, inicio/fin |
| Persistencia local | `ejecucion/jornadas/persistencia/almacen_eventos_sqlite.dart` | SQLite: `evento_ejecucion_local`, `posicion_gps_local`, `captura_gps_local` |
| Cola offline | `ejecucion/jornadas/aplicacion/cola_ejecucion.dart`, `dominio/evento_ejecucion_local.dart` | envío serializado; resultado `sincronizado/conflicto/pendiente/bloqueado`; reintento idempotente por id de cliente |
| GPS (Dart) | `ejecucion/gps/infraestructura/captura_gps_android.dart` (`MethodChannel 'gamw/gps'`), `aplicacion/sincronizar_posiciones_gps.dart`, `transmitir_evidencia_automatica.dart`, `dominio/posicion_gps_local.dart` | inicio/parada de captura; lotes a `…/ejecucion/posiciones-gps` |
| GPS nativo | `android/app/src/main/kotlin/bo/gob/warnes/gamw/gamw_mobile/MainActivity.kt`, `ServicioCapturaGps.kt`; `AndroidManifest.xml` | servicio en primer plano tipo *location*, `LocationManager.GPS_PROVIDER`, escribe en el mismo SQLite; permisos FINE/COARSE, FOREGROUND_SERVICE(_LOCATION), POST_NOTIFICATIONS |
| Incidencias | `ejecucion/incidencias/presentacion/panel_incidencias.dart` | `/api/jornadas/{j}/incidencias[-propias]` (en línea) |
| Desarrollo | `cliente_ejecucion_desarrollo.dart` | solo modo local |

Limitación: el GPS se trata como **evidencia técnica**; la captura nativa real, la batería, el segundo plano y el comportamiento por fabricante **no están verificados** (sin QA física).

## 7. Construcción, despliegue y CI

| Elemento | Fuente | Hecho real |
|---|---|---|
| Backend | `backend/pom.xml`, `mvnw`; `application.yml` | JAR Spring Boot; `server.address` por defecto `127.0.0.1:8080`; BD por `DB_URL/USERNAME/PASSWORD`; JWT por `GAMW_JWT_*`; Flyway con rol propietario separable (`SPRING_FLYWAY_USER`) |
| Perfiles | `@Profile` en `shared/security/*`, `AutenticacionController` | por defecto: JWT; `desarrollo-local`: seguridad local, sin JWT; `smoke`: arranque técnico con todo en denyAll |
| BD de desarrollo | `backend/compose.dev.yml`, `backend/docker/postgres/init/20-gamw-app-role.sh` | PostGIS 16 en `127.0.0.1:5433`; rol de aplicación |
| Web | `apps/web/package.json`, `vite.config.*` | `vite build` → estáticos; proxy solo en desarrollo |
| Móvil | `apps/mobile/pubspec.yaml`, `android/` | APK Android; sin iOS verificado |
| CI | `.github/workflows/verify.yml` (Engineering foundation) | integración PostgreSQL/PostGIS efímera (Flyway V1–V21, ITs explícitos + `*EjecucionNoPropietariaIT`), backend test/package, web test/build, Flutter analyze/test |
| CI | `.github/workflows/browser-e2e.yml` | `*NavegadorIT` + Playwright Chromium con Vite (solo con cambios en `apps/web`, `backend`) |
| CI | `.github/workflows/android-emulator-qa.yml` | emulador Android, GPS sintético (solo con cambios nativos/QA) |

No hay un artefacto de despliegue de producción versionado (sin Dockerfile de aplicación, proxy inverso ni servicio de sistema): el diagrama de despliegue solo puede mostrar los nodos reales (cliente web, dispositivo Android, servidor Spring Boot, PostgreSQL/PostGIS) y marcar la topología de producción como **no definida**.

## 8. Ocho paquetes funcionales × 31 CU × componentes reales

Paquetes y CU según `docs/context/GAMW_BASELINE_FUNCIONAL_CU01_CU31_v1_0.md`; estado según `docs/qa/MATRIZ_COBERTURA_31_CU.md`.

| Paquete | CU | Backend (`…/modules/`) | Web / móvil | Estado |
|---|---|---|---|---|
| 1 Administración institucional | 01 | `administracion/identidad`, `shared/security` | `PaginaAcceso`; `shared/auth/sesion.dart` | CONFIRMADO |
| | 02 | `identidad/gestion/AdministrarIdentidad` | `PaginaAdministracionUsuarios` | PARCIAL (provisión, reactivación y roles: D1/PENDING-12) |
| | 03 | `AdministrarIdentidad`, `PermisosDelegables`, `autorizacion/*` | ídem | PARCIAL (catálogo de roles y delegación: D1/PENDING-12) |
| | 04, 05 | `registrooperativo` (empresas, periodos) | `PaginaOperadores` | CONFIRMADO |
| | 06, 07 | `registrooperativo` (vehículos, personas, vínculos) | `PaginaOperadores`, `SeccionVehiculos` | CONFIRMADO (A4: D1) |
| 2 Planificación territorial y programación | 08 | — | — | BLOQUEO (sin fuentes territoriales) |
| | 09 | `planificacion/rutas` | `PaginaRutasReferencia`, `MapaRuta` | PARCIAL: **discrepancia de actor** (baseline A4, código A1); escritura solo probada en `desarrollo-local` |
| | 10 | `planificacion/referencias` | `PaginaReferenciasEspaciales` | PARCIAL (autoridad y validación en campo) |
| | 11, 12 | `planificacion/jornadas` (`PlanificarJornadasOperador`, `GestionarJornadas`) | `PaginaReprogramacionEmpresa`, `PaginaJornadas` | CONFIRMADO |
| 3 Ejecución operativa | 13 | `ejecucion/jornadas`, `ejecucion/gps`, `MisJornadasController` | `pagina_operacion.dart`, SQLite, cola, `ServicioCapturaGps.kt` | PARCIAL (sin QA física) |
| | 14 | `correctivas/ActuacionesController` (incidencias) | `panel_incidencias.dart` | PARCIAL (offline, A4 y categorías) |
| 4 Monitoreo GPS y trazabilidad | 15 | `monitoreo/posicion` | `PaginaMonitoreo` | PARCIAL (A4: D1) |
| | 16 | `monitoreo/seguimiento` | `PaginaTrayectorias` | PARCIAL (A4: D1) |
| | 17, 18, 19 | `monitoreo/revision/RevisarEvidenciaGps` | `PaginaRevisionGps` | PARCIAL (umbrales provisionales, PENDING-04) |
| 5 Fiscalización | 20 | `fiscalizacion` (`inspeccionar`, `PoliticaEvidenciasCampo`) | `FormularioInspeccion` | PARCIAL (fotos PENDING-09) |
| | 21 | `fiscalizacion` (expediente, `emitir`) | `PaginaFiscalizacion`, `FormularioDecisionFiscal` | PARCIAL (catálogo vacío PENDING-05; dictamen **humano**) |
| 6 Incidencias y acciones correctivas | 22 | `correctivas` (`GestionarActuaciones`, `AtenderCorrectivasEmpresa`) | `PaginaCorrectivas`, `PaginaCorrectivasEmpresa` | CONFIRMADO |
| | 23 | `GestionarActuaciones.verificar` | `PaginaCorrectivas` | PARCIAL (PENDING-07) |
| | 24 | `ReprogramarJornadasOperador` | `PaginaReprogramacionEmpresa` | CONFIRMADO |
| 7 Reclamos y puntos críticos | 25 | — | — | BLOQUEO (política pública) |
| | 26, 27 | `reclamos/ReclamosController`, `GestionarReclamos` | `PaginaReclamosPuntos` | PARCIAL |
| | 28 | `reclamos/PuntosCriticosController` | `PaginaReclamosPuntos`, `MapaReclamos` | PARCIAL (PENDING-10) |
| 8 Historial, reportes e indicadores | 29 | `historial/ConsultarHistorialServicio` | `PaginaHistorialServicio` | CONFIRMADO |
| | 30 | `historial/ConsultarReportesServicio` | `PaginaReportesServicio` | PARCIAL (PENDING-11) |
| | 31 | `bitacora/*` | `PaginaBitacora` | **BLOQUEO** (`BITACORA_CONSULTAR` fuera del catálogo, D1) |

Totales: CONFIRMADO 10 · PARCIAL 18 · BLOQUEO 3.

## 9. Comportamiento no verificado y observaciones (sin cambios de código)

| # | Observación | Fuente | Clasificación |
|---|---|---|---|
| O-1 | `GET /api/jornadas/{id}/ejecucion` no figura en la lista blanca (`/api/jornadas/*` cubre un solo segmento), así que bajo JWT cae en `denyAll`. `ResumenEjecucion` (en `/jornadas`) lo usa | `SecurityConfiguration.java:37`, `EjecucionJornadasController.java:34`, `apps/web/src/modules/ejecucion/jornadas/api/ejecucion.ts:9` | NO VERIFICADO bajo JWT; restrictivo (sin exposición). Se ha de confirmar si es intencional |
| O-2 | La escritura de rutas (CU-09) no tiene prueba bajo JWT; solo `RutasReferenciaIT` en `desarrollo-local` | `backend/src/test/…/planificacion/rutas/api/RutasReferenciaIT.java` | NO VERIFICADO |
| O-3 | Lienzo de mapa, teselas y marcadores WebGL sin aserción | `MapaTrayectoria`, `MapaMonitoreo` | NO VERIFICADO |
| O-4 | Captura GPS nativa real, segundo plano, batería y fabricantes | `ServicioCapturaGps.kt` | NO VERIFICADO (QA física diferida) |
| O-5 | El cambio de nombre de cuenta no es idempotente | `AdministrarIdentidad` | Limitación aceptada |
| O-6 | Topología de producción no versionada | §7 | No definida |

Principios preservados en el código: el GPS es evidencia técnica (`RevisarEvidenciaGps` emite candidatos/«por revisar», nunca un cumplimiento); el resultado lo emite una persona (`FiscalizacionController /resultado`, catálogo humano); la continuidad institucional se garantiza con historia inmutable (V6–V21).

## 10. Índice de evidencia para diagramas UML 2.5 (sin generarlos)

| Diagrama | Fuentes primarias | Secciones |
|---|---|---|
| Componentes | paquetes `…/modules/*/{api,aplicacion,persistencia}`, `shared/security`; `apps/web/src/modules/*`; `apps/mobile/lib/modules/*`, `MethodChannel 'gamw/gps'` | §1, §5, §6, §8 |
| Clases (dominio) | `…/registrooperativo/dominio/*`, `planificacion/rutas/dominio/*`, `planificacion/jornadas/dominio/*`, `ejecucion/*/dominio/*`, `identidad/dominio/Usuario`; servicios de aplicación con sus `record` | §1 (con la nota de módulos sin entidades) |
| Despliegue | `application.yml`, `compose.dev.yml`, `vite.config.*`, `AndroidManifest.xml`, workflows | §7 |
| Base de datos (modelo físico) | `V1–V21` | §4 |
| Secuencia/autorización (si se requiere) | `SecurityConfiguration`, `AutorizacionModulosOperativos`, `AutorizacionMunicipal/Operador` | §2, §3 |
| Trazabilidad CU | baseline funcional, `MATRIZ_COBERTURA_31_CU.md`, este §8 | §8 |

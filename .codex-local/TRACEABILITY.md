## CR-JOR-01 — 2026-12-03 (sin commit)

RF-07/RF-08, CU-11/12: padre colectivo y servicios individuales, V29 aditiva, transacción, recursos/horarios/vigencias y pertenencia histórica. CU-13/14, RF-10/11: IDs, ejecución, GPS/colas intactos; contexto colectivo solo al trabajo propio. CU-15/16, RF-12: GIS por grupo persistido, responsable histórico y marcador único por vehículo. CU-17–19: revisión técnica intacta. CU-20–24: expediente individual conserva referencias, sin decisiones automáticas. CU-26–30: padres, servicios y vehículos distintos sin reinterpretar legado. CU-25/31 y aprobaciones institucionales pendientes.

Evidencia: CR colectivo con propietario (6), no propietario (6), contexto móvil (4); 30 navegador previos; nueva clase navegador hereda seis contratos y añade un flujo. Corrida ampliada 52/53; único fallo del arnés corregido y repetido 1/1. Vitest 124/124 + 3/3; Flutter 48/48, analyze 27 info. V29 aplicada QA/DEMO. Sin cambio de clasificación global de CU. UML futuro: JornadaColectiva 1 → 1..* servicios; cada Jornada legada 0..1 padre; secuencia de alta atómica, componente/repositorio y migración aditiva. No se generan diagramas.

## Estabilización E2E web — 2026-12-04 (sin commit, contexto heredado)

29 E2E de navegador adaptados a la UI vigente + MapaDiaNavegadorIT (CU-15/16/30, aislamiento por empresa y actor A4). Correcciones funcionales: CU-30 fuente visible; CU-27/28 relación de inspecciones (permiso FISCALIZACION_CONSULTAR) y referencia documentada sin listado; CU-07 fechas civiles del personal; CU-10 aviso de mapa no como error. Resultado de la regresión completa en CURRENT_SLICE. Sin cambio de estado de CU.

## Cierre del producto web — 2026-12-03 (sin commit)

CU-15/16 (RF-12): panel de contexto único también en trayectorias, tableros y monitoreo de empresa. CU-30: métricas municipales y de empresa navegables con filtros preservados (planificación, fiscalización, mapa del día, correctivas, reclamos, mi empresa). CU-09/10 (planificación): filtro de fecha/período visible. Sin cambio de estado de CU; sin backend nuevo.

## Cierre de calidad — 2026-12-03 (sin commit)

CU-15/16 (RF-12): panel de contexto con responsable histórico de la asignación y marcadores de vehículo. CU-20/21 (RF-17/18): directorio y expediente con línea de tiempo de eventos registrados. CU-14/22/23 (RF-16/19): directorio y línea de tiempo correctiva. CU-30: métricas navegables. Evidencia: MapaDiaIT 3/3 + no propietario 3/3; Vitest 124/124; tsc; build. Sin cambio de estado de CU.

## Mapa operativo del día — 2026-12-03 (sin commit)

CU-15/16 (RF-12): mapa multijornada por fecha de servicio con versión histórica de ruta, trayectorias y capas independientes; CU-17 (RF-13): intervalos sin muestras y distancia estimada como datos técnicos descriptivos (parámetro provisional, PENDING-04). Monitoreo: una posición por vehículo e inconsistencias de jornadas abiertas expuestas. Evidencia: MapaDiaIT 3/3 y no propietario 3/3 (fecha/huso, versión histórica, huecos, autorización); Vitest 124/124; tsc. Sin cambio de estado de CU.

## Paridad QA/DEMO — 2026-12-03 (sin commit)

CU-02/03 (RF-02): RBAC configurable, perfiles, herencia, adicionales/exclusiones, lotes, asistente de alta y aprovisionamiento V26 vigentes también en DEMO (V28 + arranque). Evidencia: RbacQaIT 6/6, RbacQaEjecucionNoPropietariaIT 6/6, RbacDeshabilitadoIT 1/1, AprovisionamientoCuentasIT 11/11, PersonalEmpresaSupervisorIT 9/9, TableroOperativoIT 3/3; API QA/DEMO: RBAC activo, alta disponible, supervisor con perfil Conductor y 403 en vistas municipales; navegador DEMO: directorio, perfiles y asistente sin errores. Sin cambio de estado de CU.

## Entrega DEMO — 2026-12-03 (sin commit)

CU-09/10 (RF-06): rutas DEMO por calles (OSRM/OSM, ODbL) y editor con trazado por calles; versionado intacto; CU-09 mantiene actor municipal. CU-11–13/15–19 (RF-07–15): jornadas, ejecución y GPS DEMO coherentes por asignación/versión; Centro de monitoreo consolidado. CU-14/20/22/26/27: incidencias, inspecciones, correctivas/respuestas y reclamos DEMO enlazados a jornadas. CU-21/23/27 emisión sigue bloqueada (catálogos). CU-30: tablero con mapa, serie diaria y revisión priorizada (descriptivo). V27 GPS empresarial: explícito por período (en DEMO concedido con motivo documentado; D1 pendiente en producción). Evidencia: IT TableroOperativo 3/3, ReportesServicio 6/6, Aprovisionamiento 11/11, RbacQa 6/6, PersonalEmpresaSupervisor 9/9, ConsultaSeguimientoGps 4/4; Vitest 124/124; tsc; build; verificación API y navegador DEMO (teselas 200, 0 errores JS, aislamiento supervisor/conductor/autoridad). Sin E2E completo, Flutter ni QA física. Estados CU sin cambio: 10/18/3.

## Cierre SIG, tableros y UX — 2026-12-02 (sin commit)

RF-06/CU-09–10: cartografía real configurable y espacios de rutas/referencias; CU-09 conserva actor municipal (desajuste con baseline A4 documentado). RF-12–15/CU-15–19: monitoreo y trayectoria con mapa base, encuadre y redimensionado; revisión con intervalos sin muestras señalados y parámetros provisionales en sección avanzada (PENDING-04 intacto). CU-15/16 A4: V27 `GPS_EMPRESA_CONSULTAR` por período, solo plantilla QA; producción sigue D1. RF-24/CU-30: tabla operativa descriptiva por jornada con permiso por fuente (sin KPI oficiales, PENDING-11). CU-13 móvil: `flutter_map` implementado, no compilado (hooks). Evidencia: IT TableroOperativo 3/3, ReportesServicio 6/6, Aprovisionamiento 11/11, RbacQa 6/6, PersonalEmpresaSupervisor 9/9, DirectorioPersonalMunicipal 11/11, ConsultaSeguimientoGps 4/4; Vitest 124/124; tsc y build web; navegador QA: 232 teselas OSM 200, 0 errores JS, sin desborde 1440/390. E2E de navegador no reejecutado (algunos textos visibles cambiaron). Estados de CU sin cambios: 10 VERIFIED técnico / 18 PARTIAL / 3 BLOCKED.

## Consolidación final de producto — 2026-12-02

Cambio PO sobre el árbol vigente, sin cierre institucional adicional. CU-02/03 y RF-02: alta de cuatro pasos y primer acceso Flutter consumen V26; A1 protegido y concesiones efectivas del servidor conservados. CU-04–07: se reutiliza personal/recursos y provisión empresarial previamente autorizados. CU-09–12 / RF-06–07: selección legible y escritura visible solo por capacidad explícita; no cambia el actor institucional de CU-09 ni se habilita reprogramación municipal prohibida por V19.

CU-13 / RF-08–11: `ContextoOperativoJornada.RutaReferencia.geometria` añade el GeoJSON de la versión asignada a la lectura propia, sin ampliar acceso. Flutter lo conserva en la caché existente y dibuja referencia/muestras locales separadas; primer acceso restringido y rotación de token verificados. GPS nativo, captura, colas, idempotencia y evidencia histórica sin cambios. CU-16–19: capas/leyenda/selección contextual y revisión provisional; no se crea cálculo oficial de cobertura ni dictamen automático. CU-20–23: expediente por pestañas y atención/verificación separadas, catálogos y políticas pendientes intactos. CU-26–30 / RF-21–24: antecedentes buscables, historial y recuentos descriptivos existentes; CU-25/31 siguen bloqueados.

Evidencia actual: 21 IT PostgreSQL/JWT aisladas aprobadas; última selección frontend 40/40, TypeScript/build aprobados; selección Flutter auth/GPS/app de 42 casos cubierta con reejecución del doble corregido y primer acceso 2/2 final. Analyze: 24 informativos, ningún error/advertencia (salida 1). HTTP QA de siete cuentas e aislamiento A4/A4b; 55 tablas idénticas antes/después del reinicio. Sin navegador E2E reejecutado, capturas, certificación WCAG ni dispositivo físico: esas garantías no se declaran verificadas en este corte.

Impacto para documentación/UML posterior: proyección de lectura de ruta asignada, secuencia de primer acceso/cambio de token, selección contextual de antecedentes, componentes compartidos y organización de expedientes. Sin entidades/migraciones nuevas en esta consolidación. Estándar: `docs/ui-ux/ESTANDAR_UI_UX_CIVITRAZA.md`; operación: `docs/qa/RUNBOOK_QA_LOCAL.md`; detalles locales ignorados en `.local/qa/consolidacion-*`. Se preservan las evidencias históricas anteriores.

# Trazabilidad vigente — corte V18 y remediación V19 en código

## V26 — Aprovisionamiento de cuentas y primer acceso (2026-12-02, autorizado por el PO)

| Alcance | RF / CU | Resultado observado | Verificación | Estado/límite |
|---|---|---|---|---|
| Alta municipal | RF-02 / CU-02/03 | Correo único normalizado como usuario; contraseña temporal aleatoria (solo hash) revelada una vez; perfil por RBAC; empresa ⇒ período y vínculo; transacción idempotente y auditada | AprovisionamientoCuentasIT (alta, reintento, duplicados, perfil de empresa) | IMPLEMENTED/VERIFIED técnico |
| Primer acceso | RF-01 | La API queda bloqueada hasta cambiar la contraseña; política de 12 caracteres a 72 bytes con confirmación; rotación y revocación de tokens por versión; reemisión que invalida la anterior | IT + ContratoHttp/JWT 35/35 + Vitest PaginaPrimerAcceso | Entrega de la credencial: manual (sin correo saliente) |
| Supervisor | RF-03 / CU-07 | `CUENTAS_EMPRESA_APROVISIONAR` por período en la plantilla Supervisor; solo personal vinculado y perfil operativo; deniega perfil municipal, otra empresa u otro período, alta municipal y lotes RBAC | IT supervisor + QA HTTP A4 | Aislamiento verificado en servidor |
| Compatibilidad | — | Cuentas y tokens heredados sin cambios (versión 0, sin cambio exigido) | IT heredadas + QA qa_a1/a4/a5 | — |

## UX-02.7 — «Usuarios y permisos» canónico (2026-12-02)

| Alcance | RF / CU | Resultado observado | Verificación | Estado/límite |
|---|---|---|---|---|
| Directorio único de usuarios | RF-02 / CU-02/03 | Persona, usuario, perfil, ámbito y estado de cuenta; filtros por perfil, empresa, ámbito y cuenta en servidor; el municipal se muestra como «Municipal»; sin ruta `/personal` | DirectorioPersonalMunicipalIT 11/11; Vitest 67/67; QA A1 200 / A4 403 | IMPLEMENTED/VERIFIED técnico; CU PARTIAL |
| Alta guiada | RF-02/03 / CU-02/07 | Persona → cuenta → perfil → vínculo opcional → revisión, sin duplicar personas ni cuentas; el usuario municipal no requiere empresa | Vitest (persona existente con cuenta, provisión ausente) | La cuenta solo se crea con provisión habilitada (D1/PENDING-12) |
| Supervisor | RF-03 / CU-07 | Sin cambios: «Mi empresa → Mi personal»; directorio municipal denegado | PersonalEmpresaSupervisorIT 9/9 | Aislamiento por empresa y período en servidor |

## UX-02.6 — Personal, cuentas y perfiles (2026-12-02)

| Alcance | RF / CU | Resultado observado | Verificación | Estado/límite |
|---|---|---|---|---|
| Personal municipal global | RF-03 / CU-07 | Directorio y ficha globales (PERSONAS_CONSULTAR); cuentas solo con USUARIOS_CONSULTAR y vínculos con EMPRESAS_CONSULTAR; registro sin duplicar documentos y vínculo con empresa, período y función mediante endpoints auditados existentes; empresa denegada | DirectorioPersonalMunicipalIT 9/9; 4 Vitest nuevos; QA HTTP A1 200 / A4 403 | IMPLEMENTED/VERIFIED técnico; CU-07 PARTIAL |
| Cuenta y perfiles | RF-02 / CU-02/03 | Resumen de acceso por módulo, catálogo completo en panel con búsqueda, tarjetas de perfil con estado, alcance y cuentas, editor con altas/bajas y cambios sin guardar | Vitest 63/63 focalizados, `tsc` | Semántica RBAC intacta; E2E ajustado pero no ejecutado |
| Provisión de cuentas | RF-02 | Sin cambios: deshabilitada; la interfaz lo indica y conserva el registro y la asociación | — | D1/PENDING-12 |

## UX-02.5 — Personal y cuentas: municipal y supervisor de empresa (2026-12-02)

| Alcance | RF / CU | Resultado observado | Verificación | Estado/límite |
|---|---|---|---|---|
| Personal propio de la empresa | RF-03 / CU-07 | V25: permiso por período `PERSONAL_EMPRESA_GESTIONAR` (default-deny, sin grants); búsqueda por documento completo, alta+incorporación atómica e idempotente, cierre de vínculo; período/empresa/concesión verificados en servidor; propio vínculo, otra empresa/período y superficies municipales denegados; auditoría con concesión | PersonalEmpresaSupervisorIT 9/9 (3 nuevos + 6 RBAC heredados) e IncorporacionPersonalIT 10/10 en PostgreSQL aislado; 4 Vitest nuevos, 60/60 focalizados, `tsc` | IMPLEMENTED/VERIFIED técnico QA; CU-07 sigue PARTIAL; sin aceptación GAMW |
| Cuentas del personal | RF-02 / CU-02/03 | Empresa ve estado (sin cuenta/activo/suspendido) y usuario de su personal; municipal conserva «Ver cuenta» y gestión vía RBAC/facultades existentes | Incluido en las pruebas anteriores | Creación/activación/suspensión de cuentas y perfiles por la empresa NO delegados (D1/PENDING-12) |

## UX-02.4 — Estándar institucional de presentación (2026-12-02)

| Alcance | RF / CU | Resultado observado | Verificación | Estado/límite |
|---|---|---|---|---|
| Cuentas y perfiles | RF-02 / CU-02/03 | Espacios separados, búsqueda global, filtro perfil/estado, páginas de diez, cuenta dedicada, catálogo/editor legibles | Directorio de 56 cuentas en test; siete cuentas QA, cinco perfiles; 102/102 frontend y build | VERIFIED QA; CU siguen PARTIAL, sin aceptación GAMW |
| Acceso configurable | RF-02 / CU-03 | Base/adicional/restricción/efectivo sin doble conteo por permiso/período; concesiones anteriores conservadas; lotes/revisión/motivo y recarga tras confirmación | 55/55 PostgreSQL/JWT, 2/2 activación; cinco flujos de navegador, RBAC repetido 7/7 con retiro múltiple y denegación JWT tras PUT confirmado | Servidor/facultades/versiones/idempotencia intactos; sin backend/API/migración/seed nuevos |
| Consistencia y accesibilidad | RF-03/04 / CU-04/05/06/07 y administración | Tokens/primitivas compartidas, marca/sidebar conservados, operadores sin escritura inferida | 15 capturas antes / 24 después a 1440/1024/390; sin desborde/errores JS/UUID/hash; teclado/diálogo; siete cuentas y aislamiento | Estándar durable; sin ampliar otros CU ni certificar accesibilidad |

Documentación: `docs/ui-ux/UX-02.4_ESTANDAR_INSTITUCIONAL.md`, `ESTANDAR_UI_UX_CIVITRAZA.md`. Evidencia ignorada `.local/ui-ux/UX-02.4/`. Hashes de 44 tablas originales iguales; cinco roles/versiones, siete asignaciones y grants conservados. D1/PENDING-12 y CU-25 bloqueados. Conteos globales sin cambios; sin CI completa, UX-03, multi-tenancy o móvil físico.

## UX-02.3 — RBAC configurable QA, autorización de producto PO (2026-12-02)

| Alcance | RF / CU | Resultado real | Verificación | Límite institucional |
|---|---|---|---|---|
| Acceso configurable | RF-02 / CU-02/03 | V22–V23, roles versionados y vigencia continua, base + adicionales − exclusiones, lotes atómicos, revisión/impacto, facultades existentes y auditoría; grants originales preservados | 55/55 IT PostgreSQL/JWT incluyen dueño/no dueño, cinco flujos de navegador, API apagada, rechazo mixto, concurrencia, misma sesión JWT y dos reinicios Java; 2/2 unitarias activación | VERIFIED solo QA; CU permanecen PARTIAL; D1/PENDING-12 no aprobados |
| Experiencia de administración | RF-02 / CU-02/03 | Catálogo y asignación QA operativos; multiselección agrupada y revisada; actores/cuentas/roles/facultades separados | 43/43 frontend, build, UI a 1440/1024/390, error 503/reintento y protección de cuentas | No rol institucional ni provisión/recuperación nuevas |
| Escritura de recursos | RF-03/04 / CU-04/05/06/07 | Acciones visibles con capacidad de gestión explícita; consulta solo lectura | E2E conservan 403 directo además de ocultamiento y funcionalidad del gestor | Sin ampliar facultades A4 institucionales ni cambiar estados de CU |
| Entorno y evidencia | Transversal a los CU existentes | Seed QA 5 roles/7 asignaciones, datos previos preservados, V22 forward-only y frontera de activación | Rerun idempotente, 44 tablas originales con hashes iguales; servicios persistentes | No producción, UX-03, multi-tenancy ni QA móvil física |

Documento vigente de este cambio: `docs/ui-ux/UX-02.3_RBAC_QA_FUNCIONAL.md` (matriz real por código existente, BD V22–V23/API, evidencia y comandos). UX-02.2 conserva valor histórico de propuesta; no describe la funcionalidad QA vigente. CU-25 y las políticas de resultados, delegación institucional, categorías y validación mantienen sus bloqueos. No se cambia el conteo global ni se declara aceptación GAMW.

## UX-02.2 — presentación de administración y propuesta RBAC (2026-12-02)

| Alcance | RF / CU | Cambio | Verificación nueva | Estado |
|---|---|---|---|---|
| Usuarios y permisos | RF-02 / CU-02/03 | Etiquetas/descripciones españolas, grupos, filtros de página, ámbito/fechas/historial, diálogo de revocación y desactivación; contrato de concesiones y facultades intacto | 6 Vitest nuevos dentro de 46/46 focalizados; AdministracionCuentasNavegadorIT y PermisosAdministracionNavegadorIT 2/2 aislados, repetidos tras ajustes finales; JWT abierto gana/pierde acceso sin cambiar aserciones | VERIFIED presentación; CU siguen PARTIAL, D1/PENDING-12 bloqueados |
| Operadores y recursos | RF-03/04 / CU-04/05/06/07 | Filtros de empresa, contexto, tarjetas móviles, pestañas y Lucide; sin inferir escritura desde consulta | EmpresasPeriodosNavegadorIT y VehiculosPersonalNavegadorIT 2/2 aislados; pruebas frontend focalizadas y capturas 1440/1024/390 | VERIFIED presentación; sin alterar estados funcionales/institucionales |
| RBAC propuesto | RF-02 / CU-03 | Modelo base por rol + adiciones − exclusiones, cinco perfiles y matriz sobre códigos existentes; panel informativo sin API ni asignación | Prueba de ausencia de controles de asignación/escritura; documento UX-02.2_ADMINISTRACION_RBAC_PROPUESTA.md | PROPOSAL / PENDING APPROVAL, NO OPERATIVO |

Build TypeScript/Vite correcto. Total de pruebas focalizadas frontend: 46/46 en nueve archivos; total E2E distintos: 4/4, sin sumar repeticiones como cobertura. Chromium local: cero desbordes en 1440/1024/390, sin UUID/hash visible ni errores JS, cancelación sin escritura, foco contenido y restaurado, seis cuentas con 403 administrativo real y fallo 503 simulado distinguido de denegación. Evidencia ignorada: `.local/ui-ux/UX-02.2/` (41 PNG, resultados JSON y logs). No se ejecutaron regresión general ni móvil/QA física.

La ausencia de una API de capacidades previas de escritura del registro operativo se documenta como límite; no se resuelve con permisos inferidos ni cambios backend. Sin cambios en JWT, autorización, esquema, migraciones, roles, grants persistentes o CI. No se cierran decisiones D1/PENDING-12 ni se modifica la clasificación de los 31 CU. Historial previo preservado a continuación.

## Remediación 2026-11-19 (hallazgo → RF → regla → actor → CU → componente → prueba → estado)
| Hallazgo | RF | Regla | Actor | CU | Componente | Prueba | Estado |
|---|---|---|---|---|---|---|---|
| H-01 | RF-13/14/15 | resultado = contexto visible | A3 | 17/18/19 | PaginaRevisionGps.tsx | PaginaRevisionGps.test.tsx 6/6 | FIXED |
| H-02 | RF-10/11 | notificaciones no condicionan GPS | A5 | 13 | MainActivity.kt, captura_gps_android.dart | captura_gps_android_test.dart (CI) | FIXED sin QA física |
| H-03 | RF-09/11 | INICIO/FIN inmutables | sistema | 13/15/16/21/29 | V20 | EventosEjecucionIT 13/13 | FIXED |
| H-04 | RF-10/11 | GPS_PROVIDER exige FINE | A5 | 13 | idem H-02 | idem (CI) | FIXED sin QA física |
| H-05 | RNF seguridad | sin enumeración; freno técnico | todos | 01 | LimitadorIntentosAcceso, ServicioAutenticacion | 3/3, 2/2, 8/8 | FIXED técnico |
| H-06 | RNF despliegue | sin teselas de demostración en producción | A3 | 15–19, 26 | mapConfig.ts | mapConfig.test.ts 3/3 | FIXED técnico |
| H-07 | CU-14 | offline no aprobado | A5 | 14 | panel_incidencias.dart | — | BLOCKED |
| H-08 | RF-15 | contexto sin causalidad, permiso existente | A3 | 19 | PaginaRevisionGps.tsx | DesviosDetencionesNavegadorIT | FIXED |
| H-09 | — | conteo 6/21/3/1 | PO | todos | MATRIZ §2/§9/§21 | revisión de 31 filas | FIXED |
| H-10/11/12 | — | — | — | 13, 15–19 | CI / mapa / GPS físico | — | RISK / GAP / BLOCKED |
| INT-01/02 | RF-07/08 | historia de planificación sin DELETE | sistema | 11/12/24/29 | V21 | IntegridadHistoricaIT | FIXED (852dad7) |
| INT-03 | RF-09/11, CU-21/26 | antecedentes sin TRUNCATE | sistema | 13/14/16/21/26/29 | V21 | IntegridadHistoricaIT (pg_trigger 31 tablas) | FIXED |
| INT-04 | RNF despliegue | roles migración/ejecución separados | PO/infra | — | application.yml, db/privilegios/afterMigrate.sql, PostgresV8Aislado, 20-gamw-app-role.sh | MinimoPrivilegioEjecucionIT 3/3; 9 *EjecucionNoPropietariaIT (56) | FIXED dev/test; PENDING producción |
| INT-05 | RF-09/10/11 | evidencia y asignación de la misma jornada | sistema | 13/14/16 | V21 FK compuestas | IntegridadHistoricaIT | FIXED |
| INT-06 | QA | fixtures sin borrado | QA | — | JornadasIT, RutasReferenciaIT, e2e/paginacion.mjs | suites verdes | FIXED |
| INT-07 | RF-07 | vigencias de ruta sin superposición | sistema | 09/11/16 | V21 trigger | IntegridadHistoricaIT | FIXED |
| F1 | RF-03 | empresas y periodos por A1 con JWT; corrección de periodo incompatible con jornadas = 409; sin política de solapamiento | A1 | 04/05 | PaginaOperadores.tsx, GestionarPeriodosServicio, RepositorioRegistroOperativoPostgres | EmpresasPeriodosNavegadorIT 1/1; ConcurrenciaPeriodoJornadaIT 4/4 (+ no propietaria 4/4); FalloPersistenciaRegistroOperativoIT 3/3 | IMPLEMENTED técnico (D1 pendiente; CA-07 verificado por inyección) |

ÚNICA matriz actual CU-01–CU-31. Fuente: baseline funcional 31 CU v1.0.
IMPLEMENTED: flujo en código; no significa aceptación ni verificación de esta versión.
PARTIAL: alcance, política, autorización o verificación incompletos.
BLOCKED: requiere decisión de negocio para una vertical segura.
PENDING: vertical/priorización pendiente. Verificación nueva de toda la remediación: PENDING.
Los RF históricos se conservan íntegros en el archivo histórico, sin reestructurarlos.

| CU | Nombre | Estado | Componentes y pendiente principal |
|---|---|---|---|
| CU-01 | Autenticar usuario | IMPLEMENTED | ServicioAutenticacion/JWT/contextoAutenticacion; regresión del puente Bearer PENDING |
| CU-02 | Gestionar usuarios | PARTIAL | F6 (2026-11-26): AdministracionCuentasIT 6/6 (+no propietario 6/6), ProvisionCuentasSinteticaIT 1/1 (alta solo con configuración sintética), AdministracionCuentasNavegadorIT 1/1: consulta sin credenciales, cambio de nombre auditado y único (409, concurrencia), desactivación que invalida JWT vigentes y login, reactivación 409, administradores protegidos, revocación inmediata. Defecto corregido: fallo de BD daba 403 engañoso → 503. Provisión real, reactivación, gestión de administradores y roles: D1/PENDING-12. MATRIZ §34 |
| CU-03 | Gestionar roles y permisos | PARTIAL | concesiones/facultad_delegacion/CLI; F6 2026-11-26: otorgar/revocar por HTTP dentro de facultad, ámbito por periodo, escalada, concurrencia, 503 y JWT vigente verificados (PermisosAdministracionIT 8 + no propietario 8, PermisosAdministracionNavegadorIT; matriz §35); catálogo de roles, política de delegación y facultades reales pendientes (D1/PENDING-12) |
| F1-b | RF-04 | vehículos y responsables por A1 con JWT; cierre de vínculo incompatible con asignaciones = 409 | A1 | 06/07 | GestionarVinculosVehiculoEmpresa, GestionarPersonalEmpresa, repositorios | VehiculosPersonalNavegadorIT 1/1; ConcurrenciaPeriodoJornadaIT 7/7 (+ no propietaria 7/7); FalloPersistenciaRegistroOperativoIT 5/5 | IMPLEMENTED técnico (D1 A4 pendiente) |
| F3 | RF-08…11, RF-16 | CU-13 evidencia automatizada; CU-14 A5 en línea: fecha sugerida al abrir el formulario, fallo de almacenamiento 503 | A5 | 13/14 | panel_incidencias.dart, ManejadorErroresActuaciones | IncidenciasOperativasIT 5/5 (+ no propietaria 5/5); panel_incidencias_test 7 (CI 44648958801) | PARTIAL ambos: GPS físico (Redmi 15C, lista QA), A4/offline/categorías pendientes |
| F2 CU-10 | RF-06 | puntos y geocercas: GeoJSON malformado 400, fallo de persistencia 503, borrador retirado tras guardar, lector sin alerta | A1/A3 por concesión explícita | 10 | GestionarReferenciasEspaciales, ManejadorErroresReferenciasEspaciales, PaginaReferenciasEspaciales, adaptadorReferenciasEspaciales | ReferenciasEspacialesIT 6/6 (+ no propietaria 6/6); ReferenciasEspacialesNavegadorIT 1/1 (lienzo real) | PARTIAL (D1, políticas espaciales, campo) |
| CU-30 corte | RF-24 | recuentos descriptivos de solo lectura (jornadas, GPS, incidencias, inspecciones, reclamos) con definición, fuente y último registro; sin fórmulas oficiales | A1/A3 (JORNADAS_CONSULTAR + permiso por fuente) | 30 | ReportesServicioController, ConsultarReportesServicio, PaginaReportesServicio | ReportesServicioIT 6/6 (+ no propietaria 6/6); ReportesServicioNavegadorIT 1/1 | PARTIAL (PENDING-11, exportación, D1) |
| CU-04 | Gestionar empresas operadoras | IMPLEMENTED | EmpresasOperadorasController + AutorizacionModulosOperativos; A1 explícito, HTTP/QA PENDING |
| CU-05 | Gestionar periodos de servicio | IMPLEMENTED | EmpresasOperadorasController/PeriodosPlanificacionController, permisos PERIODOS; HTTP/QA PENDING |
| CU-06 | Gestionar vehículos | PARTIAL | VehiculosController/VinculosVehiculoEmpresaController; A1 por CU, A4 consulta elegibles; escritura global A4 pendiente |
| CU-07 | Gestionar responsables operativos | PARTIAL | PersonasController/vínculos/funciones inmutables; A1 por CU y A4 consulta elegibles; edición compartida A4 pendiente |
| CU-08 | Gestionar estructura territorial del servicio | BLOCKED | Sin vertical; jerarquía/fuentes oficiales pendientes |
| CU-09 | Gestionar rutas operativas de referencia | PARTIAL | RutasReferenciaController/RutaVersion/PostGIS/React; gestión municipal explícita, alcance de escritura A4 pendiente |
| CU-10 | Gestionar puntos de control y geocercas | PARTIAL | planificacion/referencias/MapLibre; fuentes y QA espacial pendientes |
| CU-11 | Programar jornada | IMPLEMENTED (técnico; NO aceptado) | A4 por UI con JWT/concesión de periodo: PlanificacionOperadorNavegadorIT 1/1 (E2E + REST): empresa derivada, fechas Bolivia, inmutabilidad, reintento idempotente, aislamiento de periodo, sin ejecución/cumplimiento. Calendarios/horarios oficiales y D1 PENDING. MATRIZ §13 |
| CU-12 | Asignar recursos a jornada | IMPLEMENTED (técnico; NO aceptado) | A4 asigna/reasigna por UI: elegibles de la empresa del periodo, una asignación abierta, historial, 409/400 por incompatibles, autoría. MATRIZ §13 |
| CU-13 | Ejecutar jornada asignada | PARTIAL | RegistrarEventosEjecucion/EjecucionPropiaController/Flutter/SQLite/GPS; backend INICIO/GPS/FIN autenticado, aislamiento de cuentas, idempotencia/conflicto y FIN tras reasignación VERIFIED por ITs aislados (cadena 2/2, GPS 6, eventos 13, ejecución 12). Cola offline durable/Flutter/Android sin verificar en este corte; CA-4A-21 PARTIAL |
| CU-14 | Registrar incidencia operativa | PARTIAL | GestionarActuaciones/PanelIncidencias; A4 y captura tardía/offline condicionados |
| CU-15 | Monitorear posición de jornada | PARTIAL | monitoreo/posicion/transmisión/React; HTTP y continuidad real pendientes |
| CU-16 | Consultar trayectoria GPS de jornada | PARTIAL (HTTP VERIFIED) | ConsultarTrayectoriasAutorizadas/seguimiento/PostGIS/React; HTTP autorizado/denegado, orden por capturadoEn, [lon,lat], precisión/recepción originales, ruta histórica y jornada vacía VERIFIED (CadenaOperativaFiscalizacionIT). Mapa/intervalos sin GPS: solo build, sin prueba de UI; política de volumen/D1 pendiente |
| CU-17 | Revisar continuidad e integridad del seguimiento GPS | PARTIAL | RevisarEvidenciaGps/integridad; límites/umbrales provisionales y QA pendientes |
| CU-18 | Revisar coincidencias con puntos de control y geocercas | PARTIAL | RevisarEvidenciaGps/coincidencias; precisión/vigencia y casos insuficientes pendientes |
| CU-19 | Revisar desvíos y detenciones prolongadas | PARTIAL | RevisarEvidenciaGps/desvios; candidatos técnicos sin dictamen; QA pendiente |
| CU-20 | Registrar inspección y evidencias de campo | PARTIAL (subconjunto sin fotografías VERIFIED; no aceptado) | A3 registra por UI (E2E) y API (InspeccionCampoIT 4/4): autor/fechas/ubicación, idempotencia, 409/400/403/404, inmutable, sin resultado automático, visible en expediente e historial. Fotos deshabilitadas (PENDING-09), FA-02/FA-03 sin implementar. Ver MATRIZ §11. F5 (2026-11-20): InspeccionCampoIT 8/8 (+no propietario 8/8): revocación, réplicas concurrentes, 503 con reversión; defectos corregidos: fecha de realización y de captura futuras se aceptaban → 400. Canal de fotos verificado solo con configuración SINTÉTICA aislada (InspeccionEvidenciasSinteticasIT 3/3: archivos íntegros/recuperables, rechazos sin evidencia ni inspección parcial, fallo del 2.º archivo revierte todo); E2E InspeccionCampoNavegadorIT 1/1. MATRIZ §31 |
| CU-21 | Fiscalizar jornada y registrar resultado | PARTIAL (backend VERIFIED; no aceptado) | Expediente con INICIO/FIN, GPS, inspecciones y referencias de incidencias/acciones/reclamos por permiso propio; emisión solo A3 autorizado con categoría habilitada (inventada/retirada 409, conductor 403), idempotente, sin sustitución, inmutable, sin resultado automático (CA-21-02..07 técnicos). F5 (2026-11-20): revisión municipal verificada con `FiscalizacionMunicipalIT`(+no propietario) y `FiscalizacionMunicipalNavegadorIT` (contexto histórico, asignaciones sucesivas, versión de ruta conservada, GPS con corte, vacíos explícitos, fuentes por permiso, revocación, A4/A5 denegados, PENDING-05 sin emisión); defecto corregido: fallo de BD en expediente/emisión daba 403 engañoso → 503. Pendiente: catálogo oficial PENDING-05 (sin catálogo no se emite), rectificación CA-21-08, evidencias mínimas, QA física. MATRIZ §30 |
| CU-22 | Gestionar acciones correctivas | IMPLEMENTED (técnico; NO aceptado) | 2026-11-26: defecto UI corregido (tras 409 el formulario A4 quedaba bloqueado); RespuestaEmpresaIT 3/3 (+no propietario) y RespuestaEmpresaNavegadorIT 1/1, MATRIZ §33. A3 solicita y A4 responde por la UI con JWT/concesión de periodo; E2E fase 1/1b + REST (FlujoMunicipalNavegadorIT 1/1): aislamiento de periodo, reintento idempotente, conflicto 409, 400 de datos inválidos, respuesta ≠ verificación, A4 sin verificar. Pendiente institucional: estados/plazos, adjuntos nuevos, PENDING-07. Ver docs/qa/MATRIZ_COBERTURA_31_CU.md §10 |
| CU-23 | Verificar atención de acciones correctivas | PARTIAL | F5 (2026-11-20): cadena solicitud A3 → atención A4 → verificación A3 verificada con `VerificacionCorrectivaIT` 5/5 (+no propietario) y `VerificacionCorrectivaNavegadorIT` 1/1 con categorías SINTÉTICAS de prueba: sin autoverificación ni cierre, categorías inexistentes/inactivas/retiradas 409, respuesta/inspección ajenas 409/400, aislamiento A4, revocación, concurrencia, 503 sin rastro. Defecto UI corregido: tras 409 el formulario quedaba bloqueado. Catálogo oficial PENDING-07, rectificación/reapertura/cierre y QA física pendientes. MATRIZ §32 |
| CU-24 | Reprogramar jornada conservando el antecedente | IMPLEMENTED (técnico; NO aceptado) | ReprogramacionOperadorNavegadorIT 1/1 (UI A4 + REST): cadena J0→J1→J2, sin herencia, idempotencia, concurrencia, autorización. Ejecutadas/fiscalizadas BLOQUEADAS (procedimiento institucional PENDING). MATRIZ §14 |
| CU-25 | Presentar reporte ciudadano | BLOCKED | Sin vertical pública; formulario, privacidad y controles pendientes |
| CU-26 | Registrar reclamo recibido por canal institucional | PARTIAL (registro textual VERIFIED; no aceptado) | A3 registra por UI (E2E) y API (ReclamoInstitucionalIT 6/6 + no propietario 6/6; 2026-11-20: réplicas concurrentes idénticas ya no dan 409, ON CONFLICT + relectura; 503 con reversión): sin/con jornada (referencia y origen), idempotencia, 409/400/403, inmutable, sin validación ni acción automática. Anexos/privacidad/catálogo de canales PENDING. Ver MATRIZ §12 |
| CU-27 | Validar y gestionar reclamos | PARTIAL | F4 (2026-11-20): observaciones sin resultado oficial, vínculos justificados, idempotencia, revocación, 503 con reversión y UI (409 ya no bloquea el formulario) verificados con `RevisionReclamosIT`(+no propietario) y `RevisionReclamosNavegadorIT`; catálogo de valoración vacío (D1), política interjornada (H-07), A4 directo/CU-25, seguimiento/cierre/SLA pendientes |
| CU-28 | Registrar punto crítico o microbasural identificado | PARTIAL | F4 (2026-11-20): candidatos Point4326, observaciones, vínculos con reclamo/inspección existentes, consulta e historia inmutable, autorización/revocación, idempotencia y concurrencia (defecto corregido: réplicas concurrentes daban 409), 503 con reversión, verificados con `PuntosCriticosIT`(+no propietario) y `PuntosCriticosNavegadorIT`. Validación deshabilitada (PENDING-10); recurrencia, actualización, retiro, detección de preexistentes y QA de campo pendientes. MATRIZ §29 |
| CU-29 | Consultar historial institucional del servicio | TECHNICALLY COMPLETE (read-only scope; backend VERIFIED HistorialServicioIT 4/4, web build OK, sin prueba automatizada de UI; NO aceptado institucionalmente) | CA-29-01..08 cubiertos técnicamente con límites: nombres de empresa/vehículo/persona son los del maestro vigente (no hay snapshot; IDs, periodo, versión y asignaciones sí son históricos); ejecución no se consulta (sin permiso aprobado); acceso histórico D1 PENDING. Añade filtros ruta/jornada y estado de evidencia por permiso propio. Reclamos: cuenta distintos directos + relacion_reclamo (jornada/incidencia/acción/inspección) solo con RECLAMO_CONSULTAR (HistorialServicioIT 5/5). La UI rotula nombres del maestro vs IDs históricos; sin snapshots. |
| CU-30 | Generar reportes e indicadores | PENDING | Sin vertical; indicadores definidos sin inferir cumplimiento desde GPS |
| CU-31 | Consultar bitácora de acciones relevantes | INSTITUTIONALLY BLOCKED (código existente; BitacoraEventosIT 4/4 + BitacoraAutorizacionIT 1/1 VERIFIED; denegada por defecto por D1; NO aceptado; alineado con MATRIZ y CODE_FREEZE_READINESS, baseline 19348b7) | GET /api/bitacora/eventos[/{id}] + /bitacora. Unifica actuaciones administrativas, planificación/reprogramación de operador y provisión local de concesiones (HTTP no se duplica). Filtros fecha/actor/acción/entidad, 50 por página, redacción de secretos y datos personales, eventos sin usuario marcados no atribuibles. Autoriza solo con BITACORA_CONSULTAR, que NO está en el catálogo aprobado: nadie puede obtenerlo (D1). Falta: permiso aprobado + migración de catálogo, catálogo de acciones y retención (RN-CU-31-05), eventos de más módulos (ejecución, reclamos, fiscalización no registran actor en bitácora propia), prueba real de concesión/revocación. Lógica verificada con doble de autorización. |

## Hallazgos y cadena de implementación

- H-01: SecurityConfiguration, exclusión CSRF específica Bearer stateless; denyAll,
  autenticación y seguridad local preservados. HTTP autorizado/sin JWT/denegado/revocado
  y cookie sin Bearer: verificación independiente PENDING.
- H-02/H-05: AutorizacionModulosOperativos protege controladores originales por CU.
  AutorizacionOperador limita A4 a periodo/histórico concedidos. PlanificarJornadasOperador
  reutiliza GestionarJornadas para crear/asignar/reasignar sin copiar recursos/evidencia.
  RepositorioReprogramacionesOperador/Postgres y V19 registran actor/concesión/UUID.
  React tradicional: requestJson/contextoAutenticacion Bearer; local solo opt-in.
  React A4: /empresa/jornadas programa y asigna explícitamente a la sucesora.
  Escritura A4 sobre identidades/rutas compartidas pendiente de alcance institucional.
- H-07: jornadaAntecedente resuelve referencias; nuevos enlaces interjornada ambiguos
  quedan 409/PENDING por política, no prohibición definitiva. Historia previa intacta.
- H-08: mismo destino/autor/fundamento devuelve actuación original; otro caso 409
  antes del índice. No modifica autores ni fundamentos históricos; SQL/advice preservados.
- H-04: catálogos vacíos y CLI controlada siguen. Resultados CU-21/23/27, fotos/anexos,
  criterios CU-28 y provisión/reactivación/rectificación requieren decisión institucional.
  No semillas, activación automática ni categorías oficiales inventadas.
- H-13: CURRENT_SLICE compacto; esta matriz única; revisión real de frontera HTTP en
  ARCHITECTURE. Historia/RF conservados sin mezclar estados obsoletos con el actual.
- H-14: Git y revisión exhaustiva de secretos no ejecutados. Checkpoint PENDING del
  usuario mediante allowlist; no staging masivo ni eliminación de evidencia/untracked.

## Evidencia histórica y verificación pendiente

El dictamen V18 reporta compilación Java de 143 fuentes, 15/15 pruebas focalizadas GPS,
Flyway limpio V1–V18 (PostgreSQL 16.6/PostGIS 3.6.2 aislados), build web y análisis
Flutter. No certifica upgrade poblado ni permisos/HTTP de todos los CU.
CA-4A-12 física VERIFIED; CA-4A-21 PARTIAL; evidencia 0061 preservada.
Esta remediación: NO tests, compilación, builds, análisis, HTTP, migraciones o servidores.
V19 nueva NO aplicada; V1–V18 sin modificar.
H-03/H-09/H-10 y QA H-11/12/15/16/17 siguen pendientes según dictamen.
No hay aceptación funcional completa ni aprobación institucional por esta matriz.

## Mejora visual v3 — 2026-12-03

Esta mejora solo cambia la presentación. No hay cambios de dominio, API ni migraciones, y ningún CU cambia de estado.
- **Defecto corregido:** el panel contaba jornadas como vehículos; ahora cuenta vehículos distintos.
- **UUID ocultados:** se retiraron de la reprogramación de empresa y del autor de evidencias de fiscalización; la identidad pasa a atributos `data-*`.
- **Evidencia:**
  - Vitest 124/124 y build correcto.
  - E2E aislada 30/30.
  - Selectores E2E actualizados sin debilitar aserciones: mapa del día, reclamos, punto crítico, reprogramación, respuesta y verificación correctivas, y flujo correctivo 1b.
  - `jornadas.test.mjs` y los tests unitarios de PaginaJornadas y PaginaHistorialServicio adaptados a la nueva interacción.
- **Pendiente:** aceptación visual del PO, verificación de Flutter y CR-JOR-01 (jornada colectiva).

## Referencias e historia

ARCHITECTURE.md: diseño; DOMAIN.md: reglas; CURRENT_SLICE.md: bloqueos y próximo paso.
Historia previa íntegra, incluidos RF y resultados anteriores:
history/estado-pre-remediacion-v18-20261109.md.
Baseline funcional, dictamen y evidencia física no modificados.

## Evidencia complementaria final — 2026-12-04
Rollback de persistencia después del primer servicio/asignación: 2/2 (propietario y no propietario). Navegador colectivo final 1/1 tras corregir rango y overflow; respuesta empresarial 1/1 tras retirar UUID visibles y adaptar lista móvil. Vitest focalizado final 4/4, tsc/build final; Flutter contexto 5/5 (nuevo caso colectivo + legado, suma a la cobertura de los 48 casos anteriores). Diez comprobaciones adicionales de contextos móvil/perfiles/empresa sin desborde ni errores JS. Sin nuevos permisos ni cierre institucional de CU.

## Ajuste de integridad y alcance GPS — 2026-12-04
CU-15/16 (RF-12) y consulta empresarial V27: responsable/vehículo ligados a la asignación de la última evidencia, cortes de tramos/distancias por cambio de asignación, contexto responsable aditivo. Listados empresariales aplican el alcance histórico de la concesión antes de paginar igual que el detalle; no cambia la política ni concede facultades nuevas. Prueba propietario/no propietario 8/8, con período ajeno e historial denegado, y revocación del JWT vigente. Navegador mapa/monitoreo/colectiva 3/3; alta web completa ampliada 1/1 (dos servicios, revisión, 201 y persistencia). Cambios aditivos de lectura, sin otra migración ni alteración de contratos móviles/GPS. No cambia el estado institucional de CU.

CR-JOR-01 / tablero empresarial (2026-12-04): los recuentos descriptivos ahora incluyen todas las páginas autorizadas, sin presentar la primera página como total ni publicar subtotales tras un error. Dos pruebas nuevas cubren 51 servicios y fallo de página posterior; conjunto focalizado 6/6 y tsc/build aprobados. No amplía facultades ni implica cumplimiento oficial.


## Ampliación PO CU-30 y pulido final — 2026-12-04
CU-30 / RF-24: cinco plantillas descriptivas desde datos persistidos; preview, PDF válido y DOCX editable; autorización por solicitud/fuente, filtros acotados y marca DEMO. Interfaces GET /api/reportes-servicio/documento, /pdf y /docx. Sin esquema nuevo ni catálogo de indicadores oficial. CU-11/12: búsqueda colectiva paginada; pertenencia explícita V29 y legado conservados. CU-15–19 / RF-12–15: mapa flexible, inspector histórico común, capas propias independientes de teselas y responsabilidad A4 tras autorización/corte. CU-20–23: documentos de observaciones, evidencias y decisiones humanas registradas; sin emisión automática. CU-13/14: composición móvil, conectividad separada y APK debug, sin QA física. Evidencia y resultados finales en CURRENT_SLICE y runbook. Los estados institucionales y el conteo 10/18/3 no se elevan por estos cambios.


## DEMO territorial municipal — 2026-12-04, calidad pendiente
CU-09/10: siete referencias nuevas por calles OSM/OSRM, versiones anteriores preservadas, puntos y geocercas ilustrativos. CU-11/12/13/15–19: 30 grupos históricos, actual y siete futuros bajo V29, siete servicios por padre; responsabilidad/periodicidad preservadas. CU-14/20/22/23/26–28: fixtures sintéticos de incidencias, observaciones, reclamos, candidatos y respuestas; ninguna determinación oficial generada. CU-30/RF-24: límite documental500 (web200), consolidado mensual compacto; 22/22 pruebas focalizadas. NO cerrar CU ni aceptar el lote: control detectó velocidad sintética discontinua, generador corregido y restauración DEMO propuesta pendiente de autorización. Evidencia exacta y siguiente acción en CURRENT_SLICE. Matriz territorial separa once distritos analizados de presencia parcial y límites no certificados.


Actualización territorial 04/12/2026: reparación DEMO autorizada completada, V30 concurrente conservada; 30/210 históricos, actual7 y futuras7/49, GPS183092 aptos técnicamente. CR-JOR-01 mantiene dominio V29. CU-30 documental500/web200, 22/22 focalizadas; cinco plantillas/10 exportaciones reales parseadas/editables, colectiva7 y consolidado404. 48 comprobaciones API con aislamiento/403, build web y cuatro capturas territoriales; encuadre inicial del mapa corregido. Idempotencia57 tablas y preservación56 originales+V30, QA sin fixtures. Fuentes y límites en matriz territorial. Sin cierre institucional ni nueva afirmación de aceptación física/regresión global.


## RC V30 — cierre técnico 04/12/2026
Regresión completa recuperada461 (458PASS/1FAIL/2SKIP), único fallo del arnés reparado y reproducido con205referencias: FlujoMunicipalNavegadorIT1/1. Seguridad V30 9/9; acumulado más reciente por clase479IT=477PASS/2SKIP, sin nueva corrida completa ni doble conteo de reruns; unitariosJava102/102. Web131/131, Flutter63/63 y build APK recuperados.48API,5plantillas/10archivos válidos/editables, resumen inicial y detalle conservado, GIS/capas/responsable histórico revalidados. Contrato móvil conV30 y servicioQA aislado verificados; no QA física. Datos y paridad preservados. Conteo10/18/3/0sin cambios ni aceptación institucional. Ver checklist de release y protocolo Redmi; desarrollo detenido, CODE FREEZE pendiente PO/QA física.

## Consolidación del repositorio e instalación reproducible — 04/12/2026
Sin funcionalidad nueva ni cambios de estado de CU. Fuentes reutilizables de `.local/qa` y `.local/demo` promovidas a `scripts/` (configurar/iniciar/detener/estado, siembra QA, siembra DEMO heredada + territorial, simulador finito, verificación, APK); geometrías OSM/OSRM cacheadas en `scripts/demo/datos/` (ODbL, `docs/datos/PROCEDENCIA_Y_LICENCIAS.md`). Secretos y claves QA/DEMO generados localmente en `.local/` (nunca versionados). Defectos de empaquetado corregidos durante la prueba: stderr de programas externos tratado como error en PowerShell 5.1; cronología DEMO (base heredada = fecha base − 2 días, 23:00) para no solapar colectivas; la verificación idempotente ya no exige respaldo. CI: Flutter 3.41.8; `flutter analyze` sin hallazgos (7 estilos corregidos, 3 obsoletos de flutter_map anotados).
Clon limpio verificado (instantánea solo de archivos candidatos, contenedor desechable propio): Flyway V1–V30; QA 7 ingresos reales, 57 tablas/420 filas, segunda siembra sin cambios; DEMO referencia 2026-12-04: 30/210 históricos, 1/7 actual (7 vehículos), 7/49 futuros sin eventos/GPS, 183092 GPS históricos, 35/40/40/15/20/12/42/14; segunda siembra sin cambios salvo `revision_acceso_qa` (reconciliación RBAC prevista); API 46 comprobaciones y 10 exportaciones; 5 PDF/5 DOCX abiertos, editados y reabiertos. Diferencias explicadas frente a la DEMO de la máquina original: 17 microjornadas del simulador retirado y dos cierres posteriores no forman parte del seed. QA física y aceptación PO pendientes.

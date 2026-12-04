# Revisión arquitectónica vigente — remediación V18 / V19

- Se mantiene el monolito modular y las reglas de dominio/persistencia existentes.
- SecurityConfiguration: JWT en Authorization, stateless, sin cookie/sesión autenticadora;
  exclusión CSRF específica Bearer, login público explícito y denyAll final.
  No trasladar esta exclusión a futuras cadenas con cookies sin revisión.
- AutorizacionModulosOperativos: frontera MVC para controladores legados, permisos por
  CU/acción, cuenta activa y concesión municipal. Usa patrón resuelto por Spring.
  Excepción local solo con perfil y atributo interno emitido tras sus controles.
- A4 usa /api/empresa: concesión por periodo/histórico, empresa derivada y recursos
  validados por el núcleo existente. No edita identidades globales o rutas compartidas
  solo por pertenecer a una empresa o recibir permiso de planificación.
- PlanificarJornadasOperador reutiliza GestionarJornadas/ReferenciasJornadas; V19 registra
  actor/concesión/UUID de actuaciones inmutables, transaccionales e idempotentes.
  Ninguna asignación ni evidencia se copia al reprogramar.
- React tradicional usa un adaptador HTTP enlazado al proveedor único en memoria:
  Bearer y cancelación/desmontaje al cambiar cuenta; sin cookies/localStorage.
  Cabecera técnica solo con opt-in Vite dev + loopback; no es identidad institucional.
- Reclamos: relación única, reintento idéntico y 409 controlado. Nuevos enlaces
  interjornada ambiguos PENDING; no se eliminan ni reinterpretan los históricos.
- V1–V18 inmutables; V19 no aplicada/verificada. No se cambian políticas institucionales
  de GPS, fiscalización, archivos o validación por estos ajustes técnicos.

## Decisiones anteriores conservadas (interpretar con esta revisión vigente)

# Arquitectura vigente — GAMW

LOCAL-ONLY.

Read this file only when the task affects architecture, modules, database,
API boundaries, persistence, security, time handling or infrastructure.

## Architectural style

Backend:
modular monolith.

Do not introduce microservices without explicit approval.

REST API.

PostgreSQL + PostGIS.

Flyway for schema migrations.

## Frontend

React + TypeScript + Vite.

Existing route/map stack must be reused.

Do not replace the map stack merely for preference.

## Mobile

Flutter is the approved mobile technology.

Before mobile work:
inspect whether a Flutter application already exists.

Do not scaffold a second mobile application.

Do not invent a mobile repository topology.

## Backend module boundaries

Administration / operational registry:
`modules/administracion/registrooperativo`

Planning / routes:
`modules/planificacion/rutas`

Planning / journeys:
`modules/planificacion/jornadas`

Execution must remain separate from planning.

Expected execution boundary:
`modules/ejecucion/...`

Do not place execution/GPS logic inside planning merely for convenience.

## Database baseline

Published migrations:

V1-V7.

They are immutable.

Current major persisted concepts include:

- EmpresaOperadora
- PeriodoServicio
- PersonaNatural
- VinculoPersonaEmpresa
- FuncionOperativa
- Vehiculo
- VinculoVehiculoEmpresa
- Ruta
- RutaVersion
- Jornada
- AsignacionJornada

## Historical design

Published decisions:

Ruta and RutaVersion are separate.

A route version preserves historical route geometry.

Vehicle identity is independent from company.

Person identity is independent from company.

Company relationships are historical:

VinculoVehiculoEmpresa
VinculoPersonaEmpresa

Jornada references:
- PeriodoServicio
- RutaVersion

Jornada does NOT directly persist:
- EmpresaOperadora
- Vehiculo
- PersonaNatural

Resource history is represented by:
AsignacionJornada.

Reprogramming:
create a new Jornada.

Reassignment:
close the current AsignacionJornada and create another.

Never destructively rewrite historical identities.

## Business time

Database temporal evidence:
`timestamptz`.

Java:
`Instant`.

Business LocalDate interpretation:
`America/La_Paz`.

Never depend on:
`ZoneId.systemDefault()`
for GAMW business-date logic.

## Security

Minimum production authentication/authorization required for authenticated mobile execution was implemented and published in Slice 3C (`fbcf850`); complete institutional roles/permissions remain pending.

`SeguridadDesarrolloLocal` exists only for local development.

Never create a fake authentication mechanism merely to unblock a slice.

## Database rules

Avoid ON DELETE CASCADE for historical business records.

Prefer append/history patterns.

No physical DELETE for historical operational evidence unless an explicit
requirement later justifies it.

Database constraints should protect invariants that must survive concurrency.

Application checks alone are not sufficient for uniqueness/concurrency rules.

## GPS boundary

GPS belongs to execution/traceability evidence.

GPS does NOT determine collection compliance automatically.

Do not add GPS columns to unrelated planning entities.

## Offline boundary

Offline must distinguish:

1. GPS availability.
2. Internet availability.
3. local persistence.
4. synchronization.

When client evidence is captured offline:
preserve original client capture timestamp.

Do not replace it with synchronization time.
## Execution evidence — Slice 3B (published)

Published baseline:

2e1d676
feat: implement offline journey execution evidence

Migration:

V7__eventos_ejecucion_jornada.sql

V7 is published and immutable.

The execution module is separated from planning under the execution boundary.

Primary persisted execution concept:

EventoEjecucionJornada

It stores:

- id
- eventoClienteId
- jornadaId
- asignacionJornadaId
- tipoEvento
- capturadoEn
- recibidoEn

Allowed event types:

- INICIO
- FIN

Database invariants:

- eventoClienteId is globally unique;
- one INICIO per Jornada;
- one FIN per Jornada;
- execution event references Jornada;
- execution event references AsignacionJornada;
- persisted server evidence is immutable;
- no destructive production DELETE;
- no ON DELETE CASCADE.

Idempotency:

same client event identity + same semantic content
returns the original evidence.

same client event identity + different semantic content
is a conflict.

Execution time model:

capturadoEn
= timestamp declared by the client when evidence was captured.

recibidoEn
= timestamp assigned by the backend when evidence was first persisted.

Synchronizing later must not replace capturadoEn.

Mobile offline persistence:

the existing Flutter application is reused.

SQLite / sqflite stores local execution evidence before network transmission.

Local technical synchronization states are not institutional business states.

The mobile client preserves evidence across application restarts.

INICIO is synchronized before FIN when both are pending.

Conflicting local evidence is retained for later review.

Web boundary:

the municipal web only reads execution evidence.

It does not provide Start/Finish operational buttons.

Security limitation:

real institutional authentication and the mapping:

Usuario
→ PersonaNatural
→ AsignacionJornada

are still pending.

Therefore technical execution does not prove actor identity.

GPS remains outside Slice 3B.

No GPS coordinate, trajectory, geofence or automatic compliance concept is
part of EventoEjecucionJornada.

INICIO and FIN are operational evidence only.

They do not determine collection compliance.
## Authenticated identity architecture - Slice 3C

Status:
PUBLISHED IMPLEMENTATION — Slice 3C (`fbcf850`).

### Module boundary

Business identity/account concepts belong under an administration/identity
feature boundary.

Recommended boundary:

modules/administracion/identidad

Cross-cutting Spring Security/JWT integration remains under:

shared/security

Do not create a generic global controllers/services/repositories dumping ground.

### Database

V1-V7 are immutable.

Slice 3C begins with V8.

V8 must introduce the minimum Usuario persistence required for authentication.

Minimum persisted Usuario information:

- id;
- persona_natural_id;
- nombre_usuario;
- contrasena_hash;
- activo;
- creado_en;
- actualizado_en.

Do NOT create role or permission tables in Slice 3C.

Do NOT require persona_natural_id to be unique unless an institutional rule
later requires one account per person.

Username uniqueness must be protected by the database.

Passwords are never stored in plaintext.

Use Spring Security PasswordEncoder / BCrypt.

V8 also extends evento_ejecucion_jornada with:

usuario_id nullable

usuario_id references Usuario.

It must remain nullable because published Slice 3B historical evidence did not
have authenticated actor identity.

Existing evidence is never backfilled with invented identity.

No ON DELETE CASCADE.

### JWT

Slice 3C uses signed JWT authentication.

The signing secret is configuration/environment data.

Never commit a real signing secret.

Token lifetime must be configurable rather than an institutional rule encoded
in domain logic.

No refresh-token subsystem is part of Slice 3C.

The token identifies Usuario.

Backend authorization derives PersonaNatural through persisted Usuario data.

Do not trust personaId or usuarioId supplied in a request body/header.

### Production security

Keep:

/api/technical/health

public as currently designed.

Authentication login is public only for credential exchange.

The following Slice 3C operations require valid authentication:

- current authenticated identity;
- Mis jornadas;
- authenticated INICIO;
- authenticated FIN.

Other production business endpoints must NOT suddenly become available to every
authenticated user.

Until CU-03 is implemented, existing non-Slice-3C production endpoints remain
fail-closed.

### Development profile

SeguridadDesarrolloLocal remains a local technical mechanism only.

Do not convert X-GAMW-Development into a Usuario.

Do not infer PersonaNatural from X-GAMW-Development.

Existing technical development evidence may continue without usuario_id.

Production authentication and development-local access must remain explicitly
distinguishable.

### Execution API

The execution request continues to preserve:

- eventoClienteId;
- asignacionJornadaId;
- capturadoEn.

usuarioId and personaId MUST NOT be accepted from the body as identity.

For authenticated production execution the backend:

1. obtains Usuario from the authenticated principal;
2. resolves PersonaNatural from Usuario;
3. loads AsignacionJornada;
4. validates the assignment belongs to the requested Jornada;
5. validates assignment temporal applicability using existing rules;
6. validates its VinculoPersonaEmpresa belongs to the authenticated
   PersonaNatural;
7. persists usuario_id from the authenticated principal.

A request using another person's assignment is authorization failure.

### Idempotency

Authenticated Usuario becomes part of the semantic identity comparison.

Same eventoClienteId + same semantic evidence + same Usuario:
idempotent retry.

Same eventoClienteId under a different authenticated Usuario:
conflict.

Historical null-usuario evidence preserves existing Slice 3B semantics.

### Mobile

Reuse the existing Flutter application.

Do not scaffold another application.

Add the minimum real authentication flow and "Mis jornadas" query.

The current technical execution panel may remain explicitly technical for local
development, but it must not be represented as institutional authentication.

The production client uses Bearer authentication.

Do not persist plaintext passwords.

Slice 3C does not require persistent JWT storage across application restarts.

Pending authenticated evidence must preserve usuarioIdCaptura locally.

A different logged-in user cannot send another user's pending evidence.

SQLite must upgrade without deleting existing Slice 3B evidence.

### Explicit exclusions

No GPS/location permission.
No trajectory.
No geofence.
No role-management UI.
No user-management CRUD.
No password recovery.
No refresh token.
No SSO.
No incident management.
No new fiscalization capability.

## Post Slice 3C publication state

Current published baseline:

- bcf850 feat: implement authenticated mobile journey execution
- V1–V8 are published and immutable.
- Any new database migration starts at V9.
- Minimum authenticated mobile execution is part of the published architecture.
- Full CU-02/CU-03 user/role/permission management remains outside the implemented scope.

GPS boundary remains unchanged:

- GPS belongs to execution/traceability evidence.
- GPS does not belong inside planning entities for convenience.
- GPS availability and Internet availability are independent conditions.
- Offline capture must preserve original evidence before later synchronization.
- GPS must not determine collection compliance automatically.

The next GPS/offline increment is not architecturally approved merely by being
the logical continuation. Its data model, sampling behavior, synchronization
contract and acceptance criteria must be designed before implementation.

## Slice 4A — Arquitectura de captura GPS offline

Baseline: fbcf850.

### Flujo arquitectónico

Android Location Provider
→ Servicio foreground de ubicación
→ Adaptador de captura Flutter
→ SQLite local
→ Cola de sincronización existente
→ API REST autenticada
→ Servicio de ejecución Spring Boot
→ PostgreSQL/PostGIS V9.

### Responsabilidades

**Flutter**
- Capturar posiciones.
- Conservar timestamps y precisión.
- Persistir antes de transmitir.
- Aislar pendientes por cuenta.
- Recuperar captura de jornadas activas.

**Android**
- Ejecutar captura en segundo plano.
- Mantener notificación visible.
- Gestionar permisos y ciclo de vida.

**Spring Boot**
- Autenticar mediante JWT.
- Obtener identidad desde SecurityContext.
- Validar asignación y jornada.
- Aplicar idempotencia.
- Persistir posiciones.

**PostgreSQL/PostGIS**
- Conservar evidencia histórica.
- Garantizar integridad referencial.
- Evitar duplicados.
- Permitir consultas espaciales futuras.

### Reglas de arquitectura

- No conectar Flutter directamente con PostgreSQL.
- Reutilizar autenticación y transporte existentes.
- Reutilizar mecanismo de sincronización de Slice 3C.
- Persistencia local antes del envío.
- V9 es la única migración nueva prevista.
- V1–V8 permanecen inmutables.
- No duplicar lógica de autorización.
- No abrir APIs generales de consulta GPS.

### Sincronización

INICIO → posiciones GPS ordenadas → FIN.

La evidencia debe conservarse aunque la sincronización falle.

La ruta API definitiva debe seguir los patrones actuales del backend.

### Límites

iOS, geocercas, monitoreo en vivo, desvíos y cumplimiento automático
no forman parte de Slice 4A.

La captura GPS no sustituye la fiscalización humana.

## CU-01 — Cliente web de identidad, 2026-11-09

modules/administracion/identidad web reutiliza /api/autenticacion/login y /actual.
API explícita y contexto React de aplicación: JWT solo en memoria, navegación
sin perder identidad, recarga exige login, vencimiento/cierre local limpian estado.
No hay cookies de autenticación, localStorage, sessionStorage ni permisos deducidos
por el cliente. Logout no invalida globalmente un JWT stateless ya emitido.
El adaptador técnico anterior shared/api/http conserva su alcance desarrollo-local;
la autenticación nueva no envía X-GAMW-Development ni modifica el denyAll productivo.
AutenticacionWebIT usa la infraestructura PostgreSQL aislada, Spring y Vite propios,
con Chromium real. GAMW_WEB_INTEGRACION=true desactiva carga .env en Vite; backend
usa spring.config.import vacío. No hay nuevas dependencias ni migraciones.
Permisos institucionales completos siguen pendientes; no abren APIs por tener JWT.

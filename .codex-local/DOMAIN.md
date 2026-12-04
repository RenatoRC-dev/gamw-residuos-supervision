# Dominio vigente — GAMW

LOCAL-ONLY.

Read this file only when the task changes or validates business/domain rules.

## Central problem

The platform is NOT merely a route optimization application.

Its purpose includes:

- supervision;
- fiscalization;
- traceability;
- execution evidence;
- institutional information continuity.

The domain must be capable of relating:

empresa
periodo
vehiculo
responsable
ruta
jornada
trajectory/GPS evidence later
control points later
incidents later
complaints later
corrective actions later
fiscalization result later

## Direct actors

- Administrador municipal
- Responsable municipal / autoridad
- Fiscalizador municipal / Ornato Público
- Supervisor empresa operadora
- Conductor / responsable móvil

Citizens are not internal authenticated system users merely because complaints
may later be received.

## Core domain decisions

### EmpresaOperadora

Institutional operator identity.

### PeriodoServicio

Associated with EmpresaOperadora.

Jornada derives its company from PeriodoServicio.

Do not duplicate empresaOperadoraId inside Jornada.

### PersonaNatural

Independent identity.

Relationship with company:
VinculoPersonaEmpresa.

Operational functions are not security roles.

Known operational functions currently include:

CONDUCTOR
SUPERVISOR_EMPRESA

Do not enforce CONDUCTOR as mandatory for a Jornada unless institutional
evidence confirms that rule.

### Vehiculo

Independent identity.

Relationship with company:
VinculoVehiculoEmpresa.

Do not embed company or conductor inside Vehiculo.

### Ruta / RutaVersion

Ruta is stable conceptual identity.

RutaVersion preserves historical geometry.

Jornada references RutaVersion.

### Jornada

Historical scheduling record.

Current persisted concepts:

- periodoServicioId
- rutaVersionId
- inicioProgramado
- finProgramado
- jornadaAntecedenteId
- motivoReprogramacion
- vigente
- timestamps

`vigente` means scheduling record currently superseded/not superseded.

It does NOT mean:
- execution state;
- compliance;
- collection status.

Reprogramming creates another Jornada.

### AsignacionJornada

Historical operational resource configuration.

References:

- Jornada
- VinculoVehiculoEmpresa
- VinculoPersonaEmpresa

Only one open assignment per Jornada.

Reassignment closes the old assignment and creates another.

Historical resource identity is immutable.

## Pending institutional rules

Do not invent answers for these:

- definitive permissions by role;
- definitive authenticated mobile identity;
- exact journey institutional states;
- exact GPS capture interval;
- official fiscalization result catalog;
- deviation/stop thresholds;
- complaint SLA;
- critical-point criteria;
- mandatory CONDUCTOR rule;
- service-period overlap policy;
- route validation authority.

## Scope protection

Do not add unrelated:

- maintenance;
- fuel;
- insurance management;
- mechanical condition;
- billing;
- procurement;
- IoT device management;
- AI;
- advanced optimization.

## Evidence principle

Operational evidence != automatic compliance.

GPS evidence != automatic proof of collection.

Start event != service fulfilled.

Finish event != service fulfilled.

Fiscalizador municipal determines compliance.
## Execution domain — Slice 3B

### EventoEjecucionJornada

Immutable operational evidence associated with a Jornada.

Fields:

- id
- eventoClienteId
- jornadaId
- asignacionJornadaId
- tipoEvento
- capturadoEn
- recibidoEn

tipoEvento accepts only:

INICIO
FIN

Rules:

1. INICIO requires an existing, vigente Jornada.
2. The referenced AsignacionJornada must belong to the Jornada.
3. Only one INICIO may exist per Jornada.
4. FIN requires a previous INICIO.
5. FIN cannot have capturadoEn before the INICIO.
6. Only one FIN may exist per Jornada.
7. FIN may reference a different AsignacionJornada than INICIO.
8. A FIN may be preserved even if planning changed after execution started.
9. Identical retries are idempotent.
10. Reusing eventoClienteId with different content is a conflict.
11. Persisted execution evidence is immutable.
12. capturadoEn is preserved from client evidence.
13. recibidoEn represents first server persistence.
14. Synchronization does not replace the original capture timestamp.

### Offline execution evidence

Mobile execution evidence is persisted locally before network transmission.

Loss of Internet does not prevent local registration of INICIO or FIN.

Pending evidence survives application restart.

Synchronization order preserves:

INICIO
→ FIN

Conflicts preserve local evidence.

No automatic transfer to a successor Jornada is allowed.

### Identity limitation

The system still lacks production enforcement of:

Usuario autenticado
→ PersonaNatural
→ VinculoPersonaEmpresa
→ AsignacionJornada

Therefore CU-13 remains partial.

Do not describe the technical debug execution panel as authenticated driver
identity.

### Evidence semantics

INICIO registrado
!= servicio cumplido.

FIN registrado
!= servicio cumplido.

EventoEjecucionJornada
!= evidencia GPS.

Fiscalizador municipal remains responsible for compliance determination.
## Identity domain - published Slice 3C

Status:
PUBLISHED IMPLEMENTATION — Slice 3C (`fbcf850`).

### Usuario

Usuario is a system-access identity.

Usuario is NOT PersonaNatural.

Usuario references PersonaNatural.

Do not merge authentication credentials into PersonaNatural.

Do not treat FuncionOperativa as a security role.

CONDUCTOR and SUPERVISOR_EMPRESA remain operational functions only.

A Usuario may identify the PersonaNatural acting in the system.

Do not introduce a database rule that assumes one and only one Usuario per
PersonaNatural unless a later institutional rule requires it.

### Authentication boundary

Slice 3C implements only the minimum authenticated identity required by mobile
execution.

It does NOT implement complete CU-02 or CU-03.

No complete role catalog or institutional permission matrix may be invented.

### Execution identity

For authenticated execution evidence:

Usuario autenticado
-> PersonaNatural
-> VinculoPersonaEmpresa
-> AsignacionJornada
-> Jornada

The client may preserve asignacionJornadaId as historical capture context.

The server MUST NOT trust asignacionJornadaId as proof of actor identity.

The server validates that the assignment references a
VinculoPersonaEmpresa belonging to the authenticated PersonaNatural.

### Evidence identity

Future authenticated execution evidence stores the exact Usuario that
authenticated the operation.

Historical Slice 3B evidence must NOT be retroactively attributed to a Usuario.

A historical usuarioId may therefore be null for evidence created before
Slice 3C.

### Offline identity

A newly authenticated mobile event preserves locally:

- eventoClienteId;
- jornadaId;
- asignacionJornadaId;
- usuarioIdCaptura;
- tipoEvento;
- capturadoEn;
- synchronization state.

usuarioIdCaptura is immutable local capture context.

It is NOT sent as a trusted request identity.

The Authorization token determines server identity.

If another Usuario is currently authenticated, pending evidence belonging to a
different usuarioIdCaptura MUST NOT be silently synchronized under that user.

Evidence is never automatically reassigned to another user.

### Scope protection

Slice 3C does NOT include:

- complete user administration;
- role CRUD;
- permission CRUD;
- institutional role matrix;
- password recovery;
- refresh tokens;
- SSO;
- GPS;
- incidents;
- fiscalization;
- automatic compliance;
- unrelated refactors.

CU-13 remains PARTIAL after Slice 3C because RF-10 and the remaining RF-11 GPS
behavior still remain.

## Current domain state after Slice 3C publication

**CONFIRMED**

Slice 3C is published in bcf850.

The operational identity chain implemented for authenticated mobile execution is:

Usuario
→ PersonaNatural
→ VinculoPersonaEmpresa
→ AsignacionJornada
→ Jornada

This resolves the authenticated-actor blocker previously identified for CU-13.

CU-13 nevertheless remains PARTIAL because:

- RF-10 GPS capture is still PENDING;
- the GPS/offline portion of RF-11 is still PARTIAL.

The following domain principle remains mandatory:

GPS evidence != automatic proof of collection or compliance.

For the next increment, GPS/offline is a candidate continuation, not yet an
approved domain design. Do not invent:

- exact GPS capture interval;
- automatic compliance thresholds;
- geofence behavior;
- anomaly rules;
- automatic route-deviation conclusions;
- institutional consequences from GPS evidence.

Those decisions require their own requirements/domain analysis before implementation.

## Slice 4A — Dominio de evidencia GPS

### PosicionGps

Representa una lectura georreferenciada obtenida durante
la ejecución de una jornada.

Atributos:

- captureId.
- jornadaId.
- usuarioId.
- capturedAt.
- receivedAt.
- geometry.
- accuracyMeters.

### Evidencia GPS local

Representa una posición conservada en SQLite antes de
su aceptación por el servidor.

Atributos:

- captureId.
- jornadaId.
- ownerUserId.
- capturedAt.
- latitude.
- longitude.
- accuracyMeters.
- syncStatus.
- error.

### Relaciones

Jornada 1 → N PosicionGps.

Usuario 1 → N PosicionGps.

Cada posición corresponde a una jornada y un usuario autenticado.

### Reglas del dominio

1. Una posición pertenece a una jornada.
2. La jornada debe tener INICIO registrado.
3. La posición debe corresponder al usuario autorizado.
4. La captura termina con FIN local.
5. La identidad no procede del cuerpo HTTP.
6. captureId garantiza idempotencia.
7. capturedAt y receivedAt representan momentos distintos.
8. La precisión se conserva como dato reportado.
9. No se inventan coordenadas.
10. La ausencia de puntos no demuestra ausencia de recolección.
11. Las posiciones históricas no se eliminan por errores de sincronización.

### Límite conceptual

PosicionGps representa evidencia de ubicación.

No representa:
- recolección confirmada;
- cumplimiento de ruta;
- parada fiscalizada;
- incidencia;
- sanción;
- resultado de inspección.

Esas interpretaciones requieren procesos institucionales separados.

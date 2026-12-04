# GAMW — Local Codex Instructions

Versioned project instructions (since the V30 RC consolidation, 2026-12-04) so Claude/Codex can continue on another
machine. Keep this file free of credentials, absolute local paths and runtime state: private machine-specific state lives
only in `.local/` (generated secrets, access sheets, generated seeds, PID, logs, backups) and is never versioned.

## Project

Project:
Plataforma Web y Móvil para la Supervisión, Fiscalización y Trazabilidad
del Servicio de Recolección de Residuos Urbanos mediante Georreferenciación
y Monitoreo GPS para el Gobierno Autónomo Municipal de Warnes.

Institution:
Gobierno Autónomo Municipal de Warnes (GAMW), Santa Cruz, Bolivia.

Methodology / standards:
- PUDS
- UML 2.5 / 2.5.1
- IEEE 830-1998
- APA 7

## Source-of-truth order

For each task use this order:

1. Current user request.
2. `.codex-local/CURRENT_SLICE.md`.
3. Existing production code and tests.
4. `.codex-local/DOMAIN.md` when business/domain rules matter.
5. `.codex-local/ARCHITECTURE.md` when architecture, DB, API or module boundaries matter.
6. `.codex-local/TRACEABILITY.md` when CU/RF/status must be evaluated.

Do NOT read every local context file automatically.

Read only what the current task requires.

Do NOT read the large master context file unless:
- the user explicitly asks;
- CURRENT_SLICE.md explicitly requires it;
- a material ambiguity cannot be solved from code + focused local docs.

## Token-efficiency rules

Be economical with context.

- Inspect targeted files first.
- Prefer `rg`, `git diff`, `git status`, focused file ranges and exact searches.
- Do not dump large directories or entire files unless required.
- Do not repeatedly reread files already inspected.
- Do not restate the entire project in the final response.
- Do not generate long implementation reports unless specifically requested.
- Prefer focused tests before full regression suites.
- Use existing code patterns instead of re-explaining architecture.
- Never create audit/evidence Markdown/TXT files merely to report work.
- Avoid speculative abstractions.

## Mandatory project workflow

Negocio
→ Requisitos
→ Casos de Uso
→ Análisis
→ Diseño
→ Implementación
→ Pruebas
→ Evidencia

Do not jump across layers without a reason.

## Core principles

1. GPS is evidence, not automatic proof of collection.
2. The municipal fiscalizador determines compliance.
3. Technology supports, not replaces, human control.
4. GAMW information must remain institutionally available even if the operator changes.
5. Do not invent contractual obligations.
6. Do not add functionality without institutional justification.
7. Do not turn the product into a generic CRUD system.
8. Preserve historical traceability instead of destructive replacement.

## Business language

Business/domain terminology must be Spanish.

Examples:

Jornada
AsignacionJornada
EmpresaOperadora
PeriodoServicio
PersonaNatural
Vehiculo
Ruta
RutaVersion

Java/TypeScript:
camelCase Spanish business names.

PostgreSQL:
snake_case Spanish business names.

Framework terminology may remain in English.

## Current baseline

Technical release candidate on schema **V30** (Flyway V1–V30). Every published migration is immutable:
never modify V1–V30; any new schema work starts at V31 with an additive migration and explicit PO approval.
The current increment and its status are in `.codex-local/CURRENT_SLICE.md`.

## Repository safety

- Staging and commits happen only when the user requests them.
- Every publication (push, PR, tags, releases) requires explicit user authorization for that delivery.
- Never reset, clean, stash, force-push or rewrite published history.

Never modify or stage:

`docs/context/CONTEXTO_MAESTRO_TALLER_GRADO_GAMW.md` (local historical master context)

Never stage or commit:

`.local/**` (generated secrets, access sheets, generated seeds, PID, logs, dumps, backups, evidence)
`.claude/settings*.json`, `.claude/hooks/**` (local safety configuration of this machine)
`.codex-local/**` except `CURRENT_SLICE.md`, `TRACEABILITY.md`, `DOMAIN.md` and `ARCHITECTURE.md`
(never its credentials, backups, history or one-off scripts)
APKs, JARs, build outputs, `.env` files, database dumps or logs.

## Scope exclusions unless explicitly approved

Do not assume:

- AI
- IoT
- advanced route optimization
- automatic sanctions
- billing
- payments
- mechanical maintenance
- industrial treatment
- botadero internal operation
- full public procurement
- recycling workflows

## Technologies currently approved

Web:
- React
- TypeScript
- Vite
- MapLibre / existing map stack

Backend:
- Java
- Spring Boot
- REST API

Database:
- PostgreSQL
- PostGIS
- Flyway

Mobile:
- Flutter only if an existing project/application is present.

Security:
- current local development security is NOT institutional authentication.

Do not invent production authentication.

## Development security

`SeguridadDesarrolloLocal` is only a local development mechanism.

It must remain:

- explicit profile;
- loopback-only;
- disabled by default;
- stateless;
- protected by the development header/origin rules already implemented.

Never describe it as real institutional authentication.

## Time

Business timezone for GAMW operational date interpretation:

America/La_Paz

Persist temporal instants as:

Instant / timestamptz

Do not use JVM/server default timezone for business-date interpretation.

## Final response

Default final report should be concise and in Spanish.

Report:

- what changed;
- tests actually executed;
- important business/architecture decisions;
- blockers;
- git status.

Do not claim tests were run if they were not run.

Do not claim CU/RF closure beyond what TRACEABILITY.md supports.

## Política vigente de trabajo — GAMW

- El proyecto tiene un único desarrollador.
- Trabajar directamente sobre `main`.
- No crear ramas ni cambiar de rama.
- No exigir Pull Requests.
- No ejecutar staging, commit o push sin instrucción expresa (la publicación requiere autorización por entrega).
- Entornos locales QA/DEMO: `scripts/` (versionado) y `.local/` (estado privado, nunca versionado);
  ver `docs/instalacion/INSTALACION.md` y `docs/qa/RUNBOOK_QA_LOCAL.md`.
- Consultar primero los contextos existentes.
- CURRENT_SLICE.md define el incremento vigente.
- ARCHITECTURE.md define los límites técnicos.
- DOMAIN.md define las reglas y conceptos.
- TRACEABILITY.md define la trazabilidad.
- CONTEXTO_MAESTRO (local, no versionado) conserva el historial y decisiones.

No repetir auditorías generales cuando ya existe evidencia suficiente.
Realizar únicamente verificaciones necesarias para implementar y probar.

No pedir al usuario que repita información documentada.

No implementar funcionalidades fuera del CURRENT_SLICE vigente.

Estado vigente: candidato técnico V30 con desarrollo detenido; pendientes la aceptación PO y la QA física Android
(ver `.codex-local/CURRENT_SLICE.md`). No iniciar incrementos nuevos sin asignación del PO.

Los resultados deben entregarse en español.

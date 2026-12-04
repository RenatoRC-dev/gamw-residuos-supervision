# CiviTraza — Supervisión, fiscalización y trazabilidad del servicio de recolección de residuos

**Proyecto de grado:** *Plataforma Web y Móvil para la Supervisión, Fiscalización y Trazabilidad del Servicio de Recolección
de Residuos Urbanos mediante Georreferenciación y Monitoreo GPS para el Gobierno Autónomo Municipal de Warnes.*

**Caso de estudio:** Gobierno Autónomo Municipal de Warnes (GAMW), Santa Cruz, Bolivia. Metodología PUDS, UML 2.5,
IEEE 830-1998.

> **Estado: candidato técnico de versión (RC) sobre el esquema V30.** El desarrollo está detenido a la espera de la
> aceptación funcional del PO y de la QA física en Android. No existe aprobación institucional del GAMW, despliegue en
> producción ni QA física completada.

**El GPS es evidencia técnica, no prueba automática de recolección: el fiscalizador municipal determina el resultado.**

## Objetivos

- Planificar el servicio (rutas versionadas, periodos, jornadas individuales y colectivas, recursos asignados) con historia
  conservada ante cambios de empresa operadora.
- Registrar la ejecución desde el móvil (INICIO/FIN, GPS nativo, incidencias) con persistencia sin conexión y sincronización.
- Monitorear y consultar trayectorias, intervalos sin muestras y desvíos como datos técnicos descriptivos.
- Apoyar la fiscalización humana: inspecciones, expedientes, acciones correctivas, respuestas empresariales y reclamos.
- Consultar el historial institucional y emitir informes PDF/DOCX trazables.

## Arquitectura

```text
apps/web      React 19 + TypeScript + Vite 8, MapLibre GL JS, Terra Draw (SIG, editor de rutas, tableros, informes)
apps/mobile   Flutter 3.41.8 (Android): captura GPS nativa, cola offline SQLite, sincronización, contexto colectivo
backend       Java 21 + Spring Boot 4.1.2 (API REST, JWT HS256, RBAC), Flyway V1–V30, PDFBox/POI (PDF/DOCX)
PostgreSQL 16 + PostGIS 3.7 (geometrías EPSG:4326, disparadores de integridad histórica, rol de ejecución mínimo)
scripts/      instalación, QA, DEMO territorial, simulador GPS finito, verificación (PowerShell, Python, Node)
docs/         contexto PUDS, requisitos, QA, UI/UX, instalación, procedencia de datos
```

Paquetes funcionales: administración (identidad, RBAC), planificación territorial y programación, ejecución operativa,
monitoreo GPS y trazabilidad, fiscalización, incidencias y acciones correctivas, reclamos y puntos críticos, historial,
reportes e indicadores (31 casos de uso de la línea base funcional).

## Instalación rápida (Windows)

Prerrequisitos: Git, JDK 21, Node.js 22.18 (npm 10.9), Python 3.11+, Docker Desktop; Flutter 3.41.8 y Android SDK para
el móvil. Guía completa, otras plataformas y solución de problemas: **[docs/instalacion/INSTALACION.md](docs/instalacion/INSTALACION.md)**.

```powershell
git clone https://github.com/RenatoRC-dev/gamw-residuos-supervision.git
cd gamw-residuos-supervision
Set-ExecutionPolicy -Scope Process Bypass

.\scripts\Configurar.ps1 -Entorno QA                                  # QA sintético
.\scripts\Configurar.ps1 -Entorno DEMO -FechaReferencia 2026-12-04    # DEMO territorial municipal

.\scripts\Iniciar.ps1 -Entorno QA        # web http://127.0.0.1:15173/acceso · API :18080 · BD gamw_qa_local
.\scripts\Iniciar.ps1 -Entorno DEMO      # web http://127.0.0.1:15174/acceso · API :18081 · BD gamw_demo_local
.\scripts\Estado.ps1
.\scripts\Detener.ps1
```

La configuración genera secretos aleatorios locales y hojas de acceso en `.local/` (ignorado por Git):
`.local/qa/ACCESOS_QA_LOCAL.md` y `.local/demo/ACCESOS_DEMO.md`. **Nunca se versionan credenciales.**

## Roles principales

| Rol | QA | DEMO |
|---|---|---|
| Administrador municipal | `qa_a1` | `mvaca` |
| Autoridad municipal (consulta) | `qa_a2` | `jrojas` |
| Inspector / fiscalizador municipal | `qa_a3` | `rsalvatierra` |
| Supervisor de empresa operadora (por periodo) | `qa_a4`, `qa_a4b` | `dgarcia`, `srocha` |
| Conductor (solo móvil) | `qa_a5`, `qa_a5b` | `eflores`, `farteaga`, `jsaucedo`, `rortiz`, `ghurtado`, `mcespedes`, `nzabala` |

Son cuentas ficticias con perfiles técnicos de prueba, **no roles institucionales aprobados**.

## DEMO territorial: siete circuitos ilustrativos

| Código | Circuito |
|---|---|
| WAR-C01 | Centro y mercados |
| WAR-C02 | Norte, Las Barreras y Azuzaquí |
| WAR-C03 | Integración del Norte y Valle Sánchez |
| WAR-C04 | Satélite Norte |
| WAR-C05 | Pentaguazú 1, 2 y 3 |
| WAR-C06 | Juan Pablo II y Buena Fe |
| WAR-C07 | Clara Chuchío y accesos residenciales |

Siete vehículos recolectores con sus conductores responsables, en dos empresas ficticias. Incluye 30 colectivas
históricas (210 servicios), una colectiva actual de siete vehículos, siete colectivas futuras sin ejecución ni GPS,
≈183 000 muestras GPS sintéticas y fiscalización, correctivas y reclamos de demostración. Las geometrías por calles
(OSM/OSRM) están cacheadas en el repositorio; las teselas del mapa base requieren Internet. Procedencia y ODbL:
[docs/datos/PROCEDENCIA_Y_LICENCIAS.md](docs/datos/PROCEDENCIA_Y_LICENCIAS.md).

Simulador GPS finito y explícito (siete vehículos, reloj real, una sola instancia; nunca arranca solo):

```powershell
.\scripts\demo\Simulador.ps1 -Accion Preparar
.\scripts\demo\Simulador.ps1 -Accion Iniciar      # Estado | Pausar | Reanudar | Detener
```

## Aplicación móvil

```powershell
.\scripts\movil\Construir-Apk.ps1 -Analizar       # pub get, analyze, test y APK debug hacia http://127.0.0.1:18080/api
adb reverse tcp:18080 tcp:18080                   # dispositivo por USB
```

Producción exige HTTPS y una URL institucional que no forma parte de este repositorio. Protocolo de QA física:
[docs/qa/QA_FISICA_REDMI_15C_CU13_CU14.md](docs/qa/QA_FISICA_REDMI_15C_CU13_CU14.md) (pendiente).

## Pruebas

```powershell
cd backend; .\mvnw.cmd test; .\mvnw.cmd -Ppostgres-integration verify   # integración con PostgreSQL 16 efímero (GAMW_PG_BIN)
cd ..\apps\web; npm ci; npm test; npm run build
cd ..\mobile; flutter test
```

CI de GitHub Actions: `.github/workflows/verify.yml`, `browser-e2e.yml`, `android-emulator-qa.yml`.

## Documentación

- Entornos locales y operación diaria: [docs/qa/RUNBOOK_QA_LOCAL.md](docs/qa/RUNBOOK_QA_LOCAL.md)
- Cobertura de los 31 CU: [docs/qa/MATRIZ_COBERTURA_31_CU.md](docs/qa/MATRIZ_COBERTURA_31_CU.md) ·
  territorial: [docs/qa/MATRIZ_COBERTURA_TERRITORIAL_DEMO.md](docs/qa/MATRIZ_COBERTURA_TERRITORIAL_DEMO.md)
- Preparación de CODE FREEZE: [docs/qa/CODE_FREEZE_READINESS.md](docs/qa/CODE_FREEZE_READINESS.md)
- Jornada colectiva (CR-JOR-01): [docs/requisitos/CR_JORNADA_COLECTIVA.md](docs/requisitos/CR_JORNADA_COLECTIVA.md)
- Estándar de producto y matriz de pantallas: [docs/ui-ux/](docs/ui-ux/)
- Línea base funcional y contexto PUDS: [docs/context/00_README.md](docs/context/00_README.md)
- Continuidad para agentes (Claude/Codex): `AGENTS.md`, `.claude/CLAUDE.md`, `.codex-local/CURRENT_SLICE.md`,
  `.codex-local/TRACEABILITY.md`

## Limitaciones vigentes

- Sin aprobación institucional del GAMW ni del PO; sin despliegue de producción ni autenticación institucional definitiva.
- QA física en Android pendiente; las pruebas móviles automatizadas y el simulador usan GPS simulado.
- Catálogos institucionales (resultados de fiscalización, verificación, valoración de reclamos), indicadores oficiales,
  delegación productiva de roles, CU-25 y CU-31 conservan sus bloqueos documentados.
- Circuitos DEMO ilustrativos: sin polígonos distritales oficiales ni cobertura operativa completa de los once distritos.
- Mapa base y enrutamiento públicos solo para QA/DEMO de bajo volumen.

# Preparación para CODE FREEZE — GAMW (F7)

Revisión acotada y de solo lectura (2026-11-26). No se modificó código de producción, migraciones, roles, políticas ni suites de prueba.
**Verificación técnica automatizada ≠ aceptación institucional.** Ningún CU está aceptado por el GAMW.

## 1. Baseline exacto

| Elemento | Valor |
|---|---|
| Rama | `feat/gamw-checkpoint-fiscalizacion-20261109` |
| SHA de código congelable | `19348b72c30242791ae0f1ab47aff6f655fa0308` (`19348b7`) |
| Árbol de trabajo | limpio en archivos versionados; solo quedan sin versionar exclusiones locales (informes de auditoría en la raíz, `backend/dev/`, `apps/mobile/integration_test/*`) |
| Migraciones Flyway | V1–V21 publicadas e inmutables; ninguna nueva en este corte |
| CI `19348b7` | Engineering foundation [45907397406](https://github.com/RenatoRC-dev/gamw-residuos-supervision/actions/runs/45907397406) **PASS** · Browser E2E (isolated) [45907397301](https://github.com/RenatoRC-dev/gamw-residuos-supervision/actions/runs/45907397301) **PASS** |
| CI `834ed7c` (CU-03) | Engineering [45906725618](https://github.com/RenatoRC-dev/gamw-residuos-supervision/actions/runs/45906725618) **PASS** · Browser E2E [45906725538](https://github.com/RenatoRC-dev/gamw-residuos-supervision/actions/runs/45906725538) **PASS** |
| Android emulador (QA técnica) | último run [44544582821](https://github.com/RenatoRC-dev/gamw-residuos-supervision/actions/runs/44544582821) sobre `55f87d6` **PASS**; desde entonces solo cambió Dart de `panel_incidencias` (fuera de las rutas que disparan ese workflow; cubierto por `flutter test` en Engineering foundation) |

## 2. Evidencia por capa (sin QA física)

| Capa | Evidencia vigente |
|---|---|
| Backend | surefire 99/99; integración PostgreSQL/PostGIS aislada 347/347 (2 omitidas: dispositivo físico), local 2026-11-26 y en CI; variantes con rol no propietario (`*EjecucionNoPropietariaIT`) |
| Base de datos | Flyway V1–V21 limpio en BD efímera; triggers sin borrado/sin deshacer (V20/V21, `IntegridadHistoricaIT`) |
| Web | `npm test` (vitest) y `vite build` en CI; E2E Chromium real bajo JWT (`*NavegadorIT` de Browser E2E) |
| Flutter/móvil | `flutter analyze` + `flutter test` en CI; emulador Android con GPS **sintético** |
| QA física | **NO ejecutada** (diferida): GPS nativo real, batería, segundo plano, HyperOS/fabricantes, CA-4A-21 (`QA_FISICA_REDMI_15C_CU13_CU14.md`) |

## 3. Clasificación de los 31 CU

| Clase | Cant. | CU |
|---|---|---|
| Técnicamente completo (IMPLEMENTED técnico) | 10 | 01, 04, 05, 06, 07, 11, 12, 22, 24, 29 |
| Parcial | 18 | 02, 03, 09, 10, 13, 14, 15, 16, 17, 18, 19, 20, 21, 23, 26, 27, 28, 30 |
| Bloqueado institucionalmente | 3 | 08 (estructura territorial sin fuentes), 25 (reporte ciudadano sin política), 31 (bitácora sin permiso aprobado) |

Detalle fila por fila: `docs/qa/MATRIZ_COBERTURA_31_CU.md` §4 y §10–§35. La mayoría de los PARTIAL lo son por decisiones institucionales (D1, PENDING-04/05/06/07/09/10/11/12), no por defectos.

## 4. Bloqueadores técnicos de release (seguridad, integridad, flujo central)

**Ninguno demostrado.** Flujo central verificado de extremo a extremo con JWT: planificación A4 (CU-11/12/24) → ejecución móvil A5 con GPS offline/sync (CU-13, emulador) → monitoreo/trayectoria/revisión GPS A3 (CU-15–19) → inspección y expediente (CU-20/21) → correctivas A4/A3 (CU-22/23) → historial (CU-29). Autorización deny-by-default, concesiones evaluadas por petición (revocación inmediata con JWT vigente), CSRF/Bearer explícito, 503 sin escritura parcial y antecedentes inmutables están verificados.

## 5. Evaluaciones explícitas

- **CU-09 (discrepancia funcional de actor, NO conforme con el baseline):** el baseline nombra a **A4** como iniciador; el código solo permite gestión municipal (`RUTAS_GESTIONAR`, ámbito municipal). CU-09 **no** se considera cumplido: la discrepancia requiere validación institucional (D1) antes de ajustar código o baseline. Es **restrictiva** (no expone escritura a la empresa), por lo que no constituye riesgo de seguridad ni de integridad. Limitación técnica real: la escritura de rutas solo tiene pruebas en modo `desarrollo-local` (`RutasReferenciaIT`) y no hay E2E bajo JWT; las rutas de los flujos E2E se siembran por SQL. **No bloqueante**; se documenta como brecha de verificación.
- **CU-31 (autorización bloqueada):** `AutorizacionBitacora` exige `BITACORA_CONSULTAR`, que **no existe** en el catálogo aprobado (CHECK de `concesion_permiso`); nadie puede obtenerlo, así que el endpoint está denegado por defecto (`BitacoraAutorizacionIT`). Lógica verificada solo con doble de autorización. Habilitarlo exige aprobación D1 + migración de catálogo + retención (RN-CU-31-05). Bloqueo **institucional**, correcto por diseño; **no bloqueante** para el freeze. Estado único: **INSTITUTIONALLY BLOCKED** en la matriz y en la trazabilidad local.

## 6. Limitaciones aceptadas (no bloqueantes)

1. **CU-02 cambio de nombre sin idempotencia:** no lleva `solicitudId`; un reenvío idéntico se audita dos veces. Aceptado como limitación; no se implementa (MATRIZ §34).
2. Nombres históricos no inmutables: razón social, placa y persona muestran el maestro vigente (CU-29).
3. Umbrales GPS provisionales y explícitos (CU-17/18/19); los institucionales siguen pendientes (PENDING-04).
4. Lienzo de mapa/teselas y marcadores WebGL no verificados por DOM (CU-16).
5. Fotos/anexos (CU-20/26), validación de puntos críticos (CU-28) y provisión de cuentas (CU-02) apagados por configuración hasta aprobar la política.
6. Encabezado de la matriz con un conteo histórico (8/19/3/1); el vigente es el de §2 (10/18/3/0).

## 7. Pendientes institucionales (separados de defectos)

D1 (actores y permisos de producción, A4 en CU-06/07/09/15/16, BITACORA_CONSULTAR) · PENDING-12 (roles, delegación, administradores) · PENDING-05 (catálogo de resultados CU-21) · PENDING-07 (categorías de verificación CU-23) · PENDING-04 (umbrales GPS) · PENDING-06 (categorías de incidencias) · PENDING-09 (fotografías) · PENDING-10 (validación CU-28) · PENDING-11 (indicadores oficiales) · fuentes territoriales (CU-08) · política pública (CU-25).
Principios preservados: el GPS es evidencia técnica, no prueba de recolección; el fiscalizador municipal decide; continuidad histórica institucional sin borrado.

## 8. QA diferida

Campaña física en dispositivo real (Redmi 15C): GPS nativo, batería, segundo plano, reinicio, fabricantes y CA-4A-21. Validación en campo de puntos de control y geocercas (CU-10). Ninguna se declara ejecutada.

## 9. Artefactos mínimos para la ingeniería inversa

| Vista | Fuentes |
|---|---|
| APIs | controladores `backend/src/main/java/**/api/*Controller.java`; `shared/security/*` (`SecurityConfiguration`, JWT, CSRF); manejadores de errores (`Manejador*`) |
| Dominio | `modules/**/dominio` y `modules/**/aplicacion` (p. ej. `GestionarJornadas`, `PlanificarJornadasOperador`, `GestionarFiscalizacion`, `GestionarActuaciones`, `GestionarReclamos`, `AdministrarIdentidad`, `PermisosDelegables`, `AutorizacionMunicipal/Operador`) |
| Base de datos | `backend/src/main/resources/db/migration/V1–V21` (esquema, PostGIS, catálogos CHECK, triggers de inmutabilidad) |
| Componentes | Web `apps/web/src` (páginas `Pagina*.tsx`, cliente `requestJson`, mapas MapLibre); móvil `apps/mobile/lib` (sesión, ejecución, SQLite/cola, `ServicioCapturaGps.kt`); módulos backend por paquete |
| Despliegue | `backend/pom.xml`, `apps/web/package.json`/`vite.config`, `apps/mobile/pubspec.yaml`, `.github/workflows/verify.yml`, `browser-e2e.yml`, `android-emulator-qa.yml` |
| Trazabilidad CU | `docs/context/GAMW_BASELINE_FUNCIONAL_CU01_CU31_v1_0.md`, `docs/context/04_REQUIREMENTS_TRACEABILITY_GAPS.md`, `docs/qa/MATRIZ_COBERTURA_31_CU.md`, este documento |

## 10. Recomendación

**Estado: CODE FREEZE condicional DECLARADO.** El baseline de código de producción `19348b7` queda congelado para la documentación de tesis (ingeniería inversa). Es un **GO condicional para ingeniería inversa**, **no** una aceptación institucional ni una declaración de preparación para producción. Los commits posteriores a `19348b7` que solo cambian documentación no alteran el baseline de código. Condiciones: (a) no se fusiona código nuevo salvo correcciones de defectos demostrados, con CI verde; (b) los pendientes institucionales y la QA física se mantienen declarados como tales; (c) la brecha de verificación JWT de CU-09 y la limitación de CU-02 se citan como limitaciones conocidas. Siguiente paso: ingeniería inversa a partir de §9 (vistas de API, dominio, BD, componentes y despliegue), sin generar todavía diagramas.


## Excepción de producto PO — UX-02.3 (2026-12-02)

El PO autorizó RBAC funcional exclusivamente en QA local aislado. El árbol incorpora V22–V23 y servicios/interfaz de roles, adicionales, exclusiones y lotes auditados, con activación apagada por defecto y frontera loopback/base QA/perfil explícito. No es publicación ni aprobación GAMW. El freeze `19348b7` queda como baseline histórico; no se afirma que el árbol actual tenga idéntico código. V1–V21, políticas institucionales y catálogos oficiales no cambian. D1/PENDING-12 y el estado de aceptación de los CU permanecen pendientes. Detalle: [UX-02.3](../ui-ux/UX-02.3_RBAC_QA_FUNCIONAL.md).

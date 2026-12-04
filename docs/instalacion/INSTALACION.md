# Instalación reproducible de CiviTraza (QA y DEMO locales)

Guía para reproducir el producto completo en un equipo limpio a partir del repositorio. Los entornos que se crean son
**locales y sintéticos**: no son producción ni implican aprobación del GAMW.

## 1. Plataforma soportada

| Plataforma | Estado |
|---|---|
| Windows 10/11 x64 + PowerShell 5.1 o 7 + Docker Desktop (motor Linux) | **Flujo principal**, verificado con un clon limpio |
| Linux / macOS | **No verificado.** Los scripts de `scripts/` son PowerShell; ver §9 para los equivalentes manuales |

## 2. Prerrequisitos

| Herramienta | Versión | Uso |
|---|---|---|
| Git | 2.4x o superior | clonar |
| JDK | **21** (`JAVA_HOME` o `java` en el PATH) | backend Spring Boot 4.1.2; Maven se descarga con el Wrapper |
| Node.js / npm | **22.18.0** (`apps/web/.node-version`), npm 10.9 | web React 19 + Vite 8, scripts de siembra |
| Python | 3.11 o superior | preparación de QA |
| Docker Desktop | con `docker compose` | PostgreSQL 16 + PostGIS 3.7 (`postgis/postgis:16-3.7`) |
| Flutter | **3.41.8** estable (Dart incluido) | aplicación móvil (opcional para web/API) |
| Android SDK | platform-tools, build-tools y plataforma 36, Android Studio o cmdline-tools | APK y depuración USB |
| PostgreSQL 16 (binarios) | solo para las pruebas de integración (`GAMW_PG_BIN`) | arnés efímero `postgres-integration` |

Conexión a Internet: necesaria para descargar dependencias (Maven Central, npm, pub.dev, imagen Docker) y para las
**teselas del mapa base** (OpenStreetMap). Las geometrías de las rutas DEMO están **cacheadas en el repositorio**: la
instalación no consulta servicios de enrutamiento.

## 3. Instalación en un comando por entorno

```powershell
git clone https://github.com/RenatoRC-dev/gamw-residuos-supervision.git
cd gamw-residuos-supervision
Set-ExecutionPolicy -Scope Process Bypass

.\scripts\Configurar.ps1 -Entorno QA                                  # QA sintético
.\scripts\Configurar.ps1 -Entorno DEMO -FechaReferencia 2026-12-04    # DEMO territorial de referencia
```

`Configurar.ps1` ejecuta, de forma idempotente:

1. Comprueba Java 21, Node ≥ 22, npm, Docker, Git y Python.
2. `npm ci` en `apps/web` (lockfile versionado).
3. `backend\mvnw.cmd -DskipTests package` y copia el JAR a `.local/qa/residuos-qa.jar`.
4. `scripts/qa/preparar.py`: genera en `.local/qa` secretos aleatorios (contraseñas de BD, secreto JWT, clave QA),
   `compose.yml`, `entorno.json`, `instancia.json`, el seed QA determinista y la hoja de accesos local.
5. Levanta PostGIS con Docker y arranca el backend: **Flyway aplica V1–V30** sobre la base vacía.
6. Siembra: QA (`Sembrar-Qa.ps1`) o DEMO (`Sembrar-Demo.ps1`: base heredada + escenario territorial).
7. `Estado.ps1`: versión Flyway, health y web.

Accesos generados (no versionados): `.local/qa/ACCESOS_QA_LOCAL.md` y `.local/demo/ACCESOS_DEMO.md`.

## 4. Arranque, estado y parada

```powershell
.\scripts\Iniciar.ps1 -Entorno QA      # http://127.0.0.1:15173/acceso · API :18080
.\scripts\Iniciar.ps1 -Entorno DEMO    # http://127.0.0.1:15174/acceso · API :18081
.\scripts\Estado.ps1
.\scripts\Detener.ps1                  # conserva volúmenes y datos
```

| Entorno | Web | API | Base |
|---|---|---|---|
| QA | 15173 | 18080 | `gamw_qa_local` |
| DEMO | 15174 | 18081 | `gamw_demo_local` |
| PostGIS | — | — | `127.0.0.1:55433` (contenedor `gamw-qa-local-db`) |

Los scripts nunca detienen procesos ajenos: si un puerto está ocupado por otro programa, informan y abortan.

### Puertos o contenedor distintos (otra instalación en la misma máquina)

Antes de la **primera** configuración, defina las variables; quedan registradas en `.local/qa/instancia.json`:

```powershell
$env:GAMW_DB_CONTENEDOR='civitraza2-db'; $env:GAMW_COMPOSE_PROYECTO='civitraza2'
$env:GAMW_DB_VOLUMEN='civitraza2_datos'; $env:GAMW_DB_RED='civitraza2_red'; $env:GAMW_DB_PUERTO='55499'
$env:GAMW_QA_API_PUERTO='18090'; $env:GAMW_QA_WEB_PUERTO='15183'
$env:GAMW_DEMO_API_PUERTO='18091'; $env:GAMW_DEMO_WEB_PUERTO='15184'
.\scripts\Configurar.ps1 -Entorno DEMO -FechaReferencia 2026-12-04
```

Plantilla: [`scripts/plantillas/instancia.example.json`](../../scripts/plantillas/instancia.example.json).

## 5. Configuración

| Ámbito | Dónde | Plantilla |
|---|---|---|
| Backend QA/DEMO (BD, Flyway, rol de ejecución, JWT, puerto) | `.local/qa/entorno.json` (generado) | [`scripts/plantillas/entorno.local.example.json`](../../scripts/plantillas/entorno.local.example.json) |
| Backend de desarrollo genérico (`compose.dev.yml`, puerto 5433) | `backend/.env` | [`backend/.env.example`](../../backend/.env.example) |
| Web (API, proxy, mapa base, enrutamiento, encuadre) | variables `VITE_*` / `.env.local` | [`apps/web/.env.example`](../../apps/web/.env.example) |
| Móvil (URL de API, teselas, intervalo GPS) | `--dart-define` / `--dart-define-from-file` | [`apps/mobile/dart-defines.example.json`](../../apps/mobile/dart-defines.example.json) |

Variables del backend: `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `SPRING_FLYWAY_USER`, `SPRING_FLYWAY_PASSWORD`,
`GAMW_FLYWAY_LOCATIONS`, `GAMW_ROL_EJECUCION`, `GAMW_JWT_SECRET`, `GAMW_JWT_DURATION`, `GAMW_JWT_ISSUER`,
`SERVER_ADDRESS`, `SERVER_PORT`. Mapa: `VITE_MAP_TILES_URL` (por defecto en QA/DEMO
`https://tile.openstreetmap.org/{z}/{x}/{y}.png`), `VITE_MAP_STYLE_URL`, `VITE_ROUTING_URL` (por defecto el servidor público de
demostración OSRM, solo para el editor de rutas; **no apto para producción**). Sin mapa base, las geometrías propias siguen
visibles sobre fondo neutro con aviso.

### Roles de base de datos

- **Propietario de las migraciones** (`postgres` en QA/DEMO): Flyway crea el esquema V1–V30, extensiones PostGIS,
  funciones y disparadores de integridad histórica.
- **Rol de ejecución** (`gamw_qa_runtime`): sin propiedad ni superusuario; recibe privilegios mínimos mediante el
  callback `classpath:db/privilegios` (`afterMigrate.sql`). Ver [RUNBOOK_INT04_ROLES_BD.md](../despliegue/RUNBOOK_INT04_ROLES_BD.md).
- **Siembra QA/DEMO**: se ejecuta como propietario, dentro de transacciones, sin desactivar disparadores ni restricciones.

## 6. Datos QA y DEMO

**QA** (determinista, fechas fijas 2025-11-20 … 2026-12-04): cuentas `qa_a1` (administración), `qa_a2` (autoridad),
`qa_a3` (inspector/fiscalizador), `qa_a4`/`qa_a4b` (supervisores de dos empresas aisladas), `qa_a5`/`qa_a5b`
(conductores); periodos, vehículos, personal, rutas con versiones, servicios con antecedentes y sucesoras, GPS,
incidencias, inspecciones, correctivas, reclamos y perfiles RBAC. Servicio reservado para la QA física Android:
`qa_a5b` / `SYNTHETIC-QA-B` / `jornada-b-sucesora`.

**DEMO** (ficticio, nunca datos reales del GAMW):

1. Base heredada de demostración (`generar-demo.mjs`): dos empresas ficticias, personas, cuentas, flota, rutas históricas.
2. Escenario territorial (`generar-demo.mjs --territorial --aplicar`) sobre siete circuitos con geometrías por calles
   cacheadas (`scripts/demo/datos/rutas-territoriales.json`). Línea base de referencia: 30 colectivas históricas
   (210 servicios), 1 colectiva actual de 7 vehículos, 7 colectivas futuras (49 servicios sin ejecución ni GPS),
   ≈183 092 muestras GPS sintéticas, 35 incidencias, 40 inspecciones, 40 reclamos, 15 candidatos a punto crítico sin
   validar, 20 correctivas, 12 respuestas, 42 puntos de control y 14 geocercas ilustrativas.

Opciones de fecha: `-FechaReferencia 2026-12-04` reproduce el conjunto de referencia; sin parámetro, la **primera**
siembra usa la fecha actual (America/La_Paz) y las siguientes no cambian nada. En ambos modos la base heredada se siembra
dos días antes de la fecha base, a las 23:00 (como en el conjunto de referencia), para que sus turnos no se solapen con las
colectivas territoriales. La colectiva actual no trae GPS sembrado: sus posiciones las produce el simulador.

Verificación posterior (solo lectura): `node scripts/demo/verificar-territorial-api.mjs` (colectiva de 7 vehículos, mapa del
día, aislamiento entre empresas, 10 exportaciones PDF/DOCX en `.local/demo/verificacion/territorial`). La siembra es idempotente, valida la
etiqueta del contenedor, el nombre de la base y el esquema V30, y nunca borra ni recrea una base. No existe opción de
borrado automático.

Simulador GPS DEMO finito: ver [RUNBOOK_QA_LOCAL.md](../qa/RUNBOOK_QA_LOCAL.md#simulador-gps-demo-finito-explícito).

## 7. Aplicación móvil (Flutter 3.41.8)

```powershell
cd apps/mobile
flutter pub get --enforce-lockfile
flutter analyze
flutter test
flutter build apk --debug --dart-define=GAMW_API_URL=http://127.0.0.1:18080/api --dart-define=GAMW_MAP_TILES_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
# o bien: ..\..\scripts\movil\Construir-Apk.ps1 -Analizar
```

- **USB (recomendado en desarrollo):** `adb reverse tcp:18080 tcp:18080`; la app usa `http://127.0.0.1:18080/api`.
- **Red local:** compilar con `GAMW_API_URL=http://<IP_DEL_EQUIPO>:18080/api` y arrancar el backend escuchando en esa
  interfaz; HTTP en claro solo para desarrollo. El cliente restringe HTTP a loopback salvo configuración explícita.
- **Producción:** exige HTTPS y una URL institucional que no forma parte de este repositorio.
- Permisos Android declarados: `INTERNET`, `ACCESS_NETWORK_STATE`, `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`,
  `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION` y `POST_NOTIFICATIONS` (captura en servicio de primer plano).
  La conectividad, el GPS y la cola de sincronización son independientes.
- El APK se genera desde el código; no se versionan APK. **La QA física (Redmi 15C) sigue pendiente**:
  [QA_FISICA_REDMI_15C_CU13_CU14.md](../qa/QA_FISICA_REDMI_15C_CU13_CU14.md).

## 8. Pruebas

```powershell
cd backend; .\mvnw.cmd test                                                     # unitarias
$env:GAMW_PG_BIN='C:/Program Files/PostgreSQL/16/bin'                           # binarios PostgreSQL 16 (+PostGIS)
.\mvnw.cmd -Ppostgres-integration verify                                        # integración: clúster efímero propio
cd ..\apps\web; npm test; npm run build                                         # web
npx playwright install chromium                                                 # E2E (los lanza el arnés Maven *NavegadorIT)
cd ..\mobile; flutter test
```

Las pruebas de integración crean un clúster PostgreSQL efímero propio y nunca usan `gamw_qa_local`/`gamw_demo_local`.

## 9. Equivalentes manuales (Linux/macOS, no verificados)

```sh
python3 scripts/qa/preparar.py                      # genera .local/qa (requiere spring-security-crypto en ~/.m2: compile antes)
docker compose -f .local/qa/compose.yml up -d --wait
(cd backend && sh ./mvnw -DskipTests package)
# exportar las variables de .local/qa/entorno.json y ejecutar:
java -jar backend/target/residuos-0.0.1-SNAPSHOT.jar --server.port=18080 --spring.profiles.active=qa-rbac-local --gamw.rbac.qa-habilitado=true
docker cp .local/qa/seed.sql gamw-qa-local-db:/tmp/seed.sql && docker exec gamw-qa-local-db psql -X -U postgres -d gamw_qa_local -v ON_ERROR_STOP=1 -f /tmp/seed.sql
(cd apps/web && npm ci && BACKEND_PROXY_TARGET=http://127.0.0.1:18080 npx vite --host 127.0.0.1 --port 15173)
```

## 10. Solución de problemas

| Síntoma | Causa probable / acción |
|---|---|
| `Puerto N ocupado por otro programa` | Otro proceso usa el puerto: liberarlo o configurar otra instancia (§4). |
| `Se exige V30` al sembrar | Arranque el backend del entorno primero (`Iniciar.ps1`). |
| Backend sin health | Revisar `.local/qa/backend-error.log` o `.local/demo/backend-demo-error.log`. |
| `Falta spring-security-crypto` | Compile el backend (`Configurar.ps1`) antes de preparar. |
| Mapa sin calles | Sin acceso a las teselas: las capas propias siguen visibles con aviso. |
| 401 tras recargar la web | Esperado: el JWT vive en memoria; volver a ingresar. |
| Error de Flyway | Conservar base y logs; no reparar checksums ni editar migraciones publicadas. |

# Entorno QA local persistente — GAMW

Preparado el 2026-12-01, zona `America/La_Paz`. **SYNTHETIC QA DATA** en una base exclusiva. No constituye aceptación institucional ni habilita políticas pendientes. Baseline histórico congelado `19348b7`; HEAD documental inspeccionado `e8d558e`. UX-02.3 incorpora el cambio de producto autorizado por PO: RBAC funcional deshabilitado por defecto, activado exclusivamente en esta QA. No equivale a aprobación GAMW ni a publicación de código.

La rama encontrada es `feat/gamw-checkpoint-fiscalizacion-20261109`; se conservó porque la instrucción local prohíbe cambiar de rama. No hubo staging, commits, push, cambios de rama, CI ni catálogos oficiales. UX-02.3 agrega código y V22–V23 conforme a la autorización PO; V1–V21 permanecen intactas.

## Servicios y persistencia

| Servicio | Dirección / identidad | Versión / estado inicial |
|---|---|---|
| Web Vite | http://127.0.0.1:15173/acceso | Vite 8.3.6, Node 22.18.0; PID 29524 |
| Backend | http://127.0.0.1:18080/api/technical/health | Spring Boot 4.1.2, Java 21.0.3; PID 32100 |
| PostgreSQL/PostGIS | `127.0.0.1:55433`, BD `gamw_qa_local` | PostgreSQL 16.15, PostGIS 3.7.0; saludable |
| Contenedor BD | `gamw-qa-local-db` | `a15ae9d63e3ea2fdd2bc4ff6586201edddf264d328f918d69d9d49b075307091` |
| Imagen BD | `postgis/postgis:16-3.7` | digest `sha256:2b64f8afdd8bc18bad6de68dc2a8b59bb37f20bbe2eb6a63f0a1f05671d29a66` |
| Proyecto Compose | `gamw-qa-local` | label `com.docker.compose.project=gamw-qa-local` |
| Red | `gamw_qa_local_red` | bridge, exclusiva de QA |
| Volumen | `gamw_qa_local_datos` | `/var/lib/postgresql/data`; conservar siempre |
| Label propio | `bo.gob.warnes.gamw.environment=synthetic-qa-local` | contenedor, red y volumen; contenedor además `bo.gob.warnes.gamw.baseline=19348b7` |

Todos los puertos se publican únicamente en loopback. Web y Java corren en procesos Windows independientes, con ventana oculta y logs separados. Permanecen al cerrar Codex; no se configuró autoarranque Windows. Docker usa `restart: unless-stopped`; tras reiniciar Windows, iniciar Docker Desktop y ejecutar el comando siguiente. Los PID cambian al reiniciar: consultar `.local/qa/backend.pid`, `web.pid` y `servicios.json`.

La base persiste aunque se detengan o recreen servicios. Las cuentas, concesiones y modificaciones manuales se conservan. El seed no restablece claves, permisos revocados ni registros modificados durante QA.

## Reanudar

Desde la raíz del repositorio en PowerShell:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .local/qa/Iniciar-Qa.ps1
Start-Process http://127.0.0.1:15173/acceso
```

El script verifica propiedad de los procesos antes de reutilizar puertos, levanta Compose con `up -d --wait`, espera health y registra PID. No sustituye procesos ajenos. La configuración y scripts están en `.local/qa/`, ya ignorada por Git. No hace falta reconstruir ni resembrar para cada sesión.

Comandos de arranque subyacentes (las variables privadas se cargan desde `entorno.json`, nunca se copian al repositorio):

```powershell
docker compose -f .local/qa/compose.yml up -d --wait
# Java, desde .local/qa, con el entorno cargado por Iniciar-Qa.ps1:
& 'C:\Program Files\Java\jdk-21\bin\java.exe' -jar residuos-qa.jar --debug=false --logging.level.root=INFO --spring.config.import=optional:file:qa-no-env.properties --spring.profiles.active=qa-rbac-local --gamw.rbac.qa-habilitado=true --gamw.administracion.provision-manual-habilitada=false --gamw.puntos-criticos.validacion-habilitada=false --gamw.evidencias.fotografias-habilitadas=false --gamw.reclamos.anexos-habilitados=false
# Vite, desde apps/web, con ese mismo entorno:
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 15173 --strictPort
```

El arranque recomendado es el primer script, que desacopla procesos. El JAR local se construyó con `backend\mvnw.cmd -q -DskipTests package` y se copió a `.local/qa/residuos-qa.jar`; no incluye cambios de producción. El proxy Vite apunta al backend QA. El mapa utiliza un estilo local vacío para mostrar geometrías sin depender de teselas externas; no se verificó cartografía oficial.

## Accesos, fixtures y seguridad

Consultar **solo localmente** `.local/qa/ACCESOS_QA_LOCAL.md`: nombres de cuenta, clave compartida solicitada, URLs e IDs principales. `manifest-fixtures.json` contiene los IDs y relaciones de los registros sembrados; `fixtures.json` identifica empresas, períodos y jornadas. `config.json` y `entorno.json` contienen secretos exclusivamente locales: no adjuntarlos ni versionarlos.

Se usa el login JWT existente, sin `desarrollo-local`, cabecera de bypass ni modificación de seguridad. El perfil `qa-local` no agrega código ni habilita autenticación alternativa. A1/A2/A3 son representaciones sintéticas mediante permisos técnicos existentes, **no roles institucionales aprobados**. A1 recibe concesiones y facultades de delegación de prueba; A2 consultas; A3 consultas e intervención técnica. A4 tiene seis permisos por su período actual, con histórico dentro de ese mismo período; no recibe acceso a su período 2025 ni al de otra empresa. A5 se vincula a persona y asignaciones; carece de dashboard web.

El usuario SQL `gamw_qa_runtime` no es propietario ni superusuario. Flyway usa `postgres`, separado, y el callback existente `classpath:db/privilegios` concede privilegios de ejecución. `clean-disabled` permanece activo. No se importan archivos `.env` existentes. Se aplicaron y validaron V1–V21 sin modificarlas.

Datos iniciales: 7 cuentas/personas, 2 empresas, 4 períodos (2 históricos), 2 vehículos, 4 vínculos de personal, 2 rutas y 4 versiones sin superposición, 4 referencias espaciales, 14 jornadas/asignaciones con antecedentes y sucesoras, 10 eventos INICIO/FIN, 120 posiciones GPS, 6 incidencias, 6 inspecciones, 6 acciones correctivas, 2 respuestas empresariales, 6 reclamos y 6 revisiones sin valoración. Concesiones municipales: 75 activas y 6 revocadas históricas/de preparación; 12 concesiones de período y 32 facultades de delegación. Los conteos completos están en `conteos.json`.

Fechas de muestra fijas: jornada histórica 2025-11-20 con versión 1; jornadas 2026-11-29 sin GPS, 2026-11-30 finalizada y 2026-12-01 iniciada con versión 2; planificación 2026-12-02 y cadena 2026-12-03 → 2026-12-04. Si se prueba más tarde, filtrar esas fechas: el seed no desplaza ni reescribe la historia.

GPS cerca de Warnes, coordenadas ficticias `[longitud, latitud]`, precisiones de 5–14 m, huecos de 22 y 14 minutos y recepción diferida. **Son fixtures SQL de captura/recepción**, no evidencia de haber probado SQLite, conectividad ni sincronización móvil. Los textos visibles llevan `SYNTHETIC QA DATA`; tablas sin texto se identifican por sus relaciones y el manifiesto. No hay ciudadanos, decisiones, sanciones ni cumplimiento reales.

Para repetir el seed, sin duplicar ni borrar registros:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .local/qa/Sembrar-Qa.ps1
```

Usa transacción, bloqueo asesor, UUID deterministas y `ON CONFLICT DO NOTHING`; verifica label del contenedor y nombre exacto de BD. La repetición se comprobó comparando recuento y hash del contenido completo de todas las tablas de negocio: sin cambios. No se usa como herramienta de reseteo. Para regenerar archivos de configuración/seed local: `python .local/qa/preparar.py`; conserva los secretos y hash existentes, y no toca archivos versionados.

## Detener cuando termine el usuario

**No se ejecutó al entregar el entorno.**

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .local/qa/Detener-Qa.ps1
```

Verifica comandos de los procesos y label del contenedor; detiene únicamente QA. Conserva volumen, imagen, red y configuración. No usar `down -v`, `docker volume rm` ni ningún `prune`.

## Inventario y limpieza Docker

Inventario inicial completo: `.local/qa/inventario-docker-antes.json`, con 25 contenedores, 20 imágenes, 9 redes y 33 volúmenes, labels y montajes; sin variables de entorno privadas. Inventario final: `inventario-docker-despues.json` y `servicios.json`.

GAMW existente: `07d35cb3f821` / `gamw-residuos-dev-db-1`, imagen PostGIS compartida, red `gamw-residuos-dev_default`, volumen `gamw-residuos-dev_gamw_postgres_data`, puerto previsto 5433. Estaba detenido. Tiene datos persistentes y no hay evidencia de obsolescencia: **se conservó íntegro**. Los recursos Roomforge, Nexocase, Proyecto Parcial y Proyecto SI2 pertenecen a otros proyectos; no se tocaron. El PostgreSQL nativo que escucha 5432 tampoco se tocó.

**Limpieza realizada: cero eliminaciones.** No hubo contenedores GAMW verificados como obsoletos. Para una futura limpieza: inspeccionar `docker inspect <id>`, revisar labels, montajes y consumidores de cada volumen; solo con obsolescencia y dependencias verificadas retirar el contenedor exacto detenido con `docker rm <id>`, nunca `-v`. Nunca borrar volúmenes ni imágenes compartidas. No es necesario limpiar para reanudar QA.

## Comprobaciones ejecutadas y límites

- Compilación/empaquetado backend sin tests; health SQL, `pg_isready`, PostGIS y Flyway V1–V21; acceso HTTP Vite y proxy.
- Login HTTP de las 7 cuentas, identidad y consultas representativas permitidas/denegadas, anónimo y clave incorrecta 401; bitácora 403 para todas; A4 contra otra empresa/período no concedido 403. Claves almacenadas con BCrypt coste 12.
- Chromium/Playwright: login real de 7 cuentas y navegación interna a una vista permitida y otra denegada por cuenta, sin errores JS. A5 verifica identidad, sin inventar dashboard. La ausencia de `/reporte-ciudadano` se confirmó en navegador y contrastó con código/matriz.
- Seed repetido sin cambios de contenido; claves foráneas validadas, tres catálogos de resultados vacíos. Esto no equivale a ejecutar el checklist funcional ni una regresión amplia.
- Flutter 3.50.0 / Dart 3.14.0: `flutter --version` y `flutter pub get`; SDK Android/Flutter local ya configurado. El SDK resolvió 9 dependencias transitivas distintas al lock congelado; se conservaron los archivos versionados originales y la resolución generada en `.dart_tool`. Las copias adaptadas se guardaron solo en `.local/qa/*.sdk-local`. Sin analyze, tests, emulador, instalación, ADB ni QA física.

CU-08 y CU-25 siguen bloqueados, sin vertical pública. CU-31 conserva 403 porque no existe `BITACORA_CONSULTAR`. Resultados CU-21/23/27 siguen sin categorías: **no se sembraron resultados ni categorías oficiales o provisionales**. Fotos/anexos, provisión manual de cuentas y validación de puntos críticos continúan apagados. No hay indicadores oficiales ni exportación CU-30. Estos límites no se resuelven con concesiones QA.

Configuración Android posterior: `.local/qa/mobile-qa.json` define `GAMW_API_URL=http://10.0.2.2:18080/api` para un futuro emulador. No se ejecutó. Mantener loopback; cualquier acceso desde dispositivo físico requiere plan de conectividad posterior. No conectar el móvil a la BD de desarrollo por confundir el puerto.

## Diagnóstico

```powershell
docker compose -f .local/qa/compose.yml ps
docker logs --tail 60 gamw-qa-local-db
Get-Content .local/qa/backend.log -Tail 60
Get-Content .local/qa/backend-error.log -Tail 40
Get-Content .local/qa/web.log -Tail 40
Get-Content .local/qa/web-error.log -Tail 40
Invoke-RestMethod http://127.0.0.1:18080/api/technical/health
docker exec gamw-qa-local-db pg_isready -U postgres -d gamw_qa_local
docker exec gamw-qa-local-db psql -U postgres -d gamw_qa_local -c 'SELECT version,success FROM flyway_schema_history ORDER BY installed_rank;'
Get-NetTCPConnection -State Listen -LocalPort 55433,18080,15173
```

Health del backend solo certifica el proceso; comprobar también SQL/Flyway. Ante puerto ocupado, identificar PID/comando y no detener procesos ajenos. Ante error Flyway, conservar la BD y logs; nunca reparar checksums, editar migraciones ni resetear datos. Si 401 tras recargar, volver a ingresar: el JWT web vive solo en memoria; navegar por enlaces internos. Un 403 puede ser el resultado correcto del alcance y no un fallo de arranque. Revisión manual pendiente: [CHECKLIST_WEB_QA_LOCAL.md](CHECKLIST_WEB_QA_LOCAL.md).


## UX-02.3 — RBAC funcional exclusivo de QA

La autorización de producto PO permite experimentar con roles persistentes, adicionales y exclusiones; **D1/PENDING-12 siguen bloqueando producción y aprobación institucional**. Ver [matriz real, base de datos V22–V23 y contratos REST](../ui-ux/UX-02.3_RBAC_QA_FUNCIONAL.md). Las cuentas, claves y UUID permanecen solo en `.local/qa/ACCESOS_QA_LOCAL.md`, ignorada.

La bandera `gamw.rbac.qa-habilitado` está apagada por defecto. El script local añade perfil `qa-rbac-local` y bandera `true`; el backend exige JDBC loopback/base `gamw_qa_local` y dirección HTTP `127.0.0.1`. Fuera de esa frontera falla el arranque con activación explícita incompatible. Sin activación conserva grants explícitos y no evalúa herencia/exclusiones ni soportes QA. No se usa autenticación de desarrollo.

V22 crea siete tablas nuevas de roles, versiones, asignaciones, exclusiones, soportes, revisión y auditoría. Flyway aplicó V22 sobre V21 sin reset. V23 conserva los intervalos continuos de permisos de rol, sin modificar V22 ni registros anteriores. El schema vigente es V23. Existe respaldo local `.local/qa/antes-ux023.dump`; no restaurarlo sobre QA ni desarrollo para reiniciar sesiones.

La extensión del seed está separada del seed operativo. **No resembrar para arrancar.** Si es necesario reconstruir exclusivamente fixtures RBAC faltantes:

```powershell
python .local/qa/preparar-rbac.py
python .local/qa/sembrar-rbac.py
```

El segundo comando valida propiedad del contenedor y nombre de base. Resultado inicial, repetido dos veces: 5 roles, 5 versiones, 7 asignaciones, 0 exclusiones; se preservan 81 concesiones municipales y 12 de período. Se añaden 12 facultades QA de A1 para los dos períodos: total 44. UUID estables, inserción sin sobrescribir versiones, asignaciones retiradas o edición manual; no restablece claves. Las 44 tablas originales restantes conservaron conteo y hash íntegros. El seed nunca infiere roles por nombre: contiene las siete asignaciones explícitas, incluidas las dos cuentas de empresa B.

En Usuarios y permisos, seleccionar una cuenta, revisar rol/base/adicionales/exclusiones y preparar un lote. Los permisos se buscan por función; ámbito empresarial se muestra una vez y solo ofrece períodos elegibles autorizados. Seleccionar varios, añadir al lote, revisar añadidos/retirados/sin cambios y justificar una vez. Un retiro adicional puede dejar vigente la base del rol; una exclusión prevalece sobre ambas fuentes. El catálogo QA permite roles personalizados y muestra cuentas afectadas antes de editar un rol compartido. A1 permanece protegido; no se asigna su plantilla por HTTP. A5 conserva ejecución móvil por asignación y no tiene dashboard web.

Ante 409, cancelar, actualizar y revisar el estado antes de preparar otro lote. Un fallo de red conserva la solicitud para reintento exacto; nunca duplicar intencionalmente `solicitudId` con otro contenido. El backend valida todos los elementos y revierte el lote entero si uno falla. Los cambios se aplican a sesiones JWT vigentes sin volver a iniciar sesión. Recargar el navegador sí exige login porque la sesión web vive solo en memoria.

No ejecutar E2E destructivos contra `gamw_qa_local`. Las clases `RbacQaIT`, `RbacQaEjecucionNoPropietariaIT`, `RbacQaNavegadorIT`, `RbacDeshabilitadoIT` y `RbacReinicioIT` usan PostgreSQL efímero propio. Las capturas locales solo leen o cancelan cambios; están en `.local/ui-ux/UX-02.3/`.

No se retiró ningún contenedor adicional en UX-02.3; red, imagen, ID de contenedor y volumen originales permanecen. Los PID vigentes se registran en los archivos locales y al final de este runbook. El código fuente está sin commit; la QA ejecuta el JAR local actualizado, no el binario congelado original.


## Estado final UX-02.3 — 2026-12-02

Verificado tras instalar V23 y reiniciar el backend: web PID `29524`, backend PID `44152` / health UP; PostGIS saludable, mismo contenedor/volumen/red. Flyway 23/23 validadas. Siete logins correctos y asignaciones QA explícitas comprobadas; A4/A4b aislados, A5/A5b sin vistas web técnicas.

55/55 IT en ejecución conjunta con V23, 2/2 unitarias backend, 43/43 frontend y build. El intervalo de un permiso reintroducido comienza en su nueva versión; los permisos sin cambios conservan su inicio. La ampliación histórica no se infiere del soporte técnico. Persistencia de roles, exclusión y revocación verificada entre dos procesos Java nuevos sobre la BD de pruebas efímera.

Inventario y comandos exactos en `.local/qa/servicios.json`; evidencia en `.local/ui-ux/UX-02.3/`. No se eliminaron contenedores, imágenes, redes ni volúmenes. Todos los servicios quedan activos; sin staging/commit/push.

## UX-02.4 — Navegación de administración

Usuarios y permisos ofrece **Cuentas** y **Perfiles de acceso**. Busque por persona/usuario, filtre perfil/estado y abra una cuenta; vuelva al directorio conservando filtros. El directorio consume las páginas autorizadas y pagina diez registros en cliente. Si una lectura falla, use Volver a intentar: no se presenta un resultado parcial como completo.

Gestionar perfiles prepara asignaciones/retiros. Seleccionar permisos adicionales admite varias casillas por módulo/búsqueda. Retirar adicionales, Restringir acceso individual y Restablecer acceso tienen acciones diferenciadas. Revise el lote con una sola justificación. Concesiones anteriores al perfil conserva grants cubiertos por herencia: retirarlos no elimina acceso heredado. Editar un perfil compartido muestra afectados y diferencias antes de confirmar. Cuentas propias/protegidas conservan bloqueo.

El indicador de entorno procede del servidor. Los nombres funcionales son etiquetas de plantillas existentes, sin renombrar datos ni presumir aprobación GAMW. No cambian seeds, contraseñas, conexiones, volúmenes o migraciones (máximo V23).

Evidencia ignorada: `.local/ui-ux/UX-02.4/` (15 antes/24 después y resultados JSON). `ux024.mjs` y `cuentas024.mjs` solo leen/cancelan; `verificar024.py` comprueba siete cuentas y 44 tablas originales. E2E con escrituras únicamente mediante PostgreSQL efímero, nunca contra `gamw_qa_local`. Resultados: `docs/ui-ux/UX-02.4_ESTANDAR_INSTITUCIONAL.md`.

Reanudar desde la raíz sin reiniciar datos:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .local/qa/Iniciar-Qa.ps1
```

Abrir `http://127.0.0.1:15173/acceso`. Web 15173, backend 18080 y PostGIS 55433 permanecen activos. PID actuales en `.local/qa/web.pid` y `backend.pid`; credenciales e IDs exclusivamente en `.local/qa/ACCESOS_QA_LOCAL.md`. No se necesita reconstruir el JAR para este cambio frontend. No volver a ejecutar seeds para restaurar capturas o descartar modificaciones manuales.

## Estado vigente tras consolidación de producto — 2026-12-02

- Servicios verificados y dejados vivos: web `http://127.0.0.1:15173/acceso` (PID 50260), backend `http://127.0.0.1:18080/api/technical/health` (UP, PID 29384), PostGIS `127.0.0.1:55433` (healthy). Contenedor `gamw-qa-local-db` / `a15ae9d63e3e`, imagen `postgis/postgis:16-3.7`, red `gamw_qa_local_red`, volumen `gamw_qa_local_datos`, proyecto `gamw-qa-local`. Proceso web/backend desacoplados de Codex.
- Se reconstruyó el JAR del árbol actual y se reiniciaron backend/web una vez, comprobando previamente la propiedad de ambos procesos. PostGIS no se detuvo. No hubo limpieza de contenedores, imágenes, volúmenes ni prune.
- Flyway ya estaba en V26: esta consolidación no añade migraciones ni cambia seeds. Las 55 tablas, incluida Flyway, conservaron exactamente sus huellas antes/después del arranque y las consultas HTTP. No se sobrescribieron registros manuales ni contraseñas existentes.
- Hoja de acceso, identificadores, configuración, PID y logs siguen exclusivamente en `.local/qa/` ignorado. Comprobaciones actuales: `consolidacion-servicios.json`, `consolidacion-verificacion.json`, `consolidacion-datos-antes.json` y `consolidacion-datos-despues.json`. No publicar su contenido sensible.

Reanudar desde la raíz del repositorio (idempotente; conserva procesos que ya escuchan):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .local\qa\Iniciar-Qa.ps1
```

No ejecutar el seed ni reconstruir para reabrir la QA. El procedimiento de apagado anterior es solo para cuando se solicite; no se ejecutó al entregar.

Entradas manuales: administración `/administracion/usuarios` y `/operadores`; operación municipal `/jornadas`, `/monitoreo`, `/trayectorias`, `/revision-gps`, `/fiscalizacion`, `/correctivas`; consultas `/reclamos`, `/historial-servicio`, `/reportes-servicio`; supervisor `/mi-empresa`, `/empresa/jornadas`, `/empresa/correctivas`. Solo se muestran y autorizan las capacidades de cada cuenta. Conductor: Flutter, sin dashboard web administrativo.

Aprovisionamiento: el administrador elige persona, correo, perfil/ámbito y confirma. La función no asigna permisos automáticamente. El supervisor solo provisiona personal propio y perfiles operativos elegibles cuando existe delegación expresa de V26. La contraseña temporal se revela una vez, se entrega manualmente y debe cambiarse al primer ingreso. No hay proveedor de correo saliente ni recuperación automática para cuentas activas. A1 sigue protegido; no forzar su alta desde el asistente.

### Flutter preparado para QA manual posterior

La configuración ignorada `mobile-qa.json` usa ahora `http://127.0.0.1:18080/api`; la configuración anterior se conserva en `mobile-qa.configuracion-anterior.json`. `10.0.2.2` no satisface la política de loopback del cliente: no ampliar HTTP ni el bind del backend para resolverlo. Cuando el usuario conecte un dispositivo/emulador autorizado, podrá ejecutar:

```powershell
adb reverse tcp:18080 tcp:18080
Set-Location apps/mobile
flutter run --dart-define-from-file=../../.local/qa/mobile-qa.json
```

Estos comandos de dispositivo no se ejecutaron en esta entrega. Verificar manualmente primer cambio de contraseña en cuentas nuevas, asignación propia, versión de ruta, GPS/Internet independientes, evidencia pendiente, segundo plano y sincronización; no usar credenciales ni datos de producción. No se declara compilación APK ni QA física. Se reutilizan dependencias existentes, sin agregar librerías de mapas, autenticación ni conectividad.

Verificación automatizada actual: 21 IT aisladas aprobadas, última selección Vitest 40/40 en 11 archivos y TypeScript/build aprobados; selección Flutter auth/GPS/app de 42 casos cubierta tras corregir el doble de cierre, primer acceso final 2/2. Analyze: 24 informativos de SDK/estilo, sin errores/advertencias, salida 1. El SDK recomienda migrar Material a otro paquete; no se introdujo esa dependencia para silenciar avisos. Build web avisa del tamaño del chunk de MapLibre. Sin E2E completo reejecutado, capturas ni auditoría visual automatizada. Las evidencias históricas anteriores no sustituyen esta QA manual pendiente.
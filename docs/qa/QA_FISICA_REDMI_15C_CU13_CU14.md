# RC V30 — QA física Redmi 15C (04/12/2026)

**Pendiente de ejecutar por el PO.** Se verificaron el artefacto y el contrato HTTP real; no se instaló ni probó un dispositivo físico en este cierre. Este protocolo usa el APK normal existente y QA persistente. El arnés `.it` descrito más abajo sigue siendo una alternativa aislada opt-in y no debe confundirse con este recorrido.

## Artefacto y servicio seleccionado

- APK: `apps/mobile/build/app/outputs/flutter-apk/app-debug.apk`, 178.947.328 bytes; compilado el 04/12/2026 a las 06:18, después de las últimas fuentes móviles.
- SHA256: `402f1cae4f56edefee365b1cb5ec0b5d32f2d4b6450b3bad860a4cbaa8c507af`.
- Paquete `bo.gob.warnes.gamw.gamw_mobile`, versión `0.1.0+1`; Android API mínima 24, objetivo 36, incluye arm64. APK debug para ensayo, sin afirmar distribución institucional firmada.
- API compilada: `http://127.0.0.1:18080/api`, confirmada dentro del APK; usar `adb reverse` hacia QA 18080. No redirigir este ensayo a DEMO 18081.
- Cuenta: **`qa_a5b`**. Clave preservada en `.local/qa/ACCESOS_QA_LOCAL.md`; ingresar en la app, sin escribirla en comandos o logs.
- Vehículo y ruta: **`SYNTHETIC-QA-B`**, versión histórica 2, empresa sintética B. Servicio `6915d8ec-59c7-56bd-bc8f-b50d408a0d4c`; asignación `885ce140-9153-5169-afa7-a60732b9efbd`.
- Programación: 04/12/2026, 07:00–11:00 Bolivia. La asignación sigue abierta; el contrato permite inicio tardío y conserva la hora real. No editar la programación para aparentar puntualidad.
- Elegibilidad comprobada por login y `mis-jornadas` V30: asignación propia, período válido, sin INICIO/FIN ni GPS. Está fuera de las siete cuentas y vehículos del simulador DEMO. No seleccionar los servicios antiguos con ejecución incompleta ni registrar un FIN sobre ellos.

Antes del ensayo ejecutar `node scripts/qa/verificar-servicio-movil.mjs`: solo consulta y rechaza reutilizar este servicio si ya tiene ejecución. Si cambió la asignación o terminó el servicio, elegir otra operación elegible mediante la planificación existente; no regenerar datos ni borrar evidencia. Verificar que no haya una captura activa o cola de otra cuenta en el teléfono; conservarla y sincronizarla con su propietario antes de cambiar de sesión.

## PowerShell y ADB exactos

Abrir PowerShell, conectar por USB y aceptar la autorización de depuración en el Redmi. Sustituir `SERIE_DEL_REDMI_15C` por la primera columna de `devices -l` correspondiente al teléfono. Revisar el modelo antes de instalar.

```powershell
Set-Location -LiteralPath '<RAIZ_DEL_REPOSITORIO_CLONADO>'
$adbRedmi = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
$apkCiviTraza = (Resolve-Path -LiteralPath 'apps/mobile/build/app/outputs/flutter-apk/app-debug.apk').Path
Get-FileHash -LiteralPath $apkCiviTraza -Algorithm SHA256
& $adbRedmi devices -l
$serieRedmi = 'SERIE_DEL_REDMI_15C'
& $adbRedmi -s $serieRedmi shell getprop ro.product.model
& $adbRedmi -s $serieRedmi shell getprop ro.build.version.sdk
node scripts/qa/verificar-servicio-movil.mjs
if ($LASTEXITCODE -ne 0) { throw 'Servicio QA no elegible; revisar sin modificar datos.' }
& $adbRedmi -s $serieRedmi reverse tcp:18080 tcp:18080
& $adbRedmi -s $serieRedmi reverse --list
& $adbRedmi -s $serieRedmi install -r -t $apkCiviTraza
if ($LASTEXITCODE -ne 0) { throw 'Instalación fallida; conservar la app y sus datos.' }
& $adbRedmi -s $serieRedmi shell am start -n 'bo.gob.warnes.gamw.gamw_mobile/.MainActivity'
```

`install -r -t` conserva los datos de una instalación compatible. No usar `uninstall`, `pm clear` ni borrar SQLite/KeyStore para resolver una incompatibilidad de firma. Registrar el error y conservar los pendientes.

## Checklist físico del candidato

Registrar PASS / FAIL / BLOCKED, hora Bolivia, modelo/Android/HyperOS, SHA del APK y observación breve. No marcar puntos por pruebas de widgets o datos sintéticos.

- [ ] Ingresar con `qa_a5b`; elegir exactamente el servicio del 04/12 y comprobar `SYNTHETIC-QA-B`, empresa/período y versión 2. No usar cuentas del simulador.
- [ ] Registrar un único INICIO con hora real. Conceder ubicación precisa y notificaciones; comprobar GPS activo y notificación del servicio en primer plano. Comprobar también rechazo explicativo de ubicación aproximada/denegada.
- [ ] Caminar al aire libre y observar muestras de GPS físico, precisión y cola. No activar ubicación simulada ni corregir coordenadas para acercarlas a la ruta sintética.
- [ ] Desconectar USB y activar modo avión durante cinco minutos, manteniendo ubicación activa. La cola debe crecer sin confirmación del servidor. **Modo avión con USB y `adb reverse` conectados puede mantener acceso al backend y no demuestra offline.**
- [ ] Reconectar USB, salir del modo avión y repetir `& $adbRedmi -s $serieRedmi reverse tcp:18080 tcp:18080`; sincronizar. Verificar confirmaciones sin duplicados y captura distinta de recepción en las muestras offline.
- [ ] Mantener pantalla apagada diez minutos; comprobar continuidad real al volver. Registrar las restricciones de batería/segundo plano de HyperOS y usar «Sin restricciones» para CiviTraza si el sistema lo permite.
- [ ] Cerrar/reabrir la app y comprobar sesión, contexto y cola conservados. No borrar datos ni afirmar continuidad si HyperOS detuvo la captura.
- [ ] Registrar una incidencia ficticia identificada como QA, comprobar confirmación única y consulta municipal autorizada. No crear dictamen o correctiva automática.
- [ ] Registrar FIN una sola vez; comprobar detención de captura, conservación/sincronización de pendientes y dos eventos del servicio. No reabrir el servicio terminado.
- [ ] En QA web `http://127.0.0.1:15173`, consultar trayectoria y expediente del servicio con cuenta municipal autorizada; comprobar responsable histórico y huecos. Confirmar que no se modificó la colectiva DEMO del simulador.
- [ ] Cerrar sesión y comprobar nuevo ingreso; otra cuenta no debe enviar pendientes ajenos. Registrar resultado físico y aceptación PO en el checklist RC.

**Gate:** si hay un fallo físico, registrar el paso y evidencia local protegida; no declarar CODE FREEZE ni cierre de CU-13 por haber compilado el APK. Sin nueva funcionalidad o regeneración de escenarios para ocultar un fallo.

---

# Arnés Android aislado existente — referencia opt-in

Lista ejecutable por el PO (los comandos Flutter/ADB están reservados al PO en este entorno). **Ningún resultado de esta lista se da por
cumplido sin ejecutarla en el dispositivo**: las pruebas de widgets, el emulador (`android-emulator-qa.yml`, GPS sintético) y las IT REST no
sustituyen la validación de GPS físico. Registrar cada punto como PASS / FAIL / BLOCKED con fecha, versión de HEAD y observación breve.
No subir capturas, bases SQLite, logs con credenciales ni evidencia local al repositorio.

## 0. Preparación (una vez)

| # | Paso | Criterio |
|---|---|---|
| 0.1 | Redmi 15C con depuración USB activa; `adb devices -l` (SDK `%LOCALAPPDATA%\Android\Sdk\platform-tools`) | aparece el número de serie como `device` (no `unauthorized`) |
| 0.2 | Anotar modelo, versión de Android/HyperOS y nivel de batería inicial | registro de contexto |
| 0.3 | Ajustes → Batería: «Sin restricciones» para el paquete de prueba `bo.gob.warnes.gamw.gamw_mobile.it`; Inicio automático permitido | se registra si HyperOS lo permitió (sin esto, el segundo plano puede detenerse) |
| 0.4 | Al aire libre o junto a una ventana, ubicación del sistema activada en modo de alta precisión | requisito de GPS real |
| 0.5 | `git rev-parse --short HEAD` y CI verde de ese HEAD | trazabilidad de la versión probada |

El arnés instala únicamente el APK aislado `.it` (verificado con `aapt` antes de instalar); **no** reinstala ni limpia la app normal.

## 1. Corrida automatizada con GPS real (arnés existente `FlujoMovilIT`)

Desde `backend/` (servidor y PostgreSQL/PostGIS efímeros propios de la prueba; ninguna base de desarrollo o producción):

```powershell
.\mvnw.cmd test "-Dtest=FlujoMovilIT" "-Dgamw.mobile.e2e=true" "-Dgamw.mobile.gps.real=true" `
  "-Dgamw.mobile.gps.install-approved=true" "-Dgamw.mobile.device=<SERIE_REDMI>" "-Dgamw.mobile.gps.wait-seconds=180"
```

| # | Verifica | Criterio de PASS |
|---|---|---|
| 1.1 | Compilación `flutter build apk --debug` (arm64) | sin error. Riesgo conocido: el SDK Flutter local exigió Gradle ≥ 9.3.1 (§21); si falla aquí, registrar **BLOCKED (toolchain)**, no FAIL de la app |
| 1.2 | Dos arranques (fase 1 y 2): sesión en KeyStore, SQLite nativo, `adb reverse` | la prueba termina con `Tests run: 1, Failures: 0` |
| 1.3 | CA-13-02: INICIO/FIN de la cuenta A | 2 eventos de la jornada A con `usuario_id` = A; ninguno en la jornada de B |
| 1.4 | CA-13-04/05: posiciones GPS reales recibidas | `posicion_gps` de la jornada A > 0, todas de A, SRID 4326, `POINT` |
| 1.5 | Evento histórico sin actor | sigue con `usuario_id` nulo y `capturadoEn`/`recibidoEn` originales |

## 2. Observación manual en el dispositivo (CU-13)

Con la app de prueba en una jornada asignada propia y backend local del PO (nunca producción):

| # | Acción | Criterio de PASS | CA |
|---|---|---|---|
| 2.1 | Registrar INICIO y conceder ubicación **precisa** y notificaciones | notificación de servicio en primer plano visible; contador «Posiciones pendientes» crece | CA-13-02, CA-13-04 |
| 2.2 | Repetir con **solo ubicación aproximada** | no inicia captura y lo explica; no muestra «captura activa» | E4, H-04 |
| 2.3 | Denegar notificaciones (ubicación precisa concedida) | la captura inicia con advertencia | H-02 |
| 2.4 | Modo avión 5 min con GPS activo, caminar | las posiciones siguen aumentando como pendientes; ninguna se pierde | CA-13-05, FA-01, E7 |
| 2.5 | Salir del modo avión y «Sincronizar pendientes» | pendientes pasan a sincronizadas sin duplicados; `capturado_en` ≠ `recibido_en` en la base | CA-13-06, RN-CU-13-03 |
| 2.6 | Pantalla apagada 10 min durante la captura | al volver hay posiciones del intervalo (si HyperOS lo detuvo: **FAIL** con nota de ajustes de batería) | segundo plano |
| 2.7 | Forzar detención de la app desde Ajustes y reabrir | la evidencia local y la cola permanecen; la captura puede reanudarse con «Reanudar GPS de jornada» | CA-13-09, FA-05 |
| 2.8 | Cerrar sesión e ingresar con otra cuenta | no envía pendientes de la primera cuenta ni le reasigna GPS | CA-13-07, E6 |
| 2.9 | Registrar FIN con posiciones pendientes | la captura se detiene; las pendientes se conservan y sincronizan después | CA-13-08 |
| 2.10 | Batería: anotar % inicial y final de una corrida de 60 min | registro informativo (no hay umbral institucional aprobado) | PENDING |
| 2.11 | Monitoreo/trayectoria web municipal de la jornada | muestra la evidencia como tal; ningún texto declara cumplimiento | CA-13-10 |

## 3. Observación manual CU-14 (incidencia en línea, A5)

| # | Acción | Criterio de PASS | CA |
|---|---|---|---|
| 3.1 | Seleccionar la asignación **antes** de INICIO; registrar INICIO; luego abrir «Incidencias de mi asignación» | la fecha sugerida corresponde a la apertura del formulario (posterior al INICIO), no a la selección | CA-14-02 |
| 3.2 | Registrar una incidencia con descripción, sin coordenadas | «Incidencia confirmada por el servidor»; visible en «Consultar incidencias registradas» | CA-14-01, CA-14-07, FA-02 |
| 3.3 | Intentar registrar sin descripción | no se envía; se pide completar | CA-14-04 |
| 3.4 | Modo avión y registrar | «Sin confirmación…»; el botón pasa a «Reintentar misma solicitud»; al volver la red, una sola incidencia | CA-14-06 |
| 3.5 | Tras FIN, intentar registrar | rechazo (registro tardío no habilitado); ninguna confirmación | política pendiente |
| 3.6 | Expediente municipal (A3, `CORRECTIVA_CONSULTAR`) | la incidencia aparece como antecedente; no se creó correctiva ni dictamen | CA-14-05 |

**Fuera de esta QA (pendiente institucional, no se prueba ni se simula):** incidencias offline durables, registro por A4 y consulta por
supervisor (D1), categorías oficiales (PENDING-06), cadencia GPS institucional.

## 4. Cierre

CU-13 solo puede reclasificarse si 1.x y 2.1–2.9 resultan PASS en el dispositivo y el PO lo registra en la matriz (§25). Cualquier FAIL se
reporta con el número de punto y la observación; se corrige solo el defecto demostrado.

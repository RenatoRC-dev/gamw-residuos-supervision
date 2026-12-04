# Runbook de los entornos locales QA y DEMO — CiviTraza

Entornos **sintéticos y exclusivamente locales** (loopback). No constituyen aceptación institucional, no son producción y
no habilitan políticas pendientes del GAMW. La instalación completa desde cero está en
[docs/instalacion/INSTALACION.md](../instalacion/INSTALACION.md); este documento cubre la operación diaria.
El historial de sesiones anteriores (PID, inventarios Docker, fechas de cada incremento) se conserva en el historial de Git.

## Topología

| Elemento | QA | DEMO |
|---|---|---|
| Web (Vite) | http://127.0.0.1:15173/acceso | http://127.0.0.1:15174/acceso |
| API (Spring Boot, mismo JAR) | http://127.0.0.1:18080/api | http://127.0.0.1:18081/api |
| Base de datos | `gamw_qa_local` | `gamw_demo_local` |
| PostGIS (Docker, compartido) | `127.0.0.1:55433`, contenedor `gamw-qa-local-db` | mismo contenedor |
| Datos | Seed QA determinista (`qa_a1…qa_a5`, `qa_a4b`, `qa_a5b`) | Base heredada + escenario territorial (7 circuitos) |
| Indicador DEMO en informes | `false` | `true` |

Puertos, contenedor, proyecto Compose, volumen y red se fijan en `.local/qa/instancia.json` durante la primera preparación
(variables `GAMW_*`, ver instalación). Todo lo generado —secretos, `compose.yml`, `entorno.json`, SQL, accesos, PID y logs—
vive en `.local/` y está ignorado por Git. **Nunca publicar ni adjuntar `.local/`.**

## Operación diaria (PowerShell, desde la raíz del repositorio)

```powershell
.\scripts\Iniciar.ps1 -Entorno QA       # PostGIS + backend 18080 + web 15173 (no siembra)
.\scripts\Iniciar.ps1 -Entorno DEMO     # base DEMO + backend 18081 + web 15174 (no siembra)
.\scripts\Estado.ps1                    # contenedor, versión Flyway, health y web de ambos entornos
.\scripts\Detener.ps1                   # detiene web/backend propios y el contenedor; conserva datos
```

Los scripts verifican la línea de comando del proceso que escucha cada puerto: un puerto ocupado por otro programa se informa
y aborta, nunca se detiene. Si el JAR ya está en ejecución no se reemplaza; para actualizarlo: `Detener.ps1`,
`Configurar.ps1` (recompila y copia el JAR) e `Iniciar.ps1`. Flyway migra al arrancar el backend.

## Siembra

```powershell
.\scripts\qa\Sembrar-Qa.ps1                                   # QA, idempotente
.\scripts\demo\Sembrar-Demo.ps1 -FechaReferencia 2026-12-04   # DEMO de referencia, idempotente
```

- Transacciones, bloqueo asesor, UUID deterministas y `ON CONFLICT DO NOTHING`; se valida la etiqueta del contenedor
  (`bo.gob.warnes.gamw.environment=synthetic-qa-local`), el nombre exacto de la base y el esquema V30.
- Repetir la siembra no duplica registros, no restablece contraseñas, permisos revocados ni registros modificados a mano.
- La siembra **no es una herramienta de reinicio**. No existe opción automática de borrado: no usar `docker compose down -v`,
  `docker volume rm` ni `prune`. Reconstruir un entorno exige una decisión explícita del responsable y un respaldo previo.

## Accesos

Solo locales: `.local/qa/ACCESOS_QA_LOCAL.md` y `.local/demo/ACCESOS_DEMO.md`, generados con claves aleatorias en la
primera preparación. QA: `qa_a1` administración, `qa_a2` autoridad, `qa_a3` inspector/fiscalizador, `qa_a4`/`qa_a4b`
supervisores de las empresas A/B, `qa_a5`/`qa_a5b` conductores (sin tablero web). DEMO: `mvaca` administrador,
`jrojas` autoridad, `rsalvatierra` fiscalizador, `dgarcia`/`srocha` supervisores, `eflores`, `farteaga`, `jsaucedo`,
`rortiz`, `ghurtado`, `mcespedes`, `nzabala` conductores. Las cuentas son ficticias y **no son roles institucionales aprobados**.

## Seguridad de la base

El usuario de ejecución `gamw_qa_runtime` no es propietario ni superusuario; Flyway usa el propietario (`postgres`) y el
callback `classpath:db/privilegios` concede los privilegios mínimos de ejecución. `clean-disabled` permanece activo. Los
disparadores de integridad histórica (V6, V20, V21) nunca se desactivan para sembrar. El RBAC funcional QA/DEMO
(`qa-rbac-local`, `gamw.rbac.qa-habilitado=true`) solo arranca con JDBC loopback y bases `gamw_qa_local`/`gamw_demo_local`
(V28); fuera de esa frontera el backend falla al arrancar.

## Simulador GPS DEMO (finito, explícito)

```powershell
.\scripts\demo\Simulador.ps1 -Accion Preparar    # colectiva territorial de la fecha actual (o -Fecha AAAA-MM-DD)
.\scripts\demo\Simulador.ps1 -Accion Iniciar     # una sola instancia (bloqueo por PID)
.\scripts\demo\Simulador.ps1 -Accion Estado
.\scripts\demo\Simulador.ps1 -Accion Pausar      # la pausa deja un intervalo sin muestras (no se interpola)
.\scripts\demo\Simulador.ps1 -Accion Reanudar
.\scripts\demo\Simulador.ps1 -Accion Detener     # registra FIN solo si hubo INICIO
```

Siete vehículos y siete cuentas de conductor distintas, reloj real de Bolivia, final al terminar el horario programado.
No crea microjornadas, no reabre servicios con FIN ni arranca solo al reiniciar el backend. **GPS simulado: no es evidencia
de dispositivo físico ni determina cumplimiento.** Estado y PID en `.local/demo/simulador-*.json` y `simulador.lock`.

## QA física Android

Servicio reservado: cuenta `qa_a5b`, vehículo `SYNTHETIC-QA-B`, jornada determinista `jornada-b-sucesora`, independiente de
la simulación DEMO. Verificación previa de solo lectura: `node scripts/qa/verificar-servicio-movil.mjs`. Protocolo completo:
[QA_FISICA_REDMI_15C_CU13_CU14.md](QA_FISICA_REDMI_15C_CU13_CU14.md). **La QA física sigue pendiente.**

## Diagnóstico

```powershell
.\scripts\Estado.ps1
docker compose -f .local/qa/compose.yml ps
Get-Content .local/qa/backend.log -Tail 60; Get-Content .local/qa/backend-error.log -Tail 40
Get-Content .local/demo/backend-demo.log -Tail 60
Get-NetTCPConnection -State Listen -LocalPort 55433,18080,15173,18081,15174
```

Health solo certifica el proceso; `Estado.ps1` muestra también la versión Flyway. Ante un error de Flyway conservar base y
logs: nunca reparar checksums, editar migraciones publicadas ni reiniciar datos. Un 401 tras recargar la web es esperado (el
JWT vive en memoria). Un 403 puede ser el resultado correcto del alcance. Revisión manual: [CHECKLIST_WEB_QA_LOCAL.md](CHECKLIST_WEB_QA_LOCAL.md).

## Pruebas automatizadas

Las pruebas de integración usan **bases PostgreSQL/PostGIS efímeras propias** (perfil Maven `postgres-integration`), nunca
`gamw_qa_local` ni `gamw_demo_local`. No ejecutar `MapaDiaIT` y `MapaDiaNavegadorIT` en la misma invocación (fixtures por fecha).

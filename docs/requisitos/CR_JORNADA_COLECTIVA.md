# CR-JOR-01 — Jornada colectiva de recolección

**Estado:** cambio de producto autorizado por el PO e implementado en el árbol local, 2026-12-03; aceptación visual/manual e institucional pendientes. Clasificación C: cambio funcional con impacto transversal. No declarar aprobación del GAMW.

## Implementación y transición verificadas
- V29 aditiva: cabecera `jornada_colectiva`, FK opcional en `jornada`, pertenencia histórica y herencia en la reprogramación. V1–V28 intactas. No se agrupa el legado por fecha ni se copian asignaciones o evidencia.
- `GET/POST /api/jornadas-colectivas`, `GET /api/jornadas-colectivas/{id}`. Consulta municipal con JORNADAS_CONSULTAR; creación con JORNADAS_PROGRAMAR **y** JORNADAS_ASIGNAR. Cada servicio valida período, versión, recursos, vigencias e intervalo. Una transacción registra todos o ninguno. Bloqueo de recursos en orden estable y serialización del código impiden duplicados concurrentes por esa vía; repetir un código devuelve conflicto, sin duplicar datos.
- Directorio acotado a 500 registros/rango de hasta un año, con aviso de límite y paginación local 25/50/100. Asistente: datos generales → servicios editables/agregables/retirables → confirmación. Solo se guarda al confirmar; no existe edición destructiva de servicios ya ejecutados.
- La cabecera puede coordinar empresas/períodos distintos. Las cuentas de empresa no reciben consulta global: conservan sus APIs por período. Ejecución, GPS e incidencias se ocultan independientemente si faltan sus permisos, también en los recuentos.
- `mapa-dia?jornadaColectivaId=…` filtra servicios de una agrupación persistida; ruta histórica, muestras originales y gaps conservados. Un marcador por vehículo, elegido por última captura, sin multiplicarlo por servicios históricos. Reportes separan padres, servicios y vehículos distintos.
- `/api/mis-jornadas` conserva IDs y contratos existentes; añade `jornadaColectiva: {codigo,nombre} | null` solo al servicio propio. Flutter muestra ese contexto sin modificar Kotlin, SQLite, captura, colas o sincronización.
- DEMO: una nueva cabecera con ocho servicios, ocho vehículos y dos empresas. Preparación REST repetida sin duplicados; geometrías OSM/OSRM en caché de aproximadamente 2,9–6,3 km por ruta. Escenario referencial, sin cobertura municipal ni resultado de cumplimiento. El simulador es finito y usa un candado único; conserva los registros anteriores, incluidas ejecuciones antiguas sin FIN.

**Evidencia técnica:** regresión previa de navegador 30/30; conjunto ampliado de 53 casos: 52 aprobados y un fallo de arranque del Vite del nuevo arnés, corregido mediante HTTP/1.1 y reejecutado 1/1. Incluye seis escenarios colectivos con propietario y no propietario, compatibilidad móvil y nuevo navegador colectivo. Vitest previo 124/124 más tres casos nuevos 3/3. Flutter 48/48; analyze sin errores/advertencias, 27 informativos. No equivale a aceptación visual, física ni institucional.

## Problema
La implementación reportada representa cada jornada como una programación individual de ruta/vehículo; el mapa diario agrupa por fecha. El PO quiere una jornada como planificación coordinada de rutas, horarios y varios camiones para una operación territorial. Una fecha es un filtro; puede tener más de una jornada. No confundir jornada con viaje, ruta o turno.

## Modelo conceptual propuesto
- Jornada colectiva: código, fecha operativa, ventana horaria, ámbito autorizado y versión/estado de planificación según reglas existentes o aprobadas. Define un conjunto coordinado de servicios. No equivale a cumplimiento.
- Servicio programado (o recorrido operativo, término a acordar): unidad individual existente, vinculada a una jornada colectiva, con empresa, período, ruta/version, horario, vehículo y responsable según asignación histórica. Mantener su identificador y eventos actuales. Evitar confundir ruta de referencia (geometría planificada) con trayectoria (muestras GPS).
- Una jornada tiene uno o varios servicios; cada servicio pertenece a una jornada colectiva una vez migrado; borradores incompletos se tratan explícitamente. Una jornada puede tener varios vehículos; un vehículo puede tener servicios sucesivos compatibles. No convertir ocho camiones en límite institucional rígido. No inventar asignaciones históricas o cierre de ejecución.
- La agrupación propuesta debe respetar ámbito municipal/empresa/período y permisos individuales. Si una jornada municipal agrupa varias empresas, el supervisor solo ve sus servicios y agregados autorizados, nunca datos de otra empresa. Validar si una jornada puede cruzar períodos y cómo gestionar cambios; no conceder facultades implícitas.

## Ejemplo DEMO (ilustrativo)
Jornada JOR-DEMO-001, 02/12/2026, 06:00–12:00; 7 camiones con servicios programados en sectores diferentes. Cada fila contiene ruta histórica, empresa, placa, responsable, horario y evidencia. Seleccionar jornada abre un mapa de sus 7 rutas y sus trayectorias, no 7 jornadas independientes. Un día puede contener otra jornada de tarde si el negocio lo define. Valores son escenarios sintéticos, no horario, capacidad o obligación del GAMW.

## Territorio y realismo
El informe municipal Rendición Pública de Cuentas Final gestión 2022, p. 231, menciona 11 distritos, 187 barrios y 49 comunidades. Fuente: https://warnes.gob.bo/wp-content/uploads/2023/03/RENDICION-PUBLICA-DE-CUENTAS-FINAL-GESTION-2022.pdf#page=231. Referencia histórica; no confirma delimitación vigente, área real del servicio ni frecuencias contractuales. La captura de esa página no estuvo disponible en la consulta web; verificar el original y datos oficiales georreferenciados antes de usar como delimitación.

- Obtener límites/sectores oficiales autorizados si están disponibles. Si no, utilizar sectores DEMO explícitamente referenciales sobre calles OSM; no dibujar límites distritales ficticios como oficiales.
- Construir itinerarios reales por vías accesibles, con varios puntos de paso y geometrías OSRM verificadas. Distribuir 7–8 vehículos de demostración sobre sectores amplios, incluyendo las áreas urbanas de servicio que puedan identificarse; no concentrarlos en unas manzanas centrales.
- Evaluar kilómetros, duración estimada, velocidades de recolección, detenciones, viajes de descarga y frecuencia cuando haya datos. Sin esos datos no se puede garantizar que 8 vehículos cubran todos los distritos en una jornada. No extender automáticamente servicio urbano a comunidades rurales.
- Mostrar sectores planificados, recorridos registrados y sectores sin datos/planificación como conceptos diferentes. No confundir cubrir el encuadre del mapa con cobertura de recolección. No implementar optimización avanzada ni sanciones.

## Impacto y enfoque de transición
1. Revisar baseline de RF/CU, esquema, endpoints y móvil que hoy referencian Jornada. Confirmar invariantes y alcance. Identificar migraciones existentes; no modificar las históricas.
2. Proponer entidad padre aditiva y FK o vínculo equivalente, conservando las entidades individuales existentes como unidad de ejecución. No renombrar masivamente tablas/API ni romper sincronización offline. Mantener compatibilidad de identificadores. Distinguir nombre visible y modelo interno.
3. Historial: asociar grupos solo con datos que acrediten agrupación; si no existe evidencia, mantener legado explícito o grupos de un servicio claramente identificados como migración técnica. No agrupar por fecha arbitrariamente como hecho. DEMO puede crear nuevos grupos realistas de manera idempotente y preservando registros anteriores.
4. Programación: crear/editar cabecera y asignar servicios, rutas/versiones, vehículo y responsable con validación transaccional y reglas de solapamiento justificadas. Sin inventar restricciones contractuales. Una jornada colectiva no altera el inicio/fin individual de cada conductor.
5. Mapas: seleccionar jornada colectiva persistida, obtener servicios autorizados, activar capas y seleccionar vehículo/servicio; permitir filtro adicional por fecha y empresa. Fiscalización permanece por evidencia individual y resumen colectivo descriptivo; resultado institucional requiere política aprobada.
6. Reportes: distinguir conteos de jornadas colectivas, servicios programados, vehículos distintos, servicios con inicio/fin y evidencia GPS. No sumar duplicados ni cambiar silenciosamente series históricas.
7. Flutter: conservar APIs y colas por ID de servicio; mostrar pertenencia a jornada colectiva, únicamente trabajo propio. Validar actualización y sincronización de versiones previas.

## Criterios de aceptación
- Crear una jornada DEMO con 7 servicios y 7 vehículos; seleccionar por fecha y ver un registro padre con siete filas; no siete padres.
- Abrir detalle sin desplazarse al final; mapa de todos los servicios y aislamiento individual, plan vs GPS, conductor histórico.
- Cambiar una ruta no reescribe la versión histórica ni GPS; reemplazos conservan trazabilidad.
- Operador A no accede a datos B por lista, API, mapa, agregados o URL directa; revocación efectiva con JWT vigente.
- Recuento de 7 vehículos = 7 distintos, no 7+ ejecuciones abiertas; inconsistencias visibles.
- Migración y reintentos no pierden registros ni recrean permisos revocados; backups y prueba en BD aislada; preservar QA/DEMO persistentes.
- Pruebas de fechas Bolivia, medianoche, ejecución individual, sincronización offline, autorización, rollback, compatibilidad, reportes y no propietario. Física aparte.

## Trazabilidad
Revisar RF de planificación, asignación y ejecución; CU-11/12 y CU-13–19, CU-20–23, CU-26–30 cuando corresponda (validar numeración y relaciones con matriz real). Actualizar modelo de dominio, diagramas de actividad/secuencia/clases/componentes, modelo de datos, contratos API, criterios de aceptación y evidencia. No sumar un nuevo CU sin analizar los existentes. Fase de requisitos/análisis antes de implementación del cambio. QA web 30/30 reportada es baseline previo, no aceptación del nuevo concepto.

## Confirmación final (2026-12-04)
Se añadió una prueba de fallo tardío de persistencia, después del primer servicio y asignación: rollback completo 2/2 bajo propietario y rol no propietario. Pruebas finales de navegador colectivo 1/1 y respuesta empresarial 1/1; corregidos rango de fechas y desborde SIG a 1024 sin retirar aserciones. Flutter contexto 5/5, con un caso nuevo para grupo propio y legado. Web focalizada 4/4 y tsc/build final aprobados.

La DEMO conserva dos grupos nuevos, uno del 03/12 finalizado y otro del 04/12 de ocho servicios/vehículos, capturando según el reloj de demostración. No son horarios oficiales ni garantía de cobertura. El simulador no crea automáticamente una secuencia de operaciones; repetir la preparación de la misma fecha reutiliza la cabecera. No se sobreescribe el legado.

## Integridad del contexto GPS y validación final (2026-12-04)
El inspector utiliza la asignación de la última captura, o del evento autorizado cuando no hay GPS; una reasignación posterior no transforma evidencia antigua en recorrido de otro vehículo/persona. Los tramos/distancias se separan también por asignación. Monitoreo municipal y empresarial añaden responsable (nombre de esa persona vinculada). Contrato aditivo necesario para identificar al responsable sin conceder a A4 consulta municipal de personas. Los listados empresariales aplican antes de paginar la misma restricción histórica/otorgamiento/revocación que ya exigía el detalle. Sin permisos, roles ni políticas nuevos.

Verificado con propietario/no propietario 8/8; navegador mapa/monitoreo/colectiva 3/3; alta web completa ampliada 1/1: selecciona recursos, revisa empresa/período, confirma dos servicios, persiste y retorna al mapa de ocho. Se mantuvieron aserciones de identidades, conteos y denegación. Escenarios DEMO 03 y 04 finalizados con ocho FIN cada uno; simulador finito, sin ciclos automáticos ni cierres históricos inventados.


## Continuidad y mejora PO — 2026-12-04
V29 se conserva; ninguna membresía se deduce por fecha ni se reemplaza identidad/evidencia histórica. Se añade búsqueda colectiva por rango, código/nombre, empresa/placa/responsable con paginación y autorización de fuente. Las trayectorias propias empresariales añaden identidad histórica sin abrir el directorio municipal. La reprogramación de servicios ejecutados/fiscalizados continúa bloqueada por procedimiento institucional pendiente.

Ampliación explícita PO bajo CU-30/RF-24: informe colectivo y otros cuatro formatos descriptivos; filtros y fuentes autorizados en servidor para preview/PDF/DOCX, con contexto de versión y responsable históricos, limitaciones y marca DEMO. Sin nueva migración, catálogo oficial, cumplimiento automático ni decisión institucional. Los escenarios DEMO coordinados del 03/04 se conservan con ocho servicios y rutas por calles de aproximadamente 2,86–6,30 km; no acreditan cobertura completa municipal ni evidencia real.

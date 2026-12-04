# CiviTraza — Inventario de rediseño por pantalla

**PROPUESTA.** Inventory of user-facing screen families based on the reported implementation and screenshots; not a verified source-code route inventory. Agent must reconcile against the actual router and Flutter navigation, including deep links, details, dialogs and permission variants. Do not build new duplicate pages. Each row is a deliverable, not a claim of completion.

| Pantalla / familia | Patrón y composición | Criterio de aceptación específico |
|---|---|---|
| Inicio público / reporte ciudadano | Hero simple, marca, acceso, canal si autorizado | CU-25 bloqueado: no formulario falso; no datos privados |
| Login / primer acceso / sesión | Formulario centrado, branding sobrio, validación clara; cuenta en menú | Flujo completo, accesibilidad, contraseña temporal según implementación |
| Panel administrador | 4–5 indicadores de cuentas, operadores, recursos; actividad autorizada | Métricas reales y destinos correctos |
| Panel autoridad | Filtros, mapa, actividad, resumen ejecutivo | Sin indicadores de cumplimiento no aprobados |
| Panel fiscalizador | Cola de revisión, evidencia, incidencias, expedientes | No priorización contractual inventada |
| Panel supervisor | Empresa/período, flota, personal, programación, correctivas | Solo alcance propio; métricas enlazadas |
| Usuarios | Directorio con búsqueda global, filtros y paginación; alta bajo demanda | Persona/cuenta en un flujo, sin segundo directorio redundante |
| Detalle cuenta | Drawer/página detalle: identidad, acceso, acciones, historial | Permisos por módulo; sin UUID, no credenciales |
| Perfiles de acceso | Cards compactas o tabla: propósito breve, alcance, cuentas, acciones; editor con matriz de permisos por módulo | Sin párrafos generados de permisos; A5 operación móvil; cambios por lote y revisión |
| Empresas y recursos | Directorio de empresas; detalle pestañas general, períodos, personal, vehículos | Una selección abre detalle inmediatamente |
| Mi empresa / personal | Directorio propio, búsqueda, incorporación, estado de cuenta, acciones contextuales | Sin acceso global; preservar alta de conductor autorizada |
| Rutas | Mapa dominante, lista buscable, toolbar de dibujo, versiones y drawer de propiedades | Guardado explícito, historial, OSRM sin fallback engañoso |
| Referencias espaciales | Mapa + lista compacta filtrable; editor lateral | Punto/geocerca diferenciados, versión y vigencia |
| Jornadas (municipal y empresa) | Directorio por fecha, filtros y estado; nueva planificación bajo demanda; detalle inmediato | No detalle al final; separar jornada colectiva propuesta del recorrido actual hasta migración |
| Asignación/reprogramación | Resumen de jornada y tabla de servicios; formulario contextual | Validación de período, ruta histórica, responsables y conflictos existentes |
| Centro de monitoreo / Mapa del día | Toolbar fecha/alcance, lista de vehículos agrupada, mapa amplio, inspector a demanda, capas | Comparar plan/GPS, aislar vehículo, identificar responsable y abrir expediente |
| Últimas posiciones municipal/empresa | Directorio de flota único, mapa y panel compartido | Conteo de vehículos distintos, inconsistencias de ejecución separadas |
| Trayectorias / revisión GPS | Mapa y línea de tiempo de muestras, hallazgos técnicos; parámetros avanzados plegados | Gaps visibles; datos originales intactos |
| Fiscalización / expedientes | Directorio, filtros, cabecera de identidad, mapa, timeline, tabs | Responsable histórico y decisión humana diferenciados |
| Incidencias / correctivas municipal y empresa | Directorio por tipo, búsqueda, filtros y drawer; timeline y acciones | No inventar coordenadas ni verificación/sanción automática |
| Reclamos y puntos críticos | Directorio + mapa o tabs; detalle lateral, antecedentes y actuaciones | Reclamo no equivale a punto crítico; no validación inventada |
| Historial | Directorio por fecha/empresa/periodo, resultados en tabla; detalle con línea de tiempo | Continuidad ante cambio de empresa, acceso histórico |
| Reportes | Filtros consistentes, métricas, gráfico y tabla paginada | Fuente/unidad de recuentos, acceso diferenciado de cero |
| Bitácora | Directorio y filtros solo si autorización existe | CU-31 permanece bloqueado; no abrir datos para decorar |
| Estados públicos y privados | 403, 404, carga, error red, vacío, sesión expirada | Acción clara, sin filtrar datos ni tratar error como cero |
| Flutter login/primer acceso | Material 3 personalizado; formulario y mensajes | Seguridad de sesión intacta |
| Flutter trabajo asignado | Lista de servicios de la jornada colectiva cuando exista; tarjeta ruta/vehículo/horario; mapa y CTA | Solo asignaciones propias, sin nuevo dashboard administrativo |
| Flutter ejecución/Mapa | Mapa principal, bottom sheet y botones inicio/fin, GPS, internet, cola | Captura nativa y registros originales; sin pérdida offline |
| Flutter incidencias/cuenta | Formulario compacto, confirmaciones, historial soportado y salida | Sin políticas nuevas, reintentos seguros |

## Estado de implementación web (2026-12-03)

Estados: **Implementado** = estructura rediseñada en código y verificada con pruebas. Ninguna fila cuenta con aceptación visual del PO.

| Familia | Ruta | Estado | Implementación |
|---|---|---|---|
| Inicio público | `/` (sin sesión) | Implementado (sin cambio estructural) | Portada y acceso; CU-25 sigue bloqueado. |
| Login / primer acceso | `/acceso`, primer acceso | Implementado | Panel de marca, validación por campo, controles de 48 px, barra de requisitos de contraseña. |
| Panel (autoridad, fiscalizador, supervisor) | `/` | Implementado | 5 KPI con unidad, recuentos secundarios, cola de revisión, mapa, 8 jornadas recientes con la tabla completa bajo demanda, vehículos distintos. Panel de empresa en la misma vista. |
| Usuarios / detalle de cuenta / perfiles | `/administracion/usuarios` | Implementado | Directorio con búsqueda y filtros; ficha de la persona en panel lateral; detalle de cuenta en vista propia con retorno al directorio; acceso efectivo como matriz de módulos; historial plegado. |
| Empresas y recursos | `/operadores` | Implementado | Directorio con ficha adyacente (General, Períodos, Personal, Vehículos); foco en la ficha al elegir. |
| Mi empresa | `/mi-empresa` | Implementado | Identidad de la empresa, resumen del período, personal, vehículos y accesos operativos autorizados. |
| Rutas | `/rutas` | Implementado | SIG de 3 columnas: directorio, mapa con barra de dibujo agrupada e inspector de versiones y formulario. |
| Referencias espaciales | `/referencias` | Implementado | SIG de 3 columnas: directorio filtrable, mapa con barra flotante y editor lateral. |
| Jornadas municipales | `/jornadas` | Implementado | Directorio con filtros en URL, paginación 25/50/100, alta en panel lateral y detalle adyacente. Etiquetadas como servicios individuales. |
| Programación de empresa | `/empresa/jornadas` | Implementado | Detalle lateral; sin UUID visibles. |
| Centro de monitoreo / mapa del día | `/monitoreo/mapa-dia` | Implementado | Filtros arriba, una fila por vehículo, mapa dominante, capas flotantes e inspector. |
| Últimas posiciones | `/monitoreo` | Implementado | Directorio de vehículos distintos, mapa y panel compartido. |
| Trayectorias | `/trayectorias` | Implementado | Mapa dominante, inspector del vehículo con responsable histórico, línea temporal de intervalos sin muestras. |
| Revisión GPS | `/revision-gps` | Implementado | Barra de consulta, mapa y resumen lateral, parámetros y diagnóstico plegados. |
| Monitoreo de empresa | `/empresa/monitoreo` | Implementado | Mismo patrón SIG, limitado al período concedido. |
| Fiscalización / expediente | `/fiscalizacion` | Implementado | Directorio con filas clicables y expediente en página propia con pestañas. |
| Correctivas municipal / empresa | `/correctivas`, `/empresa/correctivas` | Implementado | Directorio y expediente; en empresa, un único directorio con detalle lateral. |
| Reclamos y puntos críticos | `/reclamos` | Implementado | Registro bajo demanda y detalle lateral. |
| Historial | `/historial-servicio` | Implementado | Filtros compactos y detalle junto a los resultados. |
| Reportes | `/reportes-servicio` | Implementado | Filtros en una fila, gráfico descriptivo, tabla y limitaciones. Sin porcentajes. |
| Bitácora | `/bitacora` | Implementado; acceso bloqueado | Filtros, tabla y detalle lateral. CU-31 sigue bloqueado por autorización. |
| Estados 403/404/carga/error | global | Implementado (sin cambio estructural) | Mantienen mensajes y rutas. |
| Flutter | app móvil | Solo tema | `tema_civitraza.dart`; sin compilar en este corte. QA física pendiente. |

## Verificación CR-JOR-01 (2026-12-03)

- 15 rutas municipales recorridas en QA y DEMO a 1440/1024/390: 45 comprobaciones por entorno, sin desborde de documento ni errores JavaScript. Revisión GPS del administrador DEMO denegada según sus permisos. No es aceptación visual ni prueba exhaustiva de cada estado/pestaña.
- `/jornadas`: estructura nueva funcional, directorio colectivo primario y legado individual, detalle adyacente, asistente, edición local de varios servicios y confirmación atómica; paginación 25/50/100. Verificado también en navegador aislado.
- `/monitoreo/mapa-dia`: selector colectivo real, grupo completo o aislamiento, marcador único por última captura, plan/GPS/capas y responsable histórico; móvil recién abierto con filtros secundarios plegados y mapa antes del directorio.
- `/`: métricas separadas de padres, servicios y vehículos distintos. Inter local/OFL y sistema visual común. Se preservan las estructuras previas de administración, empresas, fiscalización, correctivas y consulta; no se afirma rediseño nuevo por solo compartir CSS.
- Flutter: contexto colectivo propio y corrección de compilación del mapa; 48/48 pruebas focalizadas, tema/captura preservados. QA física pendiente.
- Login, primer acceso, denegaciones y flujos anteriores conservan 30 pruebas aisladas de navegador. Nuevo flujo colectivo aprobado tras corregir la espera HTTP del arnés. Bitácora y canal ciudadano siguen bloqueados.

## Orden de implementación
A. Design foundations + shell; establish visual reference on dashboard, jornadas directory, map. B. Roll out existing directories/forms/details and dashboard variants; do not change domain semantics. C. Flutter visual parity and build using authorized commands, physical QA by user. D. Separate collective-jornada change after reviewing its impact (see CR). Avoid claiming that stage A/B implements the new domain. If user requests sequencing, visual uplift first, then functional change; no broad audit loop.

## Comprobación final de las variantes móviles (2026-12-04)
Contexto nuevo a 390: selector colectivo, ocho vehículos, filtros secundarios plegados, mapa antes del directorio, Inter cargada. Ambos supervisores: Mi empresa, programación, monitoreo y correctivas sin desborde ni errores JavaScript. Perfiles de acceso del administrador verificados en escritorio. La tabla de correctivas empresariales se convirtió a tarjetas móviles y sus documentos muestran nombres, no UUID. El nuevo E2E colectivo conserva aserciones de tamaño 1440/1024/390; fallo de 1024 corregido, prueba final 1/1. La aceptación visual detallada sigue siendo del PO.

## Confirmación final de flujos (2026-12-04)
Alta colectiva completa en navegador: dos servicios con período, versión, vehículos y responsables; revisión con empresa/período, confirmación 201 y persistencia. Acordeón controlado y selección conservada al retirar un servicio. Revisión móvil en tarjetas. Inspector con responsabilidad de la última evidencia, no una reasignación posterior; responsable disponible también para A4 sin directorio municipal. El inspector deja libre la franja de controles de zoom/pantalla completa en escritorio. Comprobación móvil nueva: mapa comienza a 514 px (antes 675), sin overflow, capas/filtros disponibles; se elimina solo descripción repetida, no datos operativos. Aceptación PO pendiente.

Verificación final del tablero empresarial (2026-12-04): agregación de todas las páginas autorizadas y supresión del subtotal ante error recuperable. Dos pruebas nuevas, conjunto focalizado 6/6; TypeScript/build aprobados. Esta corrección de exactitud no se declara como otro rediseño visual.


## Correcciones verificables del incremento final — 2026-12-04
| Familia | Cambio real | Límite de aceptación |
|---|---|---|
| Mapa del día / colectiva | Toolbar compacta, selector emergente buscable, directorio adaptable, mapa dominante e inspector contextual con valores apilados | Revisar manualmente nombres largos y cartografía disponible |
| Trayectorias / monitoreo empresa | Inspector fuera del mapa; responsabilidad histórica empresarial autorizada; detalles técnicos plegados | No acredita calidad física GPS |
| Selectores compartidos | Diálogo en capa superior, teclado/Escape, cierre al seleccionar, búsqueda y paginación; colectiva remota con cancelación | Selección preservada por URL en mapa |
| Reportes CU-30 | Centro de cinco plantillas, filtros pertinentes, preview y descarga PDF/Word reales, acciones contextuales | Formatos descriptivos, sin aprobación institucional inventada |
| Operación Flutter | Ejecución visible antes del mapa, identidad/contexto, GPS/Internet/cola separados y salida | APK debug; falta dispositivo físico |
| Resto de familias existentes | Se conserva el trabajo previo y la regresión de negocio; no se declara nuevo rediseño por importar CSS | Aceptación visual detallada por PO |

Smoke focalizado con datos DEMO, vehículo seleccionado, selector abierto/cerrado y reportes a 1920/1440/1024/768/390. Se comprueban anchos de mapa/panel, texto y scroll de componentes, además del overflow documental. Evidencia local en .local/ui-ux/cierre-producto.

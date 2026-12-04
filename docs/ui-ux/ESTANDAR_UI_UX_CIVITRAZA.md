# Estándar UI/UX de CiviTraza

Vigente desde UX-02.4; consolidación de producto del 2026-12-02. Estándar de presentación y desarrollo del producto; no constituye una política institucional de acceso ni la aprobación GAMW de los perfiles propuestos.

## Contrato mínimo para el mapa del conductor

La lista autenticada `/api/mis-jornadas` ya identifica la versión de ruta asignada, pero no devuelve su geometría. Para mostrar el mapa móvil sin abrir el catálogo municipal se añade `contextoOperativo.ruta.geometria` (GeoJSON LineString de esa misma versión) a la proyección existente. La consulta conserva su filtro por persona autenticada y sus relaciones históricas; no añade permisos, endpoints, tablas ni una ruta actual inferida. La copia offline por cuenta conserva este campo junto con la asignación. El mapa local no incorpora teselas ni límites oficiales y debe identificarse como referencia sin mapa base.

## Patrones de producto (2026-12-03)

- **Directorio → detalle**: las vistas de trabajo abren con un directorio filtrable (filtros en la URL para conservarlos al navegar desde tableros y mapas), no con un selector vacío. Ej.: `DirectorioJornadas` en fiscalización y correctivas.
- **Expediente**: cabecera con identidad (ruta, empresa, vehículo, responsable asignado, estado registrado), métricas breves, pestañas por fuente con permiso propio y **línea de tiempo** (`LineaTiempo`) solo con eventos almacenados; detalles técnicos en «Limitaciones» plegable.
- **Espacio SIG**: panel izquierdo (filtros, directorio con selección múltiple, capas con conteos), mapa central grande con pantalla completa y atribución, panel contextual único `PanelVehiculoJornada`. Plan discontinuo, observado continuo e interrumpido en intervalos sin muestras, color estable por vehículo, marcador de camión con placa y estado reciente/antiguo, rótulos ocultos a bajo zoom, sin rotación sin rumbo confiable.
- **Métricas navegables**: una métrica abre su vista filtrada autorizada; «—» = sin acceso, nunca cero.
- **Responsabilidad**: mostrar la persona y el vehículo de la asignación histórica de la jornada; nunca inferir supervisor ni personal vigente.
- **Contexto único**: todo mapa o tablero que selecciona un vehículo usa `PanelVehiculoJornada` con los adaptadores `contextoDesdeMonitoreo` / `contextoDesdeMapaDia`; no crear paneles alternativos.
- **Filtros recibidos**: una vista abierta desde un tablero aplica el rango/período recibido, lo muestra como chip y ofrece «Quitar filtro»; nunca lo descarta en silencio.
- **Encabezado**: toda página usa `EncabezadoPagina` (sección, título, una línea útil); sin enlaces «Inicio» redundantes con la navegación lateral.

## Identidad y composición

- Verde institucional `#075640` para marca, navegación y acción principal; secundario `#0D7965` y fondo `#F5F8F7`. Superficies blancas, bordes suaves y radio de 6 px. Sin gradientes decorativos ni colores de estado sin significado.
- Tokens canónicos en `apps/web/src/app/styles.css`; primitivas y composiciones institucionales en `apps/web/src/shared/ui/Institucional.tsx` e `institucional.css`. Reutilizar antes de añadir variantes.
- Sidebar de escritorio expandida por defecto y marca CiviTraza conservadas. El contenido administrativo aprovecha el ancho disponible; tablas y formularios mantienen proporciones legibles.
- Una acción principal por sección. Títulos describen la tarea; las explicaciones aportan decisiones útiles, sin párrafos sobre implementación. No exponer UUID, códigos de permiso, hashes, respuestas HTTP ni bloqueos internos en los flujos ordinarios.
- Los datos de prueba se distinguen mediante un indicador de entorno respaldado por la configuración del servidor. Traducir un marcador sintético para presentación nunca cambia la identidad persistida. No presentar personas sintéticas como personal municipal real.

## Primitivas y estados

| Necesidad | Componente o contrato compartido |
|---|---|
| Acción principal / secundaria / contextual / destructiva | `Boton`: primario / secundario / terciario / destructivo; clases canónicas `boton-*` para formularios existentes |
| Acción de icono | `BotonIcono`, etiqueta accesible obligatoria; Lucide local |
| Encabezado | `EncabezadoPagina` |
| Directorio | `TablaResponsiva`, `Busqueda`, `BarraFiltros`, paginación explícita |
| Selección múltiple buscable | `SelectorBuscable`; adaptación de permisos mediante `SeleccionPermisos` |
| Estado de cuenta | `EstadoCuenta`, texto y punto de estado; nunca solo color |
| Formulario | `Campo`, etiqueta asociada, `required`, ayuda breve y error recuperable |
| Resultado de operación | `Notificacion`, regiones `status` / `alert`; éxito únicamente después de confirmación del servidor |
| Confirmación sensible | `DialogoConfirmacion`, nativo, foco contenido, Escape y restauración de foco |
| Vacío / carga / error | `EstadoVacio`, `Carga` con esqueleto, `EstadoError` con reintento |
| Acciones contextuales | `MenuAcciones`, semántica nativa de detalles y cierre por Escape |
| Pestañas | `Pestanas`, controles y paneles vinculados, flechas, Inicio y Fin |

Los avisos de operación son persistentes y no bloqueantes; no depender de un toast que desaparezca antes de poder leerlo. Mientras una solicitud esté en curso, impedir doble envío y anunciar procesamiento. Conservar valores tras fallos recuperables. Las acciones destructivas requieren confirmación y el motivo que exija la política de auditoría existente.

## Administración de acceso

1. Separar **Cuentas** y **Perfiles de acceso**. El catálogo no precede al detalle de una cuenta.
2. Buscar cuentas por persona o usuario y filtrar por estado/perfil. Mostrar diez por página, sin listas internas infinitas. Buscar sobre todo el directorio autorizado, no solo sobre la página visible.
3. Usar paginación del servidor cuando exista. Los endpoints actuales solo ofrecen desplazamiento; UX-02.4 carga sus páginas y aplica filtros/paginación en memoria. Las consultas de metadatos se limitan a seis concurrentes. Un fallo no debe presentar datos parciales como totales completos. Para directorios de gran tamaño, evaluar un contrato de búsqueda antes de ampliar esta solución; no inventar filtros del servidor.
4. Contar cuentas únicas por perfil a partir del directorio autorizado. `cuentas_afectadas` del catálogo actual cuenta asignaciones, no necesariamente personas distintas; no renombrarlo como cuentas sin deduplicar.
5. Mostrar persona, usuario, estado, perfiles y afiliación autorizada. Los perfiles representan acceso funcional, no cargo laboral ni aprobación institucional.
6. Separar base heredada, adicionales y restricciones. La identidad visual de un permiso es código + período; agrupar por ámbito y después por área funcional. Una concesión explícita cubierta por la base no se cuenta como adicional. Conservarla en el servidor y permitir su gestión contextual como concesión anterior.
7. El acceso efectivo visible procede de `efectivos` del servidor. Las proyecciones del diálogo solo anticipan diferencias; jamás autorizan acciones. Preservar múltiples asignaciones, antecedentes y restricciones prioritarias.
8. Seleccionar permisos mediante búsqueda, grupos plegables, casillas y contador. Preparar varias selecciones y revisar un único lote con un motivo. Retirar adicionales, restringir heredados y editar un perfil compartido son operaciones distintas.
9. Mostrar ámbito empresarial/período una vez por grupo o selector contextual. No repetir etiquetas municipales en cada permiso. No ocultar una ampliación histórica autorizada.
10. Una edición compartida debe mostrar cuentas afectadas, permisos añadidos/retirados/sin cambios y versión antes de confirmar. No alterar el nombre persistido de una plantilla únicamente para mejorar su etiqueta.
11. Conservar nonce de reintento, revisión optimista, auditoría y validación autoritativa de todos los elementos. No deducir escritura a partir de consulta. Ocultar acciones sin capacidad; explicar una restricción solo donde permita entender la cuenta protegida, propia o inactiva.

Áreas: Administración institucional; Planificación y programación; Ejecución operativa; Monitoreo GPS y trazabilidad; Fiscalización; Incidencias y acciones correctivas; Reclamos y puntos críticos; Historial, reportes e indicadores. Solo renderizar grupos con permisos técnicos existentes; no inventar permisos web para llenar una categoría. El conductor conserva su flujo móvil por asignaciones.

## Adaptación y accesibilidad

- Verificar 1440, 1024 y 390 px. En móvil, convertir tablas administrativas en filas compactas con etiquetas; no comprimir tablas de escritorio ni encoger tipografía para hacerlas caber.
- Mantener controles táctiles de al menos 40 px, entradas móviles de 16 px, foco visible y nombres accesibles. Texto largo debe envolver sin perder acciones.
- Usar encabezados jerárquicos, tablas con encabezados, etiquetas asociadas, regiones de estado y detalles/pestañas nativos o accesibles. No usar color como única señal.
- Tab / Shift+Tab / Enter / Escape deben funcionar en selección y confirmación. Restaurar foco al disparador. Respetar reducción de movimiento.

## Verificación para futuros incrementos

Probar búsqueda/vacío/carga/error, acciones autorizadas y denegadas, persistencia y efectos con JWT existente. Las escrituras E2E se ejecutan exclusivamente con el arnés PostgreSQL efímero; sobre QA persistente usar lectura y cancelación. Comparar capturas reales antes/después y conservarlas ignoradas. Este estándar no amplía CUs ni sustituye la aceptación de producto, la evaluación formal de accesibilidad o las decisiones institucionales pendientes.

## Consolidación operativa del 2026-12-02

- `SeleccionBuscable` es selección única con búsqueda, radios nativos, foco de retorno y ocho opciones por página. No confundir con `SelectorBuscable` para múltiples permisos. Los listados de servidor conservan su paginación; una página menor no puede dejar la selección vacía por conservar el índice anterior.
- `operacion.css` extiende los mismos tokens, formularios, tablas, estados y controles a las superficies existentes. Se conservan la navegación expandida, modo compacto, grupos independientes y drawer móvil. Los cambios de disposición requieren QA manual a 1440/1024/390; no se declara certificación de accesibilidad ni revisión visual automatizada.
- Alta: Persona → Cuenta → Perfil y ámbito → Confirmación. Persona, vínculo, función operativa, cuenta y autorización siguen separados. Municipal no exige empresa; empresa/período se eligen una vez. A1 protegido no aparece como opción asignable. Nombre canónico A2: Autoridad municipal. La credencial temporal se entrega manualmente y el primer cambio es obligatorio; no afirmar envío de correo ni recuperación automática.
- Una capacidad de consulta no habilita escritura. Rutas, programación, asignación y referencias leen facultades efectivas explícitas; el servidor revalida cada operación. Reprogramar desde el espacio empresarial, no ofrecer el endpoint municipal bloqueado. La consulta de una jornada no debe cargar catálogos de personal/vehículos si no requiere asignar.
- El panel usa recuentos del reporte existente y recursos autorizados; las fuentes sin acceso o indisponibles no se convierten en cero. Fecha de servicio de Bolivia; no inferir perfil por nombre de usuario ni presentar KPI oficiales. No se inventa carga de inspecciones asignadas cuando no existe esa información.
- Mapas: referencia histórica azul discontinua, muestras GPS verde azulado, antigüedad/inferencia gris. Conectores inferidos apagados por defecto y rotulados; controles de capas/ajuste, leyenda y aviso de mapa base no disponible. Mantener precisión, captura/recepción, corte y paginación. Las comparaciones existentes son técnicas y provisionales; no determinan recolección ni cumplimiento.
- Fiscalización organiza jornada/recursos, GPS, inspecciones y resultado humano en pestañas. Los paneles conservan formularios; el mapa se redimensiona al hacerse visible. Atención empresarial y verificación municipal permanecen separadas. Los catálogos oficiales y fotografías no se habilitan para mejorar una pantalla.
- Reclamos/puntos e historial/reportes seleccionan antecedentes de APIs privadas ya autorizadas; no exigen transcribir UUID en el flujo ordinario. La referencia de diagnóstico conserva la apertura contextual sin conceder acceso a otros catálogos. CU-25 no es un canal operativo público.
- Flutter reutiliza marca, icono y paleta. Primer acceso bloquea trabajo hasta rotar la sesión; al cerrar se retira la sesión local antes de esperar red. El mapa vectorial es de la versión asignada, sin mapa base; las muestras locales se distinguen de la referencia. GPS nativo, Internet, pendientes y recepción del servidor no son estados equivalentes. No alterar ni descartar colas por presentación.

## Sistema de producto v3 (2026-12-03, pendiente de aceptación visual del PO)

Integra `CIVITRAZA_ESTANDAR_PRODUCTO.md` en el código existente; no hay un segundo sistema.
- **Fuente única:** `apps/web/src/shared/ui/civitraza.css` se carga al final (`main.tsx`). Redefine los tokens heredados (`--ct-*`) con la paleta v1.0, tipografía 28/20/16/15 px, radios 8/12/16 y foco #2563EB. Inter solo si está instalada; no se descargan fuentes.
- **Ancho:** se elimina la columna de documento (`main {max-width:48rem}`); directorios, tableros y SIG usan todo el ancho. Solo los estados 403/404 y la sesión quedan acotados.
- **Primitivas:** `ct-encabezado` (título, subtítulo breve y una acción primaria), `ct-herramientas` (filtros en una fila), `ct-kpis` y `ct-metricas-secundarias`, `ct-maestro` con `PanelDetalle`/`ct-detalle-panel` (columna adyacente de 400–520 px; cajón fijo por debajo de 1200 px), filas `data-fila` con selección visible y paginación de 25/50/100.
- **SIG (`ct-espacio-sig`):** filtros arriba, directorio de 300 px con una fila por vehículo (responsable de la asignación histórica; los servicios se despliegan bajo demanda), mapa dominante, capas en un panel flotante plegable, leyenda compacta e inspector a demanda. En 390 px el inspector pasa a hoja inferior.
- **Términos:** cada jornada existente se rotula como servicio individual; la jornada colectiva (CR-JOR-01) no se simula.
- **Flutter:** `lib/app/tema_civitraza.dart` aplica el mismo lenguaje (Material 3; 24/18/16/14 sp; objetivos ≥48 dp). No cambia la lógica de GPS, la cola ni la sincronización.

## Consolidación ejecutable CR-JOR-01 (2026-12-04)
La base visual es shared/ui/civitraza.css, común a QA/DEMO. Inter variable está empaquetada en public/fonts/inter/ con OFL.txt; fuente oficial https://github.com/rsms/inter (docs/font-files/InterVariable.woff2 y LICENSE.txt). Sin dependencia de fuente externa en ejecución. Revisar precedencia tras navegación lazy y un contexto móvil nuevo.

La planificación distingue padre colectivo y servicio individual. Directorio con detalle adyacente; asistente con servicios editables antes de confirmar transaccionalmente. SIG selecciona una agrupación persistida, no una fecha inferida; un marcador por vehículo, muestras/gaps originales. En móvil mapa antes de directorio y filtros secundarios plegables. Métricas separan padres, servicios y vehículos sin inferir cumplimiento.

Se preservan las estructuras anteriores; importar CSS no acredita un rediseño nuevo completo ni aceptación AA. Flutter conserva tema/captura/colas; /api/mis-jornadas añade solo código/nombre del grupo propio. Corregida colisión Path restringiendo latlong2 a LatLng. Cartografía configurable con atribución y vista vectorial; proveedor productivo y QA física pendientes.

Contexto GPS verificado (04/12): identificar persona/vehículo desde la asignación asociada a la evidencia, separar tramos por asignación y respetar el alcance histórico también en listados paginados. El campo responsable del contexto empresarial evita pedir facultades municipales al supervisor. La confirmación colectiva muestra empresa/período y recursos; el retiro del servicio activo conserva un editor disponible.

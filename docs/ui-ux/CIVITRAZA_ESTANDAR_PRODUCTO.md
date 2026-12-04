# CiviTraza — Estándar de producto y experiencia v1.0

**Estado:** PROPUESTA de diseño para implementación y aceptación del PO, 2026-12-03. No sustituye requisitos institucionales ni certifica accesibilidad. Complementa el estándar existente `ESTANDAR_UI_UX_CIVITRAZA.md`: integrar sus decisiones compatibles, no mantener dos sistemas de diseño. Aplicar al código actual, no a una app nueva.

## 1. Objetivo y referencias

Diseño institucional sobrio, contemporáneo, operacional: menos explicación, más decisiones. Referencias primarias (consultadas 2026-12-03):
- Esri, Effective dashboards: https://doc.arcgis.com/en/dashboards/latest/reference/author-effective-dashboards.htm — jerarquía, agrupación y uso moderado del color.
- Esri, Sidebar: https://doc.arcgis.com/en/instant-apps/latest/create-apps/sidebar.htm — mapa dominante, lista de capas, detalles y filtros.
- Esri, Real-Time Dashboards: How Are They Used?: https://www.esri.com/about/newsroom/insider/real-time-dashboards-how-are-they-used — referencia histórica de saneamiento urbano de Los Ángeles, no fuente de requisitos GAMW.
- Samsara, Access the Samsara Dashboard: https://kb.samsara.com/hc/en-us/articles/4410663027981-Access-the-Samsara-Dashboard — directorio de flota y mapa.
- IBM Carbon, Data table: https://v10.carbondesignsystem.com/components/data-table/usage/ — herramientas de búsqueda, filtros y acciones de tabla.
- W3C, WCAG 2.2: https://www.w3.org/TR/WCAG22/ — objetivo AA, verificar sin declarar certificación.
- Android, Make apps more accessible: https://developer.android.com/guide/topics/ui/accessibility/apps — objetivos táctiles de 48 dp.

No copiar marcas, pantallas o indicadores contractuales. Los tamaños, tokens y composiciones siguientes son decisiones propuestas específicas de CiviTraza.

## 2. Identidad visual y tokens

| Token | Valor |
|---|---|
| Brand / sidebar | #064E3B |
| Primary action | #08745B |
| Primary hover | #065C49 |
| Selected background | #E1F2EB |
| Canvas | #F3F6F8 |
| Surface | #FFFFFF |
| Text primary | #142A25 |
| Text secondary | #475569 |
| Border | #DCE4E7 |
| Info | #175CD3 / #EFF6FF |
| Success | #166534 / #E8F5EC |
| Warning | #92400E / #FFF3D6 |
| Error | #B42318 / #FEECEB |
| Focus | #2563EB |

Use existing CiviTraza logo and isotipo. No unverified municipal coat of arms. Green identifies the product, not every status. Use color + text/pattern/icon, not color alone. No excessive gradients, glassmorphism, shadows or decorative cards. Map layers use a separate categorical palette, stable per vehicle, with planned vs observed line patterns and accessible contrast.

**Typography:** Inter (locally bundled only if licensed and already available or approved); fallback `system-ui, -apple-system, Segoe UI, sans-serif`. Do not depend on external fonts at runtime. Web: page H1 28/36 semibold 650–700; H2 20/28 600; H3 16/24 600; body 15/23 400; label 13–14/20 500; table 14/20; captions 12/18; KPI 30–36/40 650 tabular numerals. These are CSS px / line-height. Avoid all-caps except rare compact section labels. Use readable Spanish dates and sentence case. Flutter: Material 3 type scale adapted (title 24, section 18, body 16, labels 14 sp); respect text scaling.

Spacing grid 4/8/12/16/24/32/40; radii 8 buttons/fields, 12 cards, 16 drawers/dialogs; subtle surface border plus one restrained shadow. Primary control height 44 px, standard 40–44; mobile targets >=48 dp; icon buttons have accessible names. Verify contrast 4.5:1 normal text / 3:1 large text and applicable UI contrast, keyboard focus and 200% zoom. Do not equate these with full WCAG compliance.

## 3. Layout contract

- Desktop shell: sidebar 232–248 px expanded by default, 64–72 px collapsed on request, topbar 64 px, breadcrumb and account. Use `min-width:0` in flex/grid. Remove technical footer from normal navigation; keep help/context available. Responsive drawer at narrow width with focus management.
- Content directories and dashboards use the full available width with 24–32 px padding; no universal narrow max-width. Optional max 1600 px only for readable wide content; GIS and master/detail are fluid. Form reading column 640–800 px only when appropriate. No fixed viewport heights causing hidden page titles, sticky bars overlapping content or scrollbars on tab labels.
- Page header: title + short task-oriented subtitle + one dominant action. Filters and counts below. No repeated breadcrumb links or paragraphs explaining implementation.
- Directories: one search bar, practical filters, result count, sortable columns where supported, pagination with 25/50/100 (server-backed if feasible), row click plus explicit accessible action. Do not show a list and a redundant select for the same records. Keep selection and filters on return.
- Detail: on desktop open a side drawer 420–560 px or adjacent master/detail column; on mobile dedicated detail screen or bottom sheet. Never append selected detail below the entire list. Focus/scroll to detail immediately. Preserve back navigation and URL where needed.
- Create/edit: on-demand drawer/dialog for short forms; full workspace for complex routing/jornada. Label fields above input, group related fields, mark required fields, validate inline; submit only once, keep entered values on rejection, show success only after server confirms. Error messages distinguish permission, validation, conflict and connectivity. No retry button on definitive 403.
- Text: replace technical strings (`PENDING`, `UUID`, `RF`, `CU`, permission codes, 'sin prueba negativa') with actionable Spanish. Put diagnostics in authorized help or technical logs. Keep an unobtrusive demo banner and essential caveats at the decision point, not repeated per row.

## 4. Interaction system

Primary filled button, secondary outline, ghost/text for tertiary actions, destructive confirmation with entity name and consequence. Include focus, hover, disabled, busy and success states. Use a consistent icon set (existing SVGs or approved Lucide-compatible icons), 18–20 px, not emoji. Notifications: short success/error toast + inline field issue where relevant; do not hide important errors only in a toast. Skeletons for loading, useful empty states, retry for transient failures, no error interpreted as zero. No dummy buttons. Server authorization is definitive; do not infer write from read. Hidden unauthorized menu items and actions; direct URLs retain correct 403. Screen readers: labels, aria-live, correct table semantics, focus restoration.

## 5. GIS workspace contract

At desktop 1440: shell 240, workspace full remaining width; compact filter toolbar at top; map dominant (aim >=55% of workspace when panels open, >=70% with inspector closed), left directory 260–320 px, right inspector 300–360 px on demand or overlay. Avoid a three-column layout inside a narrow centered wrapper. At 1024 use collapsible left panel and overlay inspector; at 390 use map + bottom sheet. Respect map attribution in all modes. Never hide zoom controls.

Default: selected date and scope; show summary counts distinct vehicles and individual services. One collapsed row per vehicle with assigned responsible person, route/sector and state; expand to trips only on demand. Search plate/name/route. Layer control in independent collapsible panel: planned, recorded GPS, raw samples (off by default), control points, geofences and only georeferenced incidents (if actually supported). Map legend compact and visible. Fit visible routes, not whole municipality by default when viewing a single trip; territory overview available when selected. Use actual historical route version. Observed path = derived rendering of recorded sample sequences; gaps broken, inference optional and visibly different. No coverage/compliance implication. Clicking truck, planned path or directory selects the same journey/vehicle; show historical driver and actual scope. Live mode: unique vehicle marker, count matches distinct vehicles; concurrent open executions indicated separately. Historical mode: no active-truck marker for each old trip by default; optional last recorded positions. No raw-coordinate noise on primary panel.

## 6. Dashboard contract

One question per block: what is scheduled, what is recorded, where is evidence, what needs human review? Primary 4–5 KPIs max; secondary metrics on demand. Clear range and filters; map + actionable work queue + compact chart + recent activity. No full journey table by default; show 5–8 recent rows and link to directory. KPI counts must name actual unit and source; no `Vehículos en jornada` counting trips. Label unavailable separately from 0. No invented percentages or trends. Never label GPS coincidence as collection compliance. All drilldowns preserve filters and authorization.

## 7. Acceptance gate (not merely a build)

For every route in the matrix: main task apparent within 5 seconds in manual review; primary action visible; list-to-detail immediate; no redundant selectors; empty/loading/error/403 states; keyboard focus; no overflow at 1440/1024/390; all data and actions real; authorized scope and history preserved. Visual verification at normal zoom, not a scaled-down screenshot. Check contrast programmatically where available. User approves representative screens first, then complete consistent rollout; do not mark full acceptance without manual QA. Existing E2E baseline reported 30/30 and Vitest 124/124; preserve assertions and record actual final results. Flutter build and physical QA separate. Avoid mass screenshots; provide entry URLs and a concise checklist.

## Aplicación verificada CR-JOR-01 (2026-12-04)
Inter está empaquetada con OFL en apps/web/public/fonts/inter, sin descarga en ejecución. V29 incorpora el padre colectivo; legado sin agrupación inferida. SIG móvil conserva selector colectivo visible, filtros secundarios plegables y mapa antes del directorio. QA/DEMO sirven las mismas fuentes, con datos/indicador distintos. Mantener separación entre estructuras implementadas, comprobaciones técnicas y aceptación visual pendiente; no afirmar WCAG AA por solo compilar.


## GIS y documentos — precisión de implementación (2026-12-04)
El espacio GIS usa directorio de 260–300 px, mapa flexible con min-width:0 e inspector de 320–380 px solo al seleccionar. Cuando el ancho no alcanza, directorio y filtros se pliegan y el inspector pasa a hoja contextual; no comprimir tres columnas en teléfono. Etiquetas/valores apilados, cabecera accesible y scroll vertical controlado. Verificar dimensiones de componentes y nombres largos: ausencia de overflow del documento no acredita legibilidad. Evitar overrides globales y selectores expandidos para un único valor.

Selectores: diálogo/combobox compacto con búsqueda, teclado, cancelación de petición, estados, cierre y resumen elegido; usar capa superior cuando el contenedor pueda recortar. Capas GeoJSON propias deben inicializarse al cargar el estilo y seguir visibles si falla la cartografía externa; conservar atribución y aviso honesto.

CU-30: A4, márgenes coherentes, verde discreto, páginas numeradas y encabezados de tabla repetidos; Word con párrafos/tablas editables. Una fuente autorizada para preview y ambos formatos; no sustituir PDF por imprimir ni Word por HTML renombrado. DEMO discreto en documentos sintéticos; no sellos/firmas/aprobaciones fabricadas. El formato descriptivo no constituye aprobación GAMW.

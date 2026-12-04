# Cobertura territorial de demostración — Warnes

Fecha de preparación: 04/12/2026, America/La_Paz. Circuitos ilustrativos, sin afirmar cobertura contractual, capacidad municipal total ni aceptación física del camión. **Estado técnico: lote corregido aplicado y verificado tras restauración exclusiva de DEMO expresamente autorizada por el PO.** V30 concurrente preservada; QA sin fixtures. Aceptación territorial municipal y física pendiente.

## Fuentes y alcance

- [GAMW, rendición final 2023](https://warnes.gob.bo/wp-content/uploads/2024/02/RPCF-2023.pdf): apartados distritales, pp. impresas 41–44; cronogramas históricos de residuos, pp. 316–319. Se consultó el PDF descargado. Referencia histórica, no obligación ni horario contractual vigente.
- [GAD Santa Cruz, estudio metropolitano 2025](https://sczmetropoli.santacruz.gob.bo/Docs/DIDAM/Estudios/2025/14-implementacion-equipamiento-metropolitano-2025.pdf#page=53): apartado 15.3, mapa 8, leyenda de once distritos; referencias al PTDI y Agenda Urbana. Se consultó el contenido indexado; no se obtuvo un archivo vectorial oficial ni se digitalizó su mapa como límite oficial.
- PTDI Warnes 2021–2025: identificado en el estudio anterior; copias secundarias públicas localizadas. No se obtuvo una edición municipal firmada con límites vectoriales. La adscripción operativa no sustituye esa validación.
- [OpenStreetMap](https://www.openstreetmap.org/copyright): red vial y lugares mediante Overpass/Nominatim, consultas puntuales cacheadas el 04/12/2026. Datos ODbL; atribución conservada. 4.897 vías en la extracción regional; se seleccionaron nodos de calles públicas residenciales/locales. La ausencia de restricción OSM no certifica acceso de vehículo pesado.
- [OSRM](https://project-osrm.org/): perfil driving, puntos ordenados, geometría completa y caché local. No optimización, licencia de transporte ni validación HGV. No se consulta por cada jornada.
- Juan Pablo II: existencia documentada por GAMW; ubicación de trabajo aproximada corroborada con [referencia geográfica secundaria](https://bolivia.worldplaces.me/es/view-place/57417555-urbanizacion-juan-pablo-ii.html). Su perímetro barrial no está verificado.

Las fuentes institucionales/intervistas del proyecto no suministraron para este incremento una cartografía distrital vectorial aprobada. No se atribuye a entrevistas información geográfica que no contienen.

## Los once distritos en el análisis

| Distrito histórico / área | Referencia territorial | Circuito de demostración | Estado geográfico |
|---|---|---|---|
| 1 | Centro y barrios de Warnes | C01; parte urbana de C02 | Localización y calles verificadas; límite distrital no certificado |
| 2 | Áreas urbanas; Valle Sánchez e Integración del Norte | C03 | Lugares y calles OSM; adscripción nominal histórica, sin polígono oficial |
| 3 | Satélite Norte, Pentaguazú 1, Buena Fe, Juan Pablo II y Clara Chuchío | C04, parte C05, C06, C07 | Cronograma GAMW y lugares OSM; Juan Pablo II aproximado |
| 4 | Villa Barrientos, Clara Sauce | Sin circuito validado hasta esas comunidades | Considerado; no simular cobertura rural sin trazado validado |
| 5 | La Marina, Batavia | Sin circuito validado | Considerado; extensión rural pendiente |
| 6 | Las Barreras, Azuzaquí | C02 | Nombres institucionales y ubicaciones OSM; calles y conexión vial |
| 7 | Los Chacos, La Esperanza | Sin circuito validado | Los Chacos georreferenciado; fuera del recorte operativo elegido |
| 8 | La Reforma, Chané Rivero | Sin circuito validado | Referencia institucional; georreferenciación operativa pendiente |
| 9 | El Tajibo, Manchego | Sin circuito validado | Referencia institucional; vialidad rural pendiente |
| 13 | Juan Latino, Naranjal | Sin circuito de recolección validado | Ubicaciones OSM identificadas; no confundir análisis con prestación |
| 14 | Pentaguazú 2 y 3 y otras áreas orientales | Parte C05 | Lugares OSM y referencia institucional; presencia parcial, sin límite oficial |

La numeración documentada es **1–9, 13 y 14**, no una sucesión inventada del 1 al 11. Los siete circuitos amplían la presencia norte/sur/oriente y representan áreas de cinco distritos históricos, con distinta certeza de adscripción; los otros seis permanecen explícitos en el análisis. No representan todas las comunidades ni todas las calles municipales.

## Referencias puntuales de ubicación

Coordenadas WGS84, **longitud, latitud**. Puntos de referencia, no centroides oficiales de barrios.

| Área | Longitud | Latitud | Comprobación |
|---|---:|---:|---|
| Warnes centro | -63.1662 | -17.5108 | Calles OSM y escenario previo |
| Las Barreras | -63.177419 | -17.448461 | Nominatim, Municipio Warnes |
| Azuzaquí | -63.159301 | -17.431310 | Nominatim, Municipio Warnes |
| Integración del Norte | -63.170898 | -17.598165 | Nodo OSM 5548372364 |
| Valle Sánchez | -63.164224 | -17.659672 | Nominatim, Municipio Warnes |
| Satélite Norte | -63.134249 | -17.602993 | Nominatim, Municipio Warnes |
| Pentaguazú 1 fase 2 | -63.103915 | -17.562128 | Nodo OSM 13606577703 |
| Pentaguazú 2 | -63.094340 | -17.587592 | Relación OSM 11737543; área barrial OSM, no distrito |
| Pentaguazú 3 | -63.053737 | -17.604711 | Vía/área OSM 848223404 |
| Juan Pablo II | -63.150450 | -17.585770 | Aproximación secundaria; perímetro pendiente |
| Buena Fe | -63.136174 | -17.616028 | Mercado, vía OSM 828616371 |
| Clara Chuchío | -63.105099 | -17.617091 | Nodo OSM 4574015740 |
| Juan Latino | -63.218536 | -17.439479 | Nominatim; fuera de los siete circuitos |
| Naranjal | -63.184538 | -17.389506 | Nominatim; fuera de los siete circuitos |
| Los Chacos | -63.017548 | -17.291023 | Nominatim; extensión rural pendiente |

## Siete circuitos y programación ilustrativa

Nuevas referencias `WAR-C01-TER` a `WAR-C07-TER`, versión 1: las rutas y versiones anteriores permanecen intactas. Longitud calculada en PostGIS sobre geography/EPSG:4326; no es distancia GPS observada. Los puntos ordenados están sobre vías OSM, con ajuste OSRM de 0 m en esta caché.

| Circuito | Recorrido nominal | km geodésicos | Puntos ordenados | Horas | Media de planificación km/h |
|---|---|---:|---:|---:|---:|
| WAR-C01 | Centro y mercados de Warnes | 15,049 | 21 | 4 | 3,76 |
| WAR-C02 | Norte de Warnes, Las Barreras y Azuzaquí | 48,922 | 23 | 4 | 12,23 |
| WAR-C03 | Integración del Norte y Valle Sánchez | 50,277 | 29 | 4 | 12,57 |
| WAR-C04 | Satélite Norte y calles residenciales | 13,793 | 26 | 4 | 3,45 |
| WAR-C05 | Pentaguazú 1, 2 y 3 | 45,069 | 24 | 4 | 11,27 |
| WAR-C06 | Juan Pablo II y Buena Fe | 25,539 | 29 | 4 | 6,38 |
| WAR-C07 | Clara Chuchío y accesos residenciales | 27,419 | 21 | 4 | 6,85 |

Franja de trabajo elegida: **10:15–14:15 Bolivia**, para evitar los turnos y recursos ya conservados. No es horario municipal oficial. C02 y C03 incluyen conexiones RN4 importantes (aproximadamente 52 % y 42 % de la distancia OSRM), además de calles interiores; no son únicamente una conexión entre dos extremos. Los recorridos necesitan aceptación municipal de transitabilidad pesada, superficie, giros y condiciones actuales. No se afirma que cuatro horas sean una capacidad contractual de recolección.

Se prepararon 42 puntos de referencia y 14 ventanas poligonales válidas de sector, sobre siete versiones. **Las geocercas son ilustrativas, no límites de distrito ni barrio.** No se han inventado sellos, obligaciones, sanciones ni determinaciones humanas.

## Calidad del lote

La primera carga propia fue rechazada por 294 saltos artificiales de velocidad. Se conservan respaldos protegidos del estado anterior, lote rechazado y estado V30. El PO autorizó restaurar exclusivamente DEMO y cargar la corrección. Se completó sin desactivar protecciones ni modificar evidencia original; V30 y revocaciones preservadas.

Resultado persistido: **183.092 GPS históricos, máximo15,08 km/h, cero intervalos >55 km/h**, cero muestras con recepción anterior a captura/asignación o responsable inválido. Umbral técnico del fixture, no KPI. 7.522 muestras tienen recepción demorada más de dos minutos; los huecos no se rellenan. 30 colectivas/210 servicios históricos, 1 actual/7 y 7 futuras/49 sin evidencia futura. Repetición idéntica en57 tablas; preservación de56 tablas originales por base más V30. 35 incidencias/40 inspecciones/40 reclamos/15 candidatos/20 correctivas/12 respuestas; cero decisiones oficiales añadidas.

Cuatro capturas revisadas: .local/demo/verificacion/territorial/01-colectiva-completa.png, 02-satelite-norte.png, 03-responsable-historico.png, 04-reporte-historico.png. El encuadre inicial se corrigió para incluir los siete vehículos. Responsabilidad histórica mostrada: Óscar Nogales, servicio Pentaguazú del01/12. No se afirma cobertura integral de todos los distritos rurales ni capacidad de siete camiones para todas las calles.

# Procedencia de datos geográficos y licencias de terceros

## Licencia del proyecto

El repositorio **no declara una licencia de software** propia. Esta consolidación no añade ninguna: la decisión corresponde
al autor del proyecto académico.

## Datos geográficos versionados (`scripts/demo/datos/`)

| Archivo | Contenido | Fuente | Licencia / obligación |
|---|---|---|---|
| `rutas-territoriales.json` | Siete circuitos DEMO (WAR-C01…C07) con geometría por calles y versiones | Red vial OpenStreetMap + enrutamiento OSRM (perfil *driving*), consultas puntuales cacheadas el 04/12/2026 | Base de datos derivada de OSM: **ODbL 1.0**; atribución «© colaboradores de OpenStreetMap» |
| `rutas-warnes.json` | Itinerarios de la base DEMO heredada | OSM + OSRM, cacheado | ODbL 1.0, atribución OSM |
| `fuentes/red-vial-osm.json`, `fuentes/lugares-osm.json`, `fuentes/geocodificacion-osm.json` | Extractos OSM (Overpass/Nominatim) usados para elegir calles y lugares | OpenStreetMap | ODbL 1.0 |
| `fuentes/c05-borrador-inicial.json` | Borrador de trabajo del circuito C05 conservado como trazabilidad | Derivado de OSM/OSRM | ODbL 1.0 |

Obligaciones ODbL que se mantienen: atribución visible a OpenStreetMap en la web y en la app (la interfaz la muestra con el
mapa base), indicación de que los circuitos son una **base de datos derivada** y disponibilidad de estos datos derivados bajo
ODbL junto con el repositorio. Referencia: <https://www.openstreetmap.org/copyright>.

No se versionan teselas de mapa. Las teselas de `tile.openstreetmap.org` se usan solo en QA/DEMO de bajo volumen, con
atribución visible y sin descarga masiva ni precarga (política de uso de la OSMF). El servidor público
`router.project-osrm.org` se usa únicamente al editar rutas de forma puntual; **ninguno de los dos es infraestructura de
producción**. La instalación no consulta servicios de enrutamiento: carga las geometrías cacheadas.

## Limitaciones geográficas

- Los siete circuitos son **ilustrativos**: no son rutas oficiales, contractuales ni optimizadas del GAMW.
- No existen polígonos distritales oficiales en el repositorio y no se inventan. Se analizan once distritos históricos;
  cinco tienen presencia parcial en los circuitos y seis (rurales) quedan sin circuito validado.
- La ausencia de restricciones en OSM no certifica el acceso de un camión recolector (no se usó perfil HGV).
- Juan Pablo II tiene ubicación aproximada; su perímetro barrial no está verificado.

Detalle y fuentes institucionales consultadas: [MATRIZ_COBERTURA_TERRITORIAL_DEMO.md](../qa/MATRIZ_COBERTURA_TERRITORIAL_DEMO.md).

## Documentos institucionales no redistribuidos

La rendición pública de cuentas GAMW 2023 (`RPCF-2023.pdf`) y sus extractos se consultaron como referencia histórica y **no se
incluyen** en el repositorio; se citan por su URL pública en la matriz territorial.

## Recursos y dependencias de terceros

| Recurso | Licencia |
|---|---|
| Fuente Inter (`apps/web/public/fonts/inter/`) | SIL Open Font License 1.1 (`OFL.txt` incluido) |
| Apache PDFBox 3.0.8 y Apache POI OOXML 6.0.0 (informes PDF/DOCX) | Apache License 2.0 |
| Spring Boot 4.1.2, Flyway, PostgreSQL JDBC | Apache 2.0 / BSD-2 (según cada artefacto) |
| MapLibre GL JS, Terra Draw, React, Vite | BSD-3 / MIT |
| PostgreSQL 16 / PostGIS 3.7 (imagen `postgis/postgis`) | PostgreSQL License / GPL-2.0 (PostGIS, como servicio externo) |
| Paquetes Flutter (`flutter_map`, `latlong2`, etc.) | ver `apps/mobile/pubspec.lock` y cada paquete en pub.dev |

Las licencias exactas de cada dependencia se obtienen de los lockfiles versionados (`apps/web/package-lock.json`,
`apps/mobile/pubspec.lock`) y del árbol de Maven (`mvnw dependency:list`).

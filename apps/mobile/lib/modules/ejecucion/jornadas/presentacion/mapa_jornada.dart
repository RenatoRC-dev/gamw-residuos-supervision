import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart' show LatLng;

/// Proveedor de teselas configurable en compilación (`--dart-define=GAMW_MAP_TILES_URL=...`).
/// Vacío = solo vista vectorial local. No se precargan ni descargan teselas públicas para uso offline.
const urlTeselasMapa = String.fromEnvironment('GAMW_MAP_TILES_URL');
const atribucionTeselas = String.fromEnvironment(
  'GAMW_MAP_TILES_ATTRIBUTION',
  defaultValue: 'OpenStreetMap contributors',
);

/// Ruta asignada (versión histórica) y muestras GPS locales. Con proveedor configurado se dibujan sobre cartografía real;
/// sin proveedor o sin conexión se conserva la vista vectorial local. Nunca se infiere geometría GPS.
class MapaJornada extends StatefulWidget {
  const MapaJornada({
    super.key,
    required this.jornada,
    this.muestras = const [],
    this.urlTeselas = urlTeselasMapa,
  });
  final Map<String, dynamic> jornada;
  final List<List<double>> muestras;
  final String urlTeselas;
  @override
  State<MapaJornada> createState() => _MapaJornadaState();
}

class _MapaJornadaState extends State<MapaJornada> {
  final _transformacion = TransformationController();
  final _controlador = MapController();
  late bool _cartografico = widget.urlTeselas.trim().isNotEmpty;
  bool _teselasConError = false;
  @override
  void dispose() {
    _transformacion.dispose();
    super.dispose();
  }

  void _ajustar(List<List<double>> linea) {
    if (!_cartografico) {
      _transformacion.value = Matrix4.identity();
      return;
    }
    final puntos = [...linea, ...widget.muestras].map((p) => LatLng(p[1], p[0])).toList();
    if (puntos.length < 2) return;
    _controlador.fitCamera(CameraFit.bounds(
      bounds: LatLngBounds.fromPoints(puntos),
      padding: const EdgeInsets.all(28),
      maxZoom: 17,
    ));
  }

  Widget _cartografia(List<List<double>> linea) {
    final ruta = linea.map((p) => LatLng(p[1], p[0])).toList();
    final todos = [...ruta, ...widget.muestras.map((p) => LatLng(p[1], p[0]))];
    return FlutterMap(
      mapController: _controlador,
      options: MapOptions(
        initialCameraFit: CameraFit.bounds(
          bounds: LatLngBounds.fromPoints(todos),
          padding: const EdgeInsets.all(28),
          maxZoom: 17,
        ),
        interactionOptions: const InteractionOptions(
          flags: InteractiveFlag.all & ~InteractiveFlag.rotate,
        ),
      ),
      children: [
        TileLayer(
          urlTemplate: widget.urlTeselas,
          userAgentPackageName: 'bo.gob.warnes.gamw.mobile',
          maxNativeZoom: 19,
          errorTileCallback: (tile, error, stackTrace) {
            if (!_teselasConError && mounted) {
              setState(() => _teselasConError = true);
            }
          },
        ),
        PolylineLayer(polylines: [
          Polyline(points: ruta, color: Colors.white, strokeWidth: 8),
          Polyline(points: ruta, color: const Color(0xFF1565C0), strokeWidth: 4),
        ]),
        CircleLayer(circles: [
          for (final p in widget.muestras)
            CircleMarker(
              point: LatLng(p[1], p[0]),
              radius: 5,
              color: const Color(0xFF0D7965),
              borderColor: Colors.white,
              borderStrokeWidth: 1.5,
            ),
          CircleMarker(
            point: ruta.first,
            radius: 7,
            color: const Color(0xFF075640),
            borderColor: Colors.white,
            borderStrokeWidth: 2,
          ),
        ]),
        // La atribución visible de teselas (OSM/ODbL) es obligatoria. flutter_map marca este widget como obsoleto solo porque
        // dependerá de otro paquete en una versión futura; se conserva hasta actualizar la dependencia de forma controlada.
        // ignore: deprecated_member_use
        RichAttributionWidget(
          // ignore: deprecated_member_use
          alignment: AttributionAlignment.bottomRight,
          // ignore: deprecated_member_use
          attributions: [TextSourceAttribution(atribucionTeselas)],
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final contexto = widget.jornada['contextoOperativo'];
    final ruta = contexto is Map ? contexto['ruta'] : null;
    final geometria = ruta is Map ? ruta['geometria'] : null;
    final coordenadas = geometria is Map && geometria['type'] == 'LineString'
        ? geometria['coordinates']
        : null;
    final linea = <List<double>>[];
    if (coordenadas is List) {
      for (final c in coordenadas) {
        if (c is List && c.length >= 2 && c[0] is num && c[1] is num) {
          final x = (c[0] as num).toDouble(), y = (c[1] as num).toDouble();
          if (x.isFinite && y.isFinite && x.abs() <= 180 && y.abs() <= 90) {
            linea.add([x, y]);
          }
        }
      }
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                'Ruta asignada',
                style: Theme.of(context).textTheme.titleMedium,
              ),
            ),
            if (widget.urlTeselas.trim().isNotEmpty)
              IconButton(
                tooltip: _cartografico ? 'Ver sin mapa base' : 'Ver con mapa base',
                onPressed: () => setState(() => _cartografico = !_cartografico),
                icon: Icon(_cartografico ? Icons.layers_clear : Icons.map),
              ),
            IconButton(
              tooltip: 'Ajustar a la ruta',
              onPressed: () => _ajustar(linea),
              icon: const Icon(Icons.center_focus_strong),
            ),
          ],
        ),
        if (linea.length < 2)
          const Text(
            'El mapa de esta versión no está disponible en la copia guardada. Actualice sus jornadas cuando tenga conexión.',
          )
        else
          Semantics(
            label:
                'Mapa de la ruta asignada. Azul: referencia planificada. Verde: muestras GPS locales. Amplíe con dos dedos.',
            child: ClipRRect(
              borderRadius: BorderRadius.circular(6),
              child: SizedBox(
                height: 300,
                child: _cartografico
                    ? _cartografia(linea)
                    : LayoutBuilder(
                        builder: (context, limites) => InteractiveViewer(
                          transformationController: _transformacion,
                          minScale: 1,
                          maxScale: 8,
                          child: CustomPaint(
                            size: Size(limites.maxWidth, 300),
                            painter: _Referencia(linea, widget.muestras),
                          ),
                        ),
                      ),
              ),
            ),
          ),
        if (_cartografico && _teselasConError)
          const Padding(
            padding: EdgeInsets.only(top: 8),
            child: Text(
              'El mapa base no responde (sin conexión con el proveedor). La ruta y las muestras locales siguen visibles; puede cambiar a la vista sin mapa base.',
            ),
          ),
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 8),
          child: Text(
            _cartografico
                ? 'Mapa base: $atribucionTeselas. Azul: referencia planificada; verde: muestras locales. El GPS no acredita recolección.'
                : 'Sin mapa base · Norte arriba. Azul: referencia; verde: muestras locales. El GPS no acredita recolección.',
          ),
        ),
      ],
    );
  }
}

class _Referencia extends CustomPainter {
  _Referencia(this.linea, this.muestras);
  final List<List<double>> linea, muestras;
  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(
      Offset.zero & size,
      Paint()..color = const Color(0xFFF5F8F7),
    );
    Offset proyectar(List<double> p) {
      final latitud = p[1].clamp(-85.051129, 85.051129) * math.pi / 180;
      return Offset(
        p[0] * math.pi / 180,
        math.log(math.tan(math.pi / 4 + latitud / 2)),
      );
    }

    final puntos = linea.map(proyectar).toList();
    final xmin = puntos.map((p) => p.dx).reduce(math.min),
        xmax = puntos.map((p) => p.dx).reduce(math.max);
    final ymin = puntos.map((p) => p.dy).reduce(math.min),
        ymax = puntos.map((p) => p.dy).reduce(math.max);
    final escala = math.min(
      (size.width - 40) / math.max(xmax - xmin, 0.000001),
      (size.height - 40) / math.max(ymax - ymin, 0.000001),
    );
    Offset pantalla(Offset p) => Offset(
      size.width / 2 + (p.dx - (xmin + xmax) / 2) * escala,
      size.height / 2 - (p.dy - (ymin + ymax) / 2) * escala,
    );
    final path = Path()
      ..moveTo(pantalla(puntos.first).dx, pantalla(puntos.first).dy);
    for (final p in puntos.skip(1)) {
      final q = pantalla(p);
      path.lineTo(q.dx, q.dy);
    }
    canvas.drawPath(
      path,
      Paint()
        ..color = const Color(0xFF1565C0)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3,
    );
    for (final p in muestras) {
      canvas.drawCircle(
        pantalla(proyectar(p)),
        4,
        Paint()..color = const Color(0xFF0D7965),
      );
    }
    canvas.drawCircle(
      pantalla(puntos.first),
      5,
      Paint()..color = const Color(0xFF075640),
    );
  }

  @override
  bool shouldRepaint(covariant _Referencia oldDelegate) => true;
}

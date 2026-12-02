import 'dart:math' as math;
import 'package:flutter/material.dart';

/// Mapa vectorial local de la versión asignada. Sin teselas ni geometría GPS inferida.
class MapaJornada extends StatefulWidget {
  const MapaJornada({
    super.key,
    required this.jornada,
    this.muestras = const [],
  });
  final Map<String, dynamic> jornada;
  final List<List<double>> muestras;
  @override
  State<MapaJornada> createState() => _MapaJornadaState();
}

class _MapaJornadaState extends State<MapaJornada> {
  final _transformacion = TransformationController();
  @override
  void dispose() {
    _transformacion.dispose();
    super.dispose();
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
          if (x.isFinite && y.isFinite && x.abs() <= 180 && y.abs() <= 90)
            linea.add([x, y]);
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
            IconButton(
              tooltip: 'Ajustar a la ruta',
              onPressed: () => _transformacion.value = Matrix4.identity(),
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
                height: 280,
                child: LayoutBuilder(
                  builder: (context, limites) => InteractiveViewer(
                    transformationController: _transformacion,
                    minScale: 1,
                    maxScale: 8,
                    child: CustomPaint(
                      size: Size(limites.maxWidth, 280),
                      painter: _Referencia(linea, widget.muestras),
                    ),
                  ),
                ),
              ),
            ),
          ),
        const Padding(
          padding: EdgeInsets.symmetric(vertical: 8),
          child: Text(
            'Sin mapa base · Norte arriba. Azul: referencia; verde: muestras locales. El GPS no acredita recolección.',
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

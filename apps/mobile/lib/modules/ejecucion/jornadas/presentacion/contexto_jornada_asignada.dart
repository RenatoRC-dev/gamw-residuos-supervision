import 'package:flutter/material.dart';

/// Solo presentación del contexto autenticado o de su copia por cuenta.
/// No concede acceso ni cambia la captura o sincronización de evidencias.
class ContextoJornadaAsignada extends StatelessWidget {
  const ContextoJornadaAsignada({super.key, required this.jornada});
  final Map<String, dynamic> jornada;

  static Map<String, dynamic> _mapa(Object? valor) =>
      valor is Map<String, dynamic> ? valor : const {};
  static String _texto(Object? valor) =>
      valor == null || valor.toString().trim().isEmpty
      ? 'No disponible'
      : valor.toString();

  @override
  Widget build(BuildContext context) {
    final colectiva = _mapa(jornada['jornadaColectiva']);
    final datos = _mapa(jornada['contextoOperativo']);
    final periodo = _mapa(datos['periodo']);
    final ruta = _mapa(datos['ruta']);
    final vehiculo = _mapa(datos['vehiculo']);
    return ExpansionTile(
      title: const Text('Contexto operativo de la jornada'),
      subtitle: Text(
        'Vehículo: ${_texto(vehiculo['placa'])} · '
        'Ruta: ${_texto(ruta['codigo'])} · Versión: ${_texto(ruta['numeroVersion'])}',
      ),
      childrenPadding: const EdgeInsets.only(bottom: 12),
      children: [
        if (colectiva.isNotEmpty) Text('Jornada colectiva: ${_texto(colectiva['codigo'])} · ${_texto(colectiva['nombre'])}'),
        if (datos.isEmpty)
          const Text(
            'Contexto operativo no disponible en esta copia. '
            'Actualice mis jornadas cuando tenga conexión.',
          ),
        Text('Inicio programado: ${_texto(jornada['inicioProgramado'])}'),
        Text('Fin programado: ${_texto(jornada['finProgramado'])}'),
        Text('Desde: ${_texto(jornada['vigenteDesde'])}'),
        Text('Hasta: ${_texto(jornada['vigenteHasta'])}'),
        if (jornada['vigenteHasta'] != null)
          const Text('Asignación histórica cerrada'),
        Text('Empresa del periodo: ${_texto(periodo['razonSocial'])}'),
        Text(
          'Fechas del periodo: ${_texto(periodo['fechaInicio'])} — ${_texto(periodo['fechaFin'])}',
        ),
        Text('Ruta de referencia: ${_texto(ruta['nombre'])}'),
        Text('Versión de ruta asignada: ${_texto(ruta['numeroVersion'])}'),
        Text('Año del vehículo: ${_texto(vehiculo['anio'])}'),
      ],
    );
  }
}

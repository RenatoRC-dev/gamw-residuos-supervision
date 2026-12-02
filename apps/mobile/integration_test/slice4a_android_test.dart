import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:gamw_mobile/modules/ejecucion/gps/infraestructura/captura_gps_android.dart';
import 'package:gamw_mobile/modules/ejecucion/jornadas/aplicacion/cola_ejecucion.dart';
import 'package:gamw_mobile/modules/ejecucion/jornadas/dominio/evento_ejecucion_local.dart';
import 'package:gamw_mobile/modules/ejecucion/jornadas/persistencia/almacen_eventos_sqlite.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  testWidgets('Android foreground y SQLite real sin inyectar coordenadas', (tester) async {
    await tester.pumpWidget(const MaterialApp(home:Scaffold(body:Text('GAMW: comprobación GPS Android'))));
    final almacen=await AlmacenEventosSqlite.abrir();
    var cerrado=false;
    final gps=CapturaGpsAndroid();
    final jornada=generarUuidEvento(),asignacion=generarUuidEvento(),usuario=generarUuidEvento();
    // Contexto técnico sintético; no crea cuentas, ubicaciones ni evidencia en backend.
    final inicio=EventoEjecucionLocal(eventoClienteId:generarUuidEvento(),jornadaId:jornada,
      asignacionJornadaId:asignacion,tipoEvento:TipoEventoEjecucion.inicio,
      capturadoEn:DateTime.now().toUtc(),usuarioIdCaptura:usuario);
    try {
      await gps.detener();
      await almacen.registrar(inicio);
      if(const bool.fromEnvironment('GAMW_IT_PERMISO_DENEGADO')) {
        expect(await gps.iniciar(almacen,ContextoCapturaGps(jornada,asignacion,usuario),pedirPermisos:false),'Permiso denegado');
        expect(await almacen.listarPosiciones(usuario),isEmpty);
        await almacen.cerrar(); cerrado=true;
        return;
      }
      final estado=await gps.iniciar(almacen,ContextoCapturaGps(jornada,asignacion,usuario));
      expect(estado,isNot('Permiso denegado'),reason:'Conceder ubicación/notificación al APK de test antes de ejecutar.');
      await Future<void>.delayed(const Duration(seconds:2));
      expect(await gps.estado(),anyOf('Esperando ubicación','GPS desactivado','Capturando GPS','Ubicación simulada no registrada'));
      debugPrint('GAMW_GPS_FOREGROUND_LISTO');
      // El host puede enviar HOME en este intervalo; no se inyectan fixes de emulador.
      await Future<void>.delayed(const Duration(seconds:25));
      final capturas=await almacen.listarPosiciones(usuario);
      for(final p in capturas) {
        expect(p.usuarioIdCaptura,usuario); expect(p.jornadaId,jornada);
        expect(p.estado,EstadoSincronizacion.pendiente);
      }
      debugPrint('GAMW_GPS_LECTURAS_PROVEEDOR=${capturas.length}');
      // FIN durable cierra el contexto antes de detener el servicio.
      await almacen.registrar(EventoEjecucionLocal(eventoClienteId:generarUuidEvento(),jornadaId:jornada,
        asignacionJornadaId:asignacion,tipoEvento:TipoEventoEjecucion.fin,
        capturadoEn:DateTime.now().toUtc(),usuarioIdCaptura:usuario));
      await gps.detener(jornada:jornada);
      expect(await gps.estado(),'GPS detenido');
      final cantidad=(await almacen.listarPosiciones(usuario)).length;
      await almacen.cerrar();
      cerrado=true;
      final reabierto=await AlmacenEventosSqlite.abrir();
      expect((await reabierto.listar()).where((e)=>e.jornadaId==jornada),hasLength(2));
      expect(await reabierto.listarPosiciones(usuario),hasLength(cantidad));
      await reabierto.cerrar();
    } finally {
      await gps.detener();
      if(!cerrado) await almacen.cerrar();
      // Sin borrar registros ni bases preexistentes: fixtures locales identificados por UUID.
    }
  });
}

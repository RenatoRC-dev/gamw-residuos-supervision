import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:gamw_mobile/shared/api/cliente_backend.dart';
import 'package:gamw_mobile/shared/auth/almacen_sesion_seguro.dart';
import 'package:gamw_mobile/shared/auth/sesion.dart';
import 'package:gamw_mobile/modules/ejecucion/gps/infraestructura/captura_gps_android.dart';
import 'package:gamw_mobile/modules/ejecucion/gps/aplicacion/sincronizar_posiciones_gps.dart';
import 'package:gamw_mobile/modules/ejecucion/jornadas/aplicacion/cola_ejecucion.dart';
import 'package:gamw_mobile/modules/ejecucion/jornadas/dominio/evento_ejecucion_local.dart';
import 'package:gamw_mobile/modules/ejecucion/jornadas/infraestructura/cliente_ejecucion_autenticada.dart';
import 'package:gamw_mobile/modules/ejecucion/jornadas/persistencia/almacen_eventos_sqlite.dart';

/// Opt-in físico: no introduce coordenadas, transportes ficticios ni proveedor GPS de prueba.
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  const fase=String.fromEnvironment('GAMW_IT_FASE');
  const url=String.fromEnvironment('GAMW_IT_API_URL');
  const a=String.fromEnvironment('GAMW_IT_USUARIO_A'),b=String.fromEnvironment('GAMW_IT_USUARIO_B');
  const clave=String.fromEnvironment('GAMW_IT_CLAVE'),jornada=String.fromEnvironment('GAMW_IT_JORNADA_A');
  const esperaSegundos=int.fromEnvironment('GAMW_IT_GPS_ESPERA_SEGUNDOS',defaultValue:120);
  testWidgets('GPS físico fase $fase contra backend/PostGIS aislados', (tester) async {
    expect(url,isNotEmpty,reason:'Usar el aprovisionador de integración, nunca credenciales .env.');
    await tester.pumpWidget(const MaterialApp(home:Scaffold(body:Text('GAMW · Verificación GPS físico'))));
    final sesiones=GestorSesion(ClienteBackend(Uri.parse(url)),AlmacenSesionSeguro());
    final almacen=await AlmacenEventosSqlite.abrir();
    final captura=CapturaGpsAndroid();
    var faseCompletada=false;
    try {
      if(fase=='1') {
        await sesiones.iniciar(a,clave);
        final asignadas=await sesiones.solicitar('GET','mis-jornadas') as List<dynamic>;
        final asignacion=(asignadas.cast<Map<String,dynamic>>().firstWhere((j)=>j['jornadaId']==jornada))['asignacionJornadaId'] as String;
        final cola=ColaEjecucion(almacen,ClienteEjecucionAutenticada(sesiones));
        expect(esperaSegundos,inInclusiveRange(30,600));
        final existentes=(await cola.listar()).where((e)=>e.jornadaId==jornada).toList();
        expect(existentes.any((e)=>e.tipoEvento==TipoEventoEjecucion.fin),isFalse,
          reason:'La jornada de prueba ya tiene FIN. Use una nueva ejecución aislada; no borre historia.');
        final inicios=existentes.where((e)=>e.tipoEvento==TipoEventoEjecucion.inicio).toList();
        if(inicios.isEmpty) {
          await cola.registrarLocal(jornada,asignacion,TipoEventoEjecucion.inicio,usuarioIdCaptura:sesiones.actual!.usuarioId);
        } else {
          expect(inicios.single.usuarioIdCaptura,sesiones.actual!.usuarioId);
          expect(inicios.single.asignacionJornadaId,asignacion);
        }
        final anteriores=(await almacen.listarPosiciones(sesiones.actual!.usuarioId)).map((p)=>p.capturaId).toSet();
        final inicioGps=await captura.iniciar(almacen,ContextoCapturaGps(jornada,asignacion,sesiones.actual!.usuarioId));
        expect(inicioGps,isNot('Permiso denegado'),reason:'Conceda ubicación precisa y notificaciones al APK aislado.');
        final limite=DateTime.now().add(Duration(seconds:esperaSegundos));
        var estado=await captura.estado();
        while(!(await almacen.listarPosiciones(sesiones.actual!.usuarioId)).any((p)=>p.jornadaId==jornada && !anteriores.contains(p.capturaId)) && DateTime.now().isBefore(limite)) {
          await Future<void>.delayed(const Duration(seconds:2));
          final actual=await captura.estado();
          if(actual!=estado) { estado=actual; debugPrint('Estado GPS de integración: $estado'); }
        }
        expect((await almacen.listarPosiciones(sesiones.actual!.usuarioId)).where((p)=>p.jornadaId==jornada && !anteriores.contains(p.capturaId)),isNotEmpty,
          reason:'No hubo lectura nueva real en $esperaSegundos s; estado: $estado. No se reutilizan capturas anteriores ni se inventa ubicación.');
        // Ninguna sincronización: persistencia GPS independiente de conectividad/backend.
      } else {
        expect(fase,'2'); await sesiones.restaurar();
        final propietario=sesiones.actual!.usuarioId;
        final previas=(await almacen.listarPosiciones(propietario)).where((p)=>p.jornadaId==jornada).toList();
        expect(previas,isNotEmpty,reason:'La fase 2 debe recuperar posiciones de la fase 1 tras relanzar.');
        final gps=SincronizarPosicionesGps(almacen,sesiones);
        await sesiones.cerrar(); await captura.detener(); await sesiones.iniciar(b,clave);
        expect(await gps.sincronizar(jornada),isFalse);
        expect((await almacen.listarPosiciones(propietario)).where((p)=>p.jornadaId==jornada).every((p)=>p.estado==EstadoSincronizacion.pendiente),isTrue);
        await sesiones.cerrar(); await sesiones.iniciar(a,clave);
        final inicio=(await almacen.listar()).firstWhere((e)=>e.jornadaId==jornada && e.tipoEvento==TipoEventoEjecucion.inicio);
        final cola=ColaEjecucion(almacen,ClienteEjecucionAutenticada(sesiones),sincronizarGps:gps.sincronizar);
        await cola.registrarLocal(jornada,inicio.asignacionJornadaId,TipoEventoEjecucion.fin,usuarioIdCaptura:propietario);
        await captura.detener(jornada:jornada);
        await cola.sincronizar();
        expect((await almacen.listarPosiciones(propietario)).where((p)=>p.jornadaId==jornada).every((p)=>p.estado==EstadoSincronizacion.sincronizado),isTrue);
        expect((await cola.listar()).where((e)=>e.jornadaId==jornada).every((e)=>e.estadoSincronizacion==EstadoSincronizacion.sincronizado),isTrue);
        final posteriores=(await almacen.listarPosiciones(propietario)).where((p)=>p.jornadaId==jornada).toList();
        for(final anterior in previas) {
          final p=posteriores.firstWhere((p)=>p.capturaId==anterior.capturaId);
          expect(p.capturadoEn,anterior.capturadoEn); expect(p.latitud,anterior.latitud);
          expect(p.longitud,anterior.longitud); expect(p.precisionMetros,anterior.precisionMetros);
        }
      }
      faseCompletada=true;
    } finally {
      if(fase!='1' || !faseCompletada) await captura.detener();
      await almacen.cerrar(); sesiones.api.cerrar(); sesiones.dispose();
    }
  },timeout:Timeout(Duration(seconds:esperaSegundos+120)));
}

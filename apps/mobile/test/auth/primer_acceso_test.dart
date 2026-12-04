import 'package:flutter_test/flutter_test.dart';
import 'package:gamw_mobile/shared/api/cliente_backend.dart';
import 'package:gamw_mobile/shared/auth/almacen_sesion_seguro.dart';
import 'package:gamw_mobile/shared/auth/sesion.dart';

class _Memoria implements AlmacenSesion {
  String? datos;
  @override
  Future<String?> leer() async => datos;
  @override
  Future<void> guardar(String valor) async {
    datos = valor;
  }

  @override
  Future<void> borrar() async {
    datos = null;
  }
}

class _Api extends ClienteBackend {
  _Api() : super(Uri.parse('http://127.0.0.1:1/api'));
  final rutas = <String>[];
  bool rechazar = false;
  @override
  Future<Object?> solicitar(
    String metodo,
    String ruta, {
    Object? cuerpo,
    String? token,
  }) async {
    rutas.add(ruta);
    if (ruta == 'autenticacion/contrasena' && rechazar) {
      throw const ErrorBackend(400);
    }
    if (ruta == 'autenticacion/login' || ruta == 'autenticacion/contrasena') {
      return {
        'tokenAcceso': ruta.endsWith('login') ? 'temporal' : 'renovado',
        'usuarioId': 'persona-autenticada',
        'personaNaturalId': 'persona',
        'nombreUsuario': 'conductor@example.invalid',
        'expiraEn': DateTime.now()
            .toUtc()
            .add(const Duration(hours: 1))
            .toIso8601String(),
        'cambioContrasenaRequerido': ruta.endsWith('login'),
      };
    }
    return <String, Object>{};
  }
}

void main() {
  test(
    'primer acceso bloquea trabajo y rota la sesión sin guardar contraseñas',
    () async {
      final api = _Api(), memoria = _Memoria();
      final gestor = GestorSesion(api, memoria);
      try {
        await gestor.iniciar(
          'conductor@example.invalid',
          'credencial-sintetica-prueba',
        );
        expect(gestor.actual!.cambioContrasenaRequerido, isTrue);
        await expectLater(
          gestor.solicitar('GET', 'mis-jornadas'),
          throwsA(isA<ErrorBackend>()),
        );
        expect(api.rutas, isNot(contains('mis-jornadas')));
        await gestor.cambiarContrasena(
          'credencial-sintetica-prueba',
          'nueva-sintetica-prueba',
          'nueva-sintetica-prueba',
        );
        expect(gestor.actual!.token, 'renovado');
        expect(gestor.actual!.cambioContrasenaRequerido, isFalse);
        expect(memoria.datos, isNot(contains('credencial-sintetica-prueba')));
        expect(memoria.datos, isNot(contains('nueva-sintetica-prueba')));
        await gestor.solicitar('GET', 'mis-jornadas');
        expect(api.rutas.last, 'mis-jornadas');
      } finally {
        gestor.dispose();
        api.cerrar();
      }
    },
  );
  test(
    'rechazo conserva la restricción y cierre borra solo la sesión',
    () async {
      final api = _Api(), memoria = _Memoria();
      final gestor = GestorSesion(api, memoria);
      try {
        await gestor.iniciar(
          'conductor@example.invalid',
          'credencial-sintetica-prueba',
        );
        api.rechazar = true;
        await expectLater(
          gestor.cambiarContrasena('anterior', 'nueva', 'nueva'),
          throwsA(isA<ErrorBackend>()),
        );
        expect(gestor.actual!.cambioContrasenaRequerido, isTrue);
        await gestor.cerrarRemoto();
        expect(api.rutas.last, 'autenticacion/cierre');
        expect(gestor.actual, isNull);
        expect(memoria.datos, isNull);
      } finally {
        gestor.dispose();
        api.cerrar();
      }
    },
  );
}

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gamw_mobile/modules/ejecucion/jornadas/presentacion/estado_operativo.dart';

void main(){
  TestWidgetsFlutterBinding.ensureInitialized();
  const canal=MethodChannel('gamw/conectividad');
  for(final estado in ['VALIDADA','SIN_RED','SIN_VALIDAR']){
    testWidgets('Conectividad $estado permanece independiente de GPS y cola',(tester)async{
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(canal,(call)async=>estado);
      await tester.pumpWidget(const MaterialApp(home:Scaffold(body:EstadoOperativo(gps:'Capturando ubicación',envio:'Sin confirmación del servidor',pendientes:3))));
      await tester.pump();
      await tester.tap(find.text('Estado de la operación'));await tester.pumpAndSettle();
      expect(find.text('Capturando ubicación'),findsOneWidget);
      expect(find.text('3 posiciones pendientes. Sin confirmación del servidor'),findsOneWidget);
      expect(find.textContaining(switch(estado){'VALIDADA'=>'Internet validado por Android','SIN_RED'=>'Sin red disponible',_=>'Red conectada sin Internet validado'}),findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(canal,null);
    });
  }
}

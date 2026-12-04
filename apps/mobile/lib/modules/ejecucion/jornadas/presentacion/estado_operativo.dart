import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'dart:async';

/// Observaciones independientes: GPS no implica Internet ni aceptación del servidor.
class EstadoOperativo extends StatefulWidget {
  const EstadoOperativo({super.key,required this.gps,required this.envio,required this.pendientes});
  final String gps, envio;
  final int pendientes;
  @override
  State<EstadoOperativo> createState()=>_EstadoOperativoState();
}
class _EstadoOperativoState extends State<EstadoOperativo> with WidgetsBindingObserver {
  static const _canal=MethodChannel('gamw/conectividad');
  Timer? _temporizador;
  String _internet='Comprobando conectividad…';
  bool _consultando=false;
  @override
  void initState(){super.initState();WidgetsBinding.instance.addObserver(this);_consultar();_temporizador=Timer.periodic(const Duration(seconds:15),(_)=>_consultar());}
  Future<void> _consultar() async {
    if(_consultando)return;
    _consultando=true;
    String mensaje;
    try {
      final estado=await _canal.invokeMethod<String>('estado');
      mensaje=switch(estado){'VALIDADA'=>'Internet validado por Android. El envío al servidor se confirma por separado.','SIN_RED'=>'Sin red disponible. Los registros permanecen en la cola local.','SIN_VALIDAR'=>'Red conectada sin Internet validado. Puede requerir iniciar sesión en la red.',_=>'Conectividad no disponible en esta plataforma.'};
    } catch (_) {mensaje='No se pudo consultar la conectividad. Revise el resultado de sincronización.';}
    if(mounted)setState(()=>_internet=mensaje);
    _consultando=false;
  }
  @override
  void didChangeAppLifecycleState(AppLifecycleState estado){if(estado==AppLifecycleState.resumed)_consultar();}
  @override
  void dispose(){_temporizador?.cancel();WidgetsBinding.instance.removeObserver(this);super.dispose();}
  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    margin: const EdgeInsets.symmetric(vertical: 12),
    padding: EdgeInsets.zero,
    decoration: BoxDecoration(color: Colors.white,border: Border.all(color: Theme.of(context).colorScheme.outline),borderRadius: BorderRadius.circular(10)),
    child: Material(color:Colors.transparent,child:ExpansionTile(title:const Text('Estado de la operación'),subtitle:Text('${widget.gps} · ${widget.pendientes} posiciones en cola'),childrenPadding:const EdgeInsets.all(14),children:[
      _fila(Icons.gps_fixed,'Captura GPS',widget.gps),
      const SizedBox(height:10),
      _fila(Icons.wifi,'Internet',_internet),
      const SizedBox(height:10),
      _fila(Icons.sync,'Sincronización','${widget.pendientes} posiciones pendientes. ${widget.envio}'),
    ])),
  );
  Widget _fila(IconData icono,String titulo,String valor)=>Row(crossAxisAlignment:CrossAxisAlignment.start,children:[Icon(icono,size:22),const SizedBox(width:10),Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(titulo,style:const TextStyle(fontWeight:FontWeight.w600)),Text(valor)]))]);
}

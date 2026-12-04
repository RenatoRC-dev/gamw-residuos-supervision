import 'dart:convert';
import 'package:flutter/material.dart';
import 'sesion.dart';

class PrimerAcceso extends StatefulWidget {
  const PrimerAcceso({
    super.key,
    required this.sesiones,
    required this.completado,
    required this.salir,
  });
  final GestorSesion sesiones;
  final Future<void> Function() completado, salir;
  @override
  State<PrimerAcceso> createState() => _PrimerAccesoState();
}

class _PrimerAccesoState extends State<PrimerAcceso> {
  final _formulario = GlobalKey<FormState>();
  final _actual = TextEditingController(),
      _nueva = TextEditingController(),
      _confirmacion = TextEditingController();
  bool _ocupado = false;
  String? _error;
  Future<void> _guardar() async {
    if (_ocupado || !_formulario.currentState!.validate()) return;
    setState(() {
      _ocupado = true;
      _error = null;
    });
    try {
      await widget.sesiones.cambiarContrasena(
        _actual.text,
        _nueva.text,
        _confirmacion.text,
      );
      _actual.clear();
      _nueva.clear();
      _confirmacion.clear();
      await widget.completado();
    } on Object {
      if (mounted) {
        setState(
          () => _error =
              'No se confirmó el cambio. Revise su contraseña temporal y la conexión. Si la sesión venció, vuelva a ingresar.',
        );
      }
    } finally {
      if (mounted) setState(() => _ocupado = false);
    }
  }

  @override
  void dispose() {
    _actual.dispose();
    _nueva.dispose();
    _confirmacion.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Form(
    key: _formulario,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Icon(Icons.lock_outline, size: 36),
        Text(
          'Defina su contraseña',
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        const Text(
          'Para proteger su cuenta, cambie la contraseña temporal antes de consultar sus jornadas.',
        ),
        if (_error != null)
          Semantics(
            liveRegion: true,
            child: Text(
              _error!,
              style: TextStyle(color: Theme.of(context).colorScheme.error),
            ),
          ),
        const SizedBox(height: 20),
        TextFormField(
          controller: _actual,
          obscureText: true,
          enabled: !_ocupado,
          autocorrect: false,
          enableSuggestions: false,
          decoration: const InputDecoration(labelText: 'Contraseña temporal'),
          validator: (v) =>
              v == null || v.isEmpty ? 'Indique su contraseña temporal.' : null,
        ),
        const SizedBox(height: 16),
        TextFormField(
          controller: _nueva,
          obscureText: true,
          enabled: !_ocupado,
          autocorrect: false,
          enableSuggestions: false,
          decoration: const InputDecoration(
            labelText: 'Nueva contraseña',
            helperText: 'Al menos 12 caracteres; distinta de la temporal.',
          ),
          validator: (v) =>
              v == null ||
                  v.length < 12 ||
                  utf8.encode(v).length > 72 ||
                  v == _actual.text
              ? 'Use entre 12 caracteres y 72 bytes; una contraseña distinta.'
              : null,
        ),
        const SizedBox(height: 16),
        TextFormField(
          controller: _confirmacion,
          obscureText: true,
          enabled: !_ocupado,
          autocorrect: false,
          enableSuggestions: false,
          decoration: const InputDecoration(
            labelText: 'Confirme la nueva contraseña',
          ),
          validator: (v) =>
              v != _nueva.text ? 'Las contraseñas no coinciden.' : null,
        ),
        const SizedBox(height: 20),
        FilledButton(
          onPressed: _ocupado ? null : _guardar,
          child: Text(_ocupado ? 'Guardando…' : 'Guardar y continuar'),
        ),
        TextButton(
          onPressed: _ocupado ? null : widget.salir,
          child: const Text('Cerrar sesión'),
        ),
      ],
    ),
  );
}

import 'package:flutter/material.dart';

/// Inicio de sesión sobre GestorSesion existente. Nunca almacena ni inicializa credenciales.
class AccesoConductor extends StatefulWidget {
  const AccesoConductor({
    super.key,
    required this.nombre,
    required this.clave,
    required this.ocupado,
    required this.entrar,
  });
  final TextEditingController nombre, clave;
  final bool ocupado;
  final VoidCallback entrar;
  @override
  State<AccesoConductor> createState() => _AccesoConductorState();
}

class _AccesoConductorState extends State<AccesoConductor> {
  bool _oculta = true;
  String? _errorNombre, _errorClave;
  void _validar() {
    setState(() {
      _errorNombre = widget.nombre.text.trim().isEmpty
          ? 'Indique su nombre de usuario.'
          : null;
      _errorClave = widget.clave.text.isEmpty ? 'Indique su contraseña.' : null;
    });
    if (_errorNombre == null && _errorClave == null && !widget.ocupado) {
      widget.entrar();
    }
  }

  @override
  Widget build(BuildContext context) => AutofillGroup(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Image.asset(
          'assets/branding/civitraza-isotipo.png',
          height: 64,
          semanticLabel: 'CiviTraza',
        ),
        const SizedBox(height: 16),
        Text(
          'CiviTraza',
          textAlign: TextAlign.center,
          style: Theme.of(context).textTheme.headlineMedium?.copyWith(
            fontWeight: FontWeight.w700,
            color: const Color(0xFF064E3B),
          ),
        ),
        const SizedBox(height: 8),
        Text(
          'Ingrese a su jornada',
          textAlign: TextAlign.center,
          style: Theme.of(context).textTheme.titleLarge,
        ),
        const SizedBox(height: 8),
        const Text(
          'Use la cuenta que le fue entregada. Sus registros pendientes se conservan al cerrar o vencer la sesión.',
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: 24),
        TextField(
          controller: widget.nombre,
          enabled: !widget.ocupado,
          decoration: InputDecoration(
            labelText: 'Nombre de usuario',
            errorText: _errorNombre,
            prefixIcon: const Icon(Icons.person_outline),
          ),
          autocorrect: false,
          enableSuggestions: false,
          autofillHints: const [AutofillHints.username],
          textInputAction: TextInputAction.next,
        ),
        const SizedBox(height: 16),
        TextField(
          controller: widget.clave,
          enabled: !widget.ocupado,
          decoration: InputDecoration(
            labelText: 'Contraseña',
            errorText: _errorClave,
            prefixIcon: const Icon(Icons.lock_outline),
            suffixIcon: IconButton(
              tooltip: _oculta ? 'Mostrar contraseña' : 'Ocultar contraseña',
              onPressed: () => setState(() => _oculta = !_oculta),
              icon: Icon(
                _oculta
                    ? Icons.visibility_outlined
                    : Icons.visibility_off_outlined,
              ),
            ),
          ),
          obscureText: _oculta,
          enableSuggestions: false,
          autocorrect: false,
          textInputAction: TextInputAction.done,
          onSubmitted: (_) => _validar(),
        ),
        const SizedBox(height: 24),
        FilledButton(
          onPressed: widget.ocupado ? null : _validar,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 12),
            child: widget.ocupado
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.white,
                    ),
                  )
                : const Text('Ingresar'),
          ),
        ),
      ],
    ),
  );
}

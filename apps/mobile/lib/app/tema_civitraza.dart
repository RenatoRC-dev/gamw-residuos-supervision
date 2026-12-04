import 'package:flutter/material.dart';

/// Lenguaje visual compartido con la web (CIVITRAZA_ESTANDAR_PRODUCTO.md v1.0).
/// Solo presentación: no altera captura GPS, cola offline ni sincronización.
class ColoresCiviTraza {
  static const marca = Color(0xFF064E3B);
  static const primario = Color(0xFF08745B);
  static const primarioHover = Color(0xFF065C49);
  static const seleccion = Color(0xFFE1F2EB);
  static const lienzo = Color(0xFFF3F6F8);
  static const superficie = Color(0xFFFFFFFF);
  static const texto = Color(0xFF142A25);
  static const textoSuave = Color(0xFF475569);
  static const borde = Color(0xFFDCE4E7);
  static const info = Color(0xFF175CD3);
  static const exito = Color(0xFF166534);
  static const exitoFondo = Color(0xFFE8F5EC);
  static const advertencia = Color(0xFF92400E);
  static const advertenciaFondo = Color(0xFFFFF3D6);
  static const error = Color(0xFFB42318);
  static const errorFondo = Color(0xFFFEECEB);
  static const foco = Color(0xFF2563EB);
}

ThemeData temaCiviTraza() {
  final esquema = ColorScheme.fromSeed(
    seedColor: ColoresCiviTraza.primario,
    primary: ColoresCiviTraza.primario,
    onPrimary: Colors.white,
    secondary: ColoresCiviTraza.marca,
    surface: ColoresCiviTraza.superficie,
    onSurface: ColoresCiviTraza.texto,
    error: ColoresCiviTraza.error,
    outline: ColoresCiviTraza.borde,
  );
  // Escala Material 3 adaptada: título 24, sección 18, cuerpo 16, etiquetas 14 sp. Respeta el escalado del sistema.
  const textos = TextTheme(
    headlineSmall: TextStyle(fontSize: 24, height: 32 / 24, fontWeight: FontWeight.w700, color: ColoresCiviTraza.texto),
    titleLarge: TextStyle(fontSize: 20, height: 28 / 20, fontWeight: FontWeight.w600, color: ColoresCiviTraza.texto),
    titleMedium: TextStyle(fontSize: 18, height: 26 / 18, fontWeight: FontWeight.w600, color: ColoresCiviTraza.texto),
    bodyLarge: TextStyle(fontSize: 16, height: 24 / 16, color: ColoresCiviTraza.texto),
    bodyMedium: TextStyle(fontSize: 15, height: 22 / 15, color: ColoresCiviTraza.texto),
    bodySmall: TextStyle(fontSize: 13, height: 18 / 13, color: ColoresCiviTraza.textoSuave),
    labelLarge: TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
    labelMedium: TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
  );
  final redondeo8 = RoundedRectangleBorder(borderRadius: BorderRadius.circular(8));
  return ThemeData(
    useMaterial3: true,
    colorScheme: esquema,
    textTheme: textos,
    scaffoldBackgroundColor: ColoresCiviTraza.lienzo,
    appBarTheme: const AppBarTheme(
      backgroundColor: ColoresCiviTraza.marca,
      foregroundColor: Colors.white,
      elevation: 0,
      centerTitle: false,
      titleTextStyle: TextStyle(fontSize: 18, fontWeight: FontWeight.w600, color: Colors.white),
    ),
    cardTheme: CardThemeData(
      color: ColoresCiviTraza.superficie,
      elevation: 0,
      margin: const EdgeInsets.symmetric(vertical: 8),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: ColoresCiviTraza.borde),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: const BorderSide(color: ColoresCiviTraza.borde)),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: const BorderSide(color: Color(0xFFC5D1D6))),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: const BorderSide(color: ColoresCiviTraza.foco, width: 2)),
      errorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: const BorderSide(color: ColoresCiviTraza.error)),
      labelStyle: const TextStyle(color: ColoresCiviTraza.textoSuave),
    ),
    // Objetivos táctiles de al menos 48 dp.
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(48, 52),
        backgroundColor: ColoresCiviTraza.primario,
        foregroundColor: Colors.white,
        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
        shape: redondeo8,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(48, 52),
        foregroundColor: ColoresCiviTraza.texto,
        side: const BorderSide(color: Color(0xFFC5D1D6)),
        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
        shape: redondeo8,
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(minimumSize: const Size(48, 48), foregroundColor: ColoresCiviTraza.primario, shape: redondeo8),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: ColoresCiviTraza.seleccion,
      labelStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: ColoresCiviTraza.texto),
      shape: const StadiumBorder(),
      side: BorderSide.none,
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: ColoresCiviTraza.superficie,
      showDragHandle: true,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
    ),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
    dividerTheme: const DividerThemeData(color: ColoresCiviTraza.borde, space: 1),
    listTileTheme: const ListTileThemeData(minVerticalPadding: 12, iconColor: ColoresCiviTraza.primario),
  );
}

package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.dominio;

import java.util.Set;

/** Catálogo técnico ya implementado; nunca incluye facultades administrativas delegables por HTTP. */
public final class PermisosDelegables {
    private PermisosDelegables() { }
    public static final Set<String> MUNICIPALES=Set.of("TRAYECTORIA_JORNADA_CONSULTAR","MONITOREO_JORNADA_CONSULTAR",
        "REFERENCIA_ESPACIAL_CONSULTAR","REFERENCIA_ESPACIAL_GESTIONAR","GPS_INTEGRIDAD_REVISAR","GPS_COINCIDENCIAS_REVISAR",
        "GPS_DESVIOS_REVISAR","INSPECCION_REGISTRAR","FISCALIZACION_CONSULTAR","FISCALIZACION_EMITIR",
        "CORRECTIVA_CONSULTAR","CORRECTIVA_SOLICITAR","CORRECTIVA_VERIFICAR","RECLAMO_CONSULTAR","RECLAMO_REGISTRAR","RECLAMO_REVISAR",
        "PUNTO_CRITICO_CONSULTAR","PUNTO_CRITICO_REGISTRAR","PUNTO_CRITICO_VALIDAR","EMPRESAS_CONSULTAR","EMPRESAS_GESTIONAR",
        "PERIODOS_CONSULTAR","PERIODOS_GESTIONAR","PERSONAS_CONSULTAR","PERSONAS_GESTIONAR","VEHICULOS_CONSULTAR","VEHICULOS_GESTIONAR",
        "RUTAS_CONSULTAR","RUTAS_GESTIONAR","JORNADAS_CONSULTAR","JORNADAS_PROGRAMAR","JORNADAS_ASIGNAR");
    // PERSONAL_EMPRESA_GESTIONAR (V25): gestión del personal propio en el período concedido; no incluye cuentas ni permisos.
    // CUENTAS_EMPRESA_APROVISIONAR (V26): crear cuentas solo para personal vinculado y solo con perfil operativo sin permisos.
    // GPS_EMPRESA_CONSULTAR (V27): evidencia GPS de las jornadas del propio período; sin monitoreo municipal ni otras empresas.
    public static final Set<String> OPERADOR=Set.of("CORRECTIVA_CONSULTAR","CORRECTIVA_RESPONDER","JORNADA_REPROGRAMAR","PLANIFICACION_CONSULTAR","JORNADA_PROGRAMAR","JORNADA_ASIGNAR","PERSONAL_EMPRESA_GESTIONAR","CUENTAS_EMPRESA_APROVISIONAR","GPS_EMPRESA_CONSULTAR");
    public static boolean admite(String permiso,boolean porPeriodo) { return permiso!=null && (porPeriodo?OPERADOR:MUNICIPALES).contains(permiso); }
}

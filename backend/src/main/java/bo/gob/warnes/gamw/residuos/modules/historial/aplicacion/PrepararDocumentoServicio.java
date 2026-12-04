package bo.gob.warnes.gamw.residuos.modules.historial.aplicacion;

import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.autorizacion.AutorizacionMunicipal;
import bo.gob.warnes.gamw.residuos.modules.monitoreo.dia.ConsultarMapaDia;
import bo.gob.warnes.gamw.residuos.modules.fiscalizacion.aplicacion.GestionarFiscalizacion;
import bo.gob.warnes.gamw.residuos.modules.correctivas.aplicacion.GestionarActuaciones;
import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import tools.jackson.databind.JsonNode;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

/** CU-30: modelo documental único, sin almacenamiento ni decisiones automáticas. */
@Service
public class PrepararDocumentoServicio {
    public enum Tipo { COLECTIVA, SERVICIO, FISCALIZACION, CORRECTIVAS, CONSOLIDADO }
    public record Seccion(String titulo, List<String> columnas, List<List<String>> filas) { }
    public record Documento(String titulo, String tipo, Instant generadoEn, String zona, boolean demo,
            List<String> contexto, List<Seccion> secciones, List<String> limitaciones) { }
    private final AutorizacionMunicipal permisos;
    private final ConsultarReportesServicio reportes;
    private final ConsultarMapaDia mapa;
    private final GestionarFiscalizacion fiscal;
    private final GestionarActuaciones actuaciones;
    private final JdbcTemplate db;
    private final boolean demo;
    private static final ZoneId ZONA=ZoneId.of("America/La_Paz");
    private static final DateTimeFormatter FECHA=DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm").withZone(ZONA);
    public PrepararDocumentoServicio(AutorizacionMunicipal permisos, ConsultarReportesServicio reportes, ConsultarMapaDia mapa,
            GestionarFiscalizacion fiscal, GestionarActuaciones actuaciones, JdbcTemplate db,
            @Value("${gamw.reportes.entorno-demo:false}") boolean demo) {
        this.permisos=permisos;this.reportes=reportes;this.mapa=mapa;this.fiscal=fiscal;this.actuaciones=actuaciones;this.db=db;this.demo=demo;
    }
    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ,timeout=30)
    public Documento preparar(UsuarioAutenticado actor, Tipo tipo, LocalDate desde, LocalDate hasta, UUID empresa, UUID periodo, UUID colectiva, UUID servicio) {
        permisos.exigirConsultaHistorialServicio(actor); // Antes de consultar existencia o filtros.
        if(tipo==null)throw error("Seleccione el tipo de reporte.");
        if(tipo==Tipo.FISCALIZACION)permisos.exigirConsultaFiscalizacion(actor);
        if(tipo==Tipo.CORRECTIVAS)permisos.exigirConsultaCorrectiva(actor);
        if(tipo==Tipo.COLECTIVA && colectiva==null)throw error("Seleccione una jornada colectiva.");
        if((tipo==Tipo.SERVICIO||tipo==Tipo.FISCALIZACION||tipo==Tipo.CORRECTIVAS)&&servicio==null)throw error("Seleccione un servicio individual.");
        if(colectiva!=null && servicio!=null)throw error("Seleccione una jornada colectiva o un servicio, no ambos.");
        List<String> contexto=new ArrayList<>();
        if(colectiva!=null){
            var cab=db.queryForList("SELECT codigo,nombre,fecha_operativa FROM jornada_colectiva WHERE id=?",colectiva);
            if(cab.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Jornada colectiva no encontrada.");
            var c=cab.getFirst();var fecha=((java.sql.Date)c.get("fecha_operativa")).toLocalDate();
            if(desde==null)desde=fecha;if(hasta==null)hasta=fecha;
            contexto.add("Jornada colectiva: "+c.get("codigo")+" · "+c.get("nombre"));
        }
        if(servicio!=null){
            var fechas=db.queryForList("SELECT (inicio_programado AT TIME ZONE 'America/La_Paz')::date fecha FROM jornada WHERE id=?",servicio);
            if(fechas.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Servicio no encontrado.");
            var fecha=((java.sql.Date)fechas.getFirst().get("fecha")).toLocalDate();
            if(desde==null)desde=fecha;if(hasta==null)hasta=fecha;
        }
        if(desde==null||hasta==null||desde.isAfter(hasta)||ChronoUnit.DAYS.between(desde,hasta)>30)throw error("Indique un rango de hasta 31 días, con inicio anterior al fin.");
        var tabla=reportes.jornadasDocumento(actor,desde,hasta,periodo,empresa);
        if(tabla.truncada())throw error("El reporte supera 500 servicios. Reduzca el rango o filtre empresa y período.");
        Set<UUID> miembros=colectiva==null?null:new HashSet<>(db.queryForList("SELECT id FROM jornada WHERE jornada_colectiva_id=?",UUID.class,colectiva));
        final UUID seleccionado=servicio;
        var filas=tabla.jornadas().stream().filter(j->seleccionado==null||j.id().equals(seleccionado)).filter(j->miembros==null||miembros.contains(j.id())).toList();
        if((colectiva!=null||servicio!=null)&&filas.isEmpty())throw error("La selección no contiene servicios dentro de los filtros indicados.");
        contexto.add("Fecha de servicio: "+desde+" a "+hasta+" · hora de Bolivia");
        if(empresa!=null)contexto.add("Empresa: "+db.queryForObject("SELECT razon_social FROM empresa_operadora WHERE id=?",String.class,empresa));
        if(periodo!=null)contexto.add("Período: "+db.queryForObject("SELECT fecha_inicio::text||' — '||fecha_fin::text FROM periodo_servicio WHERE id=?",String.class,periodo));
        List<Seccion> secciones=new ArrayList<>();
        List<List<String>> resumen=new ArrayList<>();
        resumen.add(List.of("Servicios individuales",String.valueOf(filas.size())));
        if(tipo==Tipo.CONSOLIDADO){
            // Universo filtrado de servicios, no agrupación inferida por fecha.
            long colectivas=filas.isEmpty()?0:db.queryForObject("SELECT count(DISTINCT jornada_colectiva_id) FROM jornada WHERE id=ANY(?)",Long.class,db.getDataSource()==null?null:uuidArray(filas.stream().map(ConsultarReportesServicio.JornadaOperativa::id).toList()));
            resumen.add(List.of("Jornadas colectivas registradas",String.valueOf(colectivas)));
        }
        boolean ejec=tabla.fuentes().get("ejecucion"),gps=tabla.fuentes().get("gps"),corr=tabla.fuentes().get("correctivas"),fisc=tabla.fuentes().get("fiscalizacion");
        if(tipo!=Tipo.CONSOLIDADO && filas.stream().mapToLong(j->(corr?j.incidencias()+j.correctivas()+j.correctivasRespondidas()+j.correctivasVerificadas():0)+(fisc?j.inspecciones():0)).sum()>500)throw error("El documento supera 500 actuaciones. Seleccione un servicio o reduzca el alcance.");
        resumen.add(List.of("Inicios registrados",ejec?String.valueOf(filas.stream().filter(j->j.inicioRegistrado()!=null).count()):"Información no autorizada"));
        resumen.add(List.of("Finalizaciones registradas",ejec?String.valueOf(filas.stream().filter(j->j.finRegistrado()!=null).count()):"Información no autorizada"));
        resumen.add(List.of("Servicios con GPS",gps?String.valueOf(filas.stream().filter(j->j.muestrasGps()>0).count()):"Información no autorizada"));
        resumen.add(List.of("Incidencias",corr?String.valueOf(filas.stream().mapToLong(j->j.incidencias()).sum()):"Información no autorizada"));
        resumen.add(List.of("Inspecciones",fisc?String.valueOf(filas.stream().mapToLong(j->j.inspecciones()).sum()):"Información no autorizada"));
        resumen.add(List.of("Acciones correctivas",corr?String.valueOf(filas.stream().mapToLong(j->j.correctivas()).sum()):"Información no autorizada"));
        resumen.add(List.of("Acciones con respuesta conservada",corr?String.valueOf(filas.stream().mapToLong(j->j.correctivasRespondidas()).sum()):"Información no autorizada"));
        resumen.add(List.of("Acciones con verificación municipal",corr?String.valueOf(filas.stream().mapToLong(j->j.correctivasVerificadas()).sum()):"Información no autorizada"));
        secciones.add(new Seccion("Resumen descriptivo",List.of("Registro","Cantidad / estado"),resumen));
        Map<LocalDate,ConsultarMapaDia.MapaDia> mapas=new HashMap<>();Set<UUID> vehiculos=new HashSet<>();
        var detalleConsolidado=new ArrayList<List<String>>();
        for(var j:filas){
            var identidad=new ArrayList<List<String>>();
            String referencia=j.codigoRuta()+" · "+j.nombreRuta()+" · versión "+j.numeroVersion();
            identidad.add(List.of("Ruta histórica",referencia));identidad.add(List.of("Empresa",j.empresa()));
            identidad.add(List.of("Programación",fecha(j.inicioProgramado())+" — "+fecha(j.finProgramado())));
            identidad.add(List.of("Vigencia",j.vigente()?"Servicio vigente":"Servicio sustituido; registro histórico"));
            identidad.add(List.of("Ejecución registrada",ejec?fecha(j.inicioRegistrado())+" — "+fecha(j.finRegistrado()):"Información no autorizada"));
            if(gps){
                var dia=j.inicioProgramado().atZone(ZONA).toLocalDate();
                var m=mapas.computeIfAbsent(dia,d->mapa.consultar(actor,d,empresa,periodo,180));
                if(m.truncado())throw error("La consulta cartográfica supera 200 servicios del día. Reduzca el alcance por empresa o período.");
                var h=m.jornadas().stream().filter(s->s.id().equals(j.id())).findFirst().orElse(null);
                if(h!=null){
                    if(h.vehiculoId()!=null)vehiculos.add(h.vehiculoId());
                    identidad.add(List.of("Vehículo / responsable histórico",texto(h.placa())+" · "+texto(h.conductor())));
                    identidad.add(List.of("Período de servicio",h.periodoInicio()+" — "+h.periodoFin()));
                    identidad.add(List.of("Longitud planificada",metros(h.longitudPlanificadaMetros())));
                    identidad.add(List.of("Distancia GPS estimada",h.gps().muestras()>1?metros(h.gps().distanciaEstimadaMetros()):"Evidencia insuficiente"));
                    identidad.add(List.of("GPS: muestras y capturas",h.gps().muestras()+" · "+fecha(h.gps().primera())+" — "+fecha(h.gps().ultima())));
                    identidad.add(List.of("GPS: precisión última / intervalos sin muestras",texto(h.gps().ultimaPrecisionMetros())+" m · "+h.gps().intervalosSinMuestras()+" intervalos mayores a 180 s (parámetro técnico provisional)"));
                }
            }else identidad.add(List.of("GPS y responsabilidad vinculada a su evidencia","Información no autorizada"));
            if(tipo==Tipo.CONSOLIDADO){
                var responsable=identidad.stream().filter(v->v.getFirst().equals("Vehículo / responsable histórico")).map(v->v.get(1)).findFirst().orElse(gps?texto(j.placa()):"Información no autorizada");
                detalleConsolidado.add(List.of(fecha(j.inicioProgramado()),referencia,j.empresa(),responsable,
                    ejec?fecha(j.inicioRegistrado())+" / "+fecha(j.finRegistrado()):"Información no autorizada",
                    gps?j.muestrasGps()+" muestras":"Información no autorizada"));
            }else secciones.add(new Seccion("Servicio · "+referencia,List.of("Concepto","Información conservada"),identidad));
            if(tipo!=Tipo.CONSOLIDADO && fisc){
                var f=fiscal.expediente(actor,j.id());var observaciones=new ArrayList<List<String>>();
                for(var i:f.inspecciones()){
                    observaciones.add(List.of("Inspección · "+fechaJson(i,"realizadaEn"),persona(i,"inspectorUsuarioId")+" · "+texto(i.path("lugarDescripcion").asText(null))+"\n"+texto(i.path("observaciones").asText(null))));
                    for(var e:i.path("evidencias"))observaciones.add(List.of("Evidencia referenciada · "+fechaJson(e,"capturadaEn"),texto(e.path("nombreOriginal").asText(null))+" · "+texto(e.path("descripcion").asText(null))+" (archivo conservado; no se adjunta contenido)"));
                }
                if(f.fiscalizacion()!=null)observaciones.add(List.of("Determinación humana",determinacion(f.fiscalizacion())));
                if(observaciones.isEmpty())observaciones.add(List.of("Estado","Sin inspecciones ni determinación humana registradas."));
                secciones.add(new Seccion("Inspecciones y fiscalización",List.of("Actuación","Observaciones / resultado"),observaciones));
            }else if(tipo==Tipo.FISCALIZACION)secciones.add(new Seccion("Fiscalización",List.of("Estado"),List.of(List.of("Información no autorizada"))));
            if(tipo!=Tipo.CONSOLIDADO && corr){
                var c=actuaciones.expediente(actor,j.id());var hechos=new ArrayList<List<String>>();
                c.incidencias().forEach(i->hechos.add(List.of(fecha(i.ocurridaEn()),"Incidencia: "+i.descripcion()+" · "+texto(i.lugarDescripcion()))));
                c.acciones().forEach(h->{hechos.add(List.of(fecha(h.accion().creadaEn()),"Solicitud municipal: "+h.accion().descripcion()));h.respuestas().forEach(r->hechos.add(List.of(fecha(r.registradaEn()),"Respuesta de empresa: "+r.descripcion()+" · "+texto(r.evidenciaDeclarada()))));h.verificaciones().forEach(v->hechos.add(List.of(fecha(v.registradaEn()),"Verificación municipal: "+v.resultado()+" · "+texto(v.observaciones()))));});
                hechos.sort(Comparator.comparing(r->LocalDateTime.parse(r.getFirst(),DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"))));
                if(hechos.isEmpty())hechos.add(List.of("Estado","Sin incidencias ni acciones correctivas registradas."));
                secciones.add(new Seccion("Incidencias y acciones correctivas",List.of("Fecha Bolivia","Actuación registrada"),hechos));
            }else if(tipo==Tipo.CORRECTIVAS)secciones.add(new Seccion("Acciones correctivas",List.of("Estado"),List.of(List.of("Información no autorizada"))));
        }
        resumen.add(List.of("Vehículos distintos identificados en el contexto de evidencia",gps?String.valueOf(vehiculos.size()):"Información no autorizada"));
        if(tipo==Tipo.CONSOLIDADO){
            secciones.add(new Seccion("Directorio de servicios del rango",List.of("Programación Bolivia","Ruta / versión","Empresa","Vehículo / responsable","Inicio / fin registrados","GPS"),detalleConsolidado));
            var r=reportes.resumen(actor,desde,hasta,periodo,empresa);
            secciones.add(new Seccion("Fuentes complementarias del rango",List.of("Registro","Cantidad / estado"),r.recuentos().stream().filter(x->Set.of("reclamosVinculados","reclamosRecibidos").contains(x.clave())).map(x->List.of(x.nombre(),x.cantidad()==null?"Información no autorizada o no aplicable al filtro":x.cantidad().toString())).toList()));
            secciones.add(new Seccion("Servicios por fecha y empresa",List.of("Fecha / empresa","Servicios"),filas.stream().collect(java.util.stream.Collectors.groupingBy(j->j.inicioProgramado().atZone(ZONA).toLocalDate()+" · "+j.empresa(),TreeMap::new,java.util.stream.Collectors.counting())).entrySet().stream().map(e->List.of(e.getKey(),e.getValue().toString())).toList()));
            secciones.add(new Seccion("Distribución por fecha",List.of("Fecha Bolivia","Servicios individuales"),filas.stream().collect(java.util.stream.Collectors.groupingBy(j->j.inicioProgramado().atZone(ZONA).toLocalDate().toString(),TreeMap::new,java.util.stream.Collectors.counting())).entrySet().stream().map(e->List.of(e.getKey(),e.getValue().toString())).toList()));
            secciones.add(new Seccion("Distribución por empresa",List.of("Empresa","Servicios individuales"),filas.stream().collect(java.util.stream.Collectors.groupingBy(ConsultarReportesServicio.JornadaOperativa::empresa,TreeMap::new,java.util.stream.Collectors.counting())).entrySet().stream().map(e->List.of(e.getKey(),e.getValue().toString())).toList()));
        }
        String titulo=switch(tipo){case COLECTIVA->"Reporte de jornada colectiva";case SERVICIO->"Reporte de operación de vehículo y servicio";case FISCALIZACION->"Reporte de inspección y fiscalización humana";case CORRECTIVAS->"Reporte de incidencias y acciones correctivas";case CONSOLIDADO->"Reporte consolidado del servicio";};
        return new Documento(titulo,tipo.name(),Instant.now(),ZONA.getId(),demo,List.copyOf(contexto),List.copyOf(secciones),List.of(
            "Fuente: programación, asignaciones históricas y registros conservados en CiviTraza, según las facultades vigentes de la cuenta solicitante.",
            "El GPS es evidencia técnica: no prueba recolección ni determina cumplimiento. La distancia es una estimación entre muestras; no conecta vacíos ni cambios de asignación.",
            "Sin registro, información no autorizada y cero son estados distintos. Los resultados humanos solo se reproducen cuando están registrados y autorizados.",
            "No se incorpora una imagen cartográfica: no hay un servicio de captura de mapas aprobado y confiable. Las rutas históricas permanecen consultables en el mapa operativo.",
            "Documento descriptivo sin sello, firma ni certificación institucional. No se adjuntan archivos de evidencia ni datos personales de identificación."));
    }
    private java.sql.Array uuidArray(List<UUID> ids){return db.execute((java.sql.Connection c)->c.createArrayOf("uuid",ids.toArray()));}
    private String persona(JsonNode n,String campo){try{return db.queryForObject("SELECT coalesce(nullif(concat_ws(' ',p.nombres,p.apellido_paterno,p.apellido_materno),''),u.nombre_usuario) FROM usuario u LEFT JOIN persona_natural p ON p.id=u.persona_natural_id WHERE u.id=?",String.class,UUID.fromString(n.path(campo).asText()));}catch(IllegalArgumentException e){return "Autor no informado";}}
    private String determinacion(JsonNode n){return persona(n,"fiscalizadorUsuarioId")+" · "+fechaJson(n,"registradaEn")+" · "+texto(n.path("resultado").isObject()?n.path("resultado").path("nombre").asText(null):n.path("resultado").asText(null))+"\n"+texto(n.path("observaciones").asText(null));}
    private static String fechaJson(JsonNode n,String campo){String v=n.path(campo).asText(null);try{return fecha(v==null?null:Instant.parse(v));}catch(java.time.format.DateTimeParseException e){return "Fecha no disponible";}}
    private static String fecha(Instant i){return i==null?"Sin registro":FECHA.format(i);}
    private static String texto(Object s){return s==null||s.toString().isBlank()?"No informado":s.toString();}
    private static String metros(double m){return String.format(Locale.forLanguageTag("es-BO"),"%.0f m",m);}
    private static ResponseStatusException error(String s){return new ResponseStatusException(HttpStatus.BAD_REQUEST,s);}
}

package bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.api;

import bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.aplicacion.GestionarJornadasColectivas;
import bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.aplicacion.GestionarJornadasColectivas.*;
import bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.persistencia.RepositorioJornadasColectivasPostgres.*;
import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import com.fasterxml.jackson.annotation.JsonAnySetter;
import java.net.URI;
import java.time.*;
import java.util.*;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/**
 * CR-JOR-01 · ámbito municipal (JORNADAS_CONSULTAR / JORNADAS_PROGRAMAR + JORNADAS_ASIGNAR, ver AutorizacionModulosOperativos).
 * Las cuentas de empresa no consultan cabeceras colectivas: siguen operando solo sus servicios por /api/empresa con periodo validado.
 */
@RestController
@RequestMapping("/api/jornadas-colectivas")
public class JornadasColectivasController {
    private final GestionarJornadasColectivas colectivas;
    private final bo.gob.warnes.gamw.residuos.modules.administracion.identidad.autorizacion.AutorizacionMunicipal permisos;
    private final bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.persistencia.RepositorioJornadasColectivasPostgres repo;
    public JornadasColectivasController(GestionarJornadasColectivas colectivas, bo.gob.warnes.gamw.residuos.modules.administracion.identidad.autorizacion.AutorizacionMunicipal permisos,bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.persistencia.RepositorioJornadasColectivasPostgres repo) { this.colectivas = colectivas; this.permisos = permisos;this.repo=repo; }
    public record PaginaBusqueda(List<ResumenRespuesta> registros,Integer siguiente) { }
    @GetMapping("/busqueda")
    public PaginaBusqueda buscar(@AuthenticationPrincipal UsuarioAutenticado actor,@RequestParam LocalDate desde,@RequestParam LocalDate hasta,
            @RequestParam(defaultValue="") String buscar,@RequestParam(required=false) UUID empresaId,@RequestParam(defaultValue="0") int desplazamiento,
            @RequestParam(required=false) String ejecucion,@RequestParam(required=false) Boolean gps) {
        permisos.exigirConsultaHistorialServicio(actor);
        if(desde.isAfter(hasta)||java.time.temporal.ChronoUnit.DAYS.between(desde,hasta)>366||desplazamiento<0||desplazamiento>100000||buscar.length()>120||ejecucion!=null&&!Set.of("INICIO","FIN").contains(ejecucion))throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST,"Revise las fechas, la búsqueda o la página solicitada.");
        boolean e=permisos.tiene(actor,"MONITOREO_JORNADA_CONSULTAR"),g=permisos.tiene(actor,"TRAYECTORIA_JORNADA_CONSULTAR");
        if(ejecucion!=null&&!e||gps!=null&&!g)throw new org.springframework.security.access.AccessDeniedException("No tiene autorización para filtrar esta fuente.");
        var filas=repo.buscar(desde,hasta,empresaId,buscar,26,desplazamiento,ejecucion,gps);
        return new PaginaBusqueda(filas.stream().limit(25).map(r->ResumenRespuesta.desde(r,e,g)).toList(),filas.size()>25?desplazamiento+25:null);
    }

    public record ServicioSolicitud(UUID periodoServicioId, UUID rutaVersionId, Instant inicioProgramado, Instant finProgramado,
            UUID vinculoVehiculoEmpresaId, UUID vinculoPersonaEmpresaId) {
        @JsonAnySetter public void rechazarCampo(String campo, Object valor) { throw new IllegalArgumentException("Campo no admitido en el servicio planificado."); }
    }
    public record CrearSolicitud(String codigo, String nombre, LocalDate fechaOperativa, Instant inicioGeneral, Instant finGeneral, String observaciones,
            List<ServicioSolicitud> servicios) {
        @JsonAnySetter public void rechazarCampo(String campo, Object valor) { throw new IllegalArgumentException("Campo no admitido en la jornada colectiva."); }
        PlanColectivo plan() {
            return new PlanColectivo(codigo, nombre, fechaOperativa, inicioGeneral, finGeneral, observaciones, servicios == null ? List.of()
                : servicios.stream().map(s -> s == null ? null : new ServicioPlanificado(s.periodoServicioId(), s.rutaVersionId(), s.inicioProgramado(),
                    s.finProgramado(), s.vinculoVehiculoEmpresaId(), s.vinculoPersonaEmpresaId())).toList());
        }
    }
    public record ResumenRespuesta(UUID id, String codigo, String nombre, LocalDate fechaOperativa, Instant inicioGeneral, Instant finGeneral,
            long servicios, long serviciosSustituidos, long vehiculos, List<String> empresas, Long conInicio, Long conFin, Long conGps) {
        static ResumenRespuesta desde(Resumen r, boolean ejecucion, boolean gps) {
            var c = r.cabecera();
            return new ResumenRespuesta(c.id(), c.codigo(), c.nombre(), c.fechaOperativa(), c.inicioGeneral(), c.finGeneral(), r.servicios(),
                r.serviciosSustituidos(), r.vehiculos(), r.empresas(), ejecucion ? r.conInicio() : null, ejecucion ? r.conFin() : null, gps ? r.conGps() : null);
        }
    }
    public record ServicioRespuesta(UUID jornadaId, boolean vigente, Instant inicioProgramado, Instant finProgramado, UUID empresaId, String empresa,
            UUID periodoId, LocalDate periodoInicio, LocalDate periodoFin, UUID rutaId, String codigoRuta, String nombreRuta, UUID rutaVersionId,
            int numeroVersion, UUID vehiculoId, String placa, String responsable, String ejecucion, Instant inicioRegistrado, Instant finRegistrado,
            Long muestrasGps, Instant ultimaCaptura, Long incidencias, UUID jornadaAntecedenteId) { }
    public record DetalleRespuesta(UUID id, String codigo, String nombre, LocalDate fechaOperativa, Instant inicioGeneral, Instant finGeneral,
            String observaciones, Instant creadoEn, boolean ejecucionVisible, boolean gpsVisible, boolean incidenciasVisibles,
            long vehiculos, List<ServicioRespuesta> servicios) {
        static DetalleRespuesta desde(Detalle d) {
            var c = d.cabecera();
            var servicios = d.servicios().stream().map(s -> new ServicioRespuesta(s.jornadaId(), s.vigente(), s.inicioProgramado(), s.finProgramado(),
                s.empresaId(), s.empresa(), s.periodoId(), s.periodoInicio(), s.periodoFin(), s.rutaId(), s.codigoRuta(), s.nombreRuta(), s.rutaVersionId(),
                s.numeroVersion(), s.vehiculoId(), s.placa(), s.responsable(),
                !d.ejecucionVisible() ? null : s.finRegistrado() != null ? "FIN_REGISTRADO" : s.inicioRegistrado() != null ? "INICIO_REGISTRADO" : "SIN_INICIO_REGISTRADO",
                d.ejecucionVisible() ? s.inicioRegistrado() : null, d.ejecucionVisible() ? s.finRegistrado() : null,
                d.gpsVisible() ? s.muestrasGps() : null, d.gpsVisible() ? s.ultimaCaptura() : null, d.incidenciasVisibles() ? s.incidencias() : null,
                s.jornadaAntecedenteId())).toList();
            long vehiculos = d.servicios().stream().filter(s -> s.vigente() && s.vehiculoId() != null).map(s -> s.vehiculoId()).distinct().count();
            return new DetalleRespuesta(c.id(), c.codigo(), c.nombre(), c.fechaOperativa(), c.inicioGeneral(), c.finGeneral(), c.observaciones(), c.creadoEn(),
                d.ejecucionVisible(), d.gpsVisible(), d.incidenciasVisibles(), vehiculos, servicios);
        }
    }

    @PostMapping
    public ResponseEntity<DetalleRespuesta> crear(@AuthenticationPrincipal UsuarioAutenticado actor, @RequestBody CrearSolicitud solicitud) {
        var detalle = colectivas.crear(solicitud.plan(), actor);
        return ResponseEntity.created(URI.create("/api/jornadas-colectivas/" + detalle.cabecera().id())).body(DetalleRespuesta.desde(detalle));
    }
    @GetMapping
    public List<ResumenRespuesta> listar(@AuthenticationPrincipal UsuarioAutenticado actor, @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(required = false) UUID empresaId, @RequestParam(required = false) String buscar) {
        boolean ejecucion = actor != null && permisos.tiene(actor, "MONITOREO_JORNADA_CONSULTAR");
        boolean gps = actor != null && permisos.tiene(actor, "TRAYECTORIA_JORNADA_CONSULTAR");
        return colectivas.listar(desde, hasta, empresaId, buscar).stream().map(r -> ResumenRespuesta.desde(r, ejecucion, gps)).toList();
    }
    @GetMapping("/{id}")
    public DetalleRespuesta obtener(@AuthenticationPrincipal UsuarioAutenticado actor, @PathVariable UUID id) {
        return DetalleRespuesta.desde(colectivas.detalle(id, actor));
    }
}

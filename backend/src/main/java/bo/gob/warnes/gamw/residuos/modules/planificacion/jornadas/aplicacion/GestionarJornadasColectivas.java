package bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.aplicacion;

import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.autorizacion.AutorizacionMunicipal;
import bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.persistencia.RepositorioJornadasColectivasPostgres;
import bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.persistencia.RepositorioJornadasColectivasPostgres.*;
import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * CR-JOR-01: una jornada colectiva agrupa varios servicios individuales (filas de «jornada»), cada uno con su periodo, versión
 * histórica de ruta, horario, vehículo y responsable. La creación es atómica: si un servicio no es válido, nada se registra.
 * Los servicios siguen siendo la unidad de ejecución, GPS, inspección y correctivas; la cabecera no expresa cumplimiento.
 */
@Service
@Transactional(readOnly = true)
public class GestionarJornadasColectivas {
    private static final ZoneId ZONA = ZoneId.of("America/La_Paz");
    private static final DateTimeFormatter HORA = DateTimeFormatter.ofPattern("HH:mm").withZone(ZONA);
    private final GestionarJornadas jornadas;
    private final ReferenciasJornadas referencias;
    private final RepositorioJornadasColectivasPostgres repositorio;
    private final AutorizacionMunicipal permisos;
    public GestionarJornadasColectivas(GestionarJornadas jornadas, ReferenciasJornadas referencias, RepositorioJornadasColectivasPostgres repositorio, AutorizacionMunicipal permisos) {
        this.jornadas = jornadas; this.referencias = referencias; this.repositorio = repositorio; this.permisos = permisos;
    }

    public record ServicioPlanificado(UUID periodoServicioId, UUID rutaVersionId, Instant inicioProgramado, Instant finProgramado,
            UUID vinculoVehiculoEmpresaId, UUID vinculoPersonaEmpresaId) { }
    public record PlanColectivo(String codigo, String nombre, LocalDate fechaOperativa, Instant inicioGeneral, Instant finGeneral,
            String observaciones, List<ServicioPlanificado> servicios) { }
    /** Visibilidad por fuente: sin permiso, el dato es null (desconocido), nunca cero. */
    public record Detalle(Cabecera cabecera, List<Servicio> servicios, boolean ejecucionVisible, boolean gpsVisible, boolean incidenciasVisibles) { }

    @Transactional
    public Detalle crear(PlanColectivo plan, UsuarioAutenticado actor) {
        var codigo = texto(plan.codigo(), "el código operativo", 64);
        var nombre = texto(plan.nombre(), "el nombre de la jornada", 200);
        if (plan.fechaOperativa() == null || plan.inicioGeneral() == null || plan.finGeneral() == null) throw new IllegalArgumentException("Indique la fecha operativa y el horario general.");
        if (!plan.finGeneral().isAfter(plan.inicioGeneral())) throw new IllegalArgumentException("El fin del horario general debe ser posterior al inicio.");
        if (!referencias.fechaServicio(plan.inicioGeneral()).equals(plan.fechaOperativa())) throw new IllegalArgumentException("El horario general debe iniciar en la fecha operativa (hora de Bolivia).");
        if (plan.servicios() == null || plan.servicios().isEmpty()) throw new IllegalArgumentException("Agregue al menos un servicio con ruta, vehículo y responsable.");
        repositorio.bloquearCodigo(codigo);
        if (repositorio.existeCodigo(codigo)) throw new ConflictoPlanificacion("Ya existe una jornada colectiva con el código «" + codigo + "».");
        // Recursos resueltos desde los vínculos históricos (empresa derivada del periodo; sin capacidad máxima fija de vehículos).
        record Recurso(int numero, ServicioPlanificado s, UUID vehiculo, UUID persona, String placa) { }
        var recursos = new ArrayList<Recurso>();
        for (int i = 0; i < plan.servicios().size(); i++) {
            var s = plan.servicios().get(i); var n = i + 1;
            if (s == null || s.periodoServicioId() == null || s.rutaVersionId() == null || s.inicioProgramado() == null || s.finProgramado() == null
                || s.vinculoVehiculoEmpresaId() == null || s.vinculoPersonaEmpresaId() == null)
                throw new IllegalArgumentException("Servicio " + n + ": complete periodo, ruta y versión, horario, vehículo y responsable.");
            if (!s.finProgramado().isAfter(s.inicioProgramado())) throw new IllegalArgumentException("Servicio " + n + ": el fin debe ser posterior al inicio.");
            if (s.inicioProgramado().isBefore(plan.inicioGeneral()) || s.finProgramado().isAfter(plan.finGeneral()))
                throw new IllegalArgumentException("Servicio " + n + ": su horario debe estar dentro del horario general de la jornada.");
            referencias.validarProgramacion(s.periodoServicioId(), s.rutaVersionId(), s.inicioProgramado());
            referencias.validarRecursos(s.periodoServicioId(), s.inicioProgramado(), s.vinculoVehiculoEmpresaId(), s.vinculoPersonaEmpresaId());
            // El final también debe quedar dentro del período y los vínculos; intervalo semiabierto.
            var ultimaFecha = referencias.fechaServicio(s.finProgramado().minusNanos(1000));
            var periodo = referencias.periodo(s.periodoServicioId());
            var vehiculoFin = referencias.vinculoVehiculo(s.vinculoVehiculoEmpresaId());
            var personaFin = referencias.vinculoPersona(s.vinculoPersonaEmpresaId());
            if (periodo.fechaFin() != null && ultimaFecha.isAfter(periodo.fechaFin())
                || vehiculoFin.fechaFin() != null && ultimaFecha.isAfter(vehiculoFin.fechaFin())
                || personaFin.fechaFin() != null && ultimaFecha.isAfter(personaFin.fechaFin()))
                throw new IllegalArgumentException("Servicio " + n + ": el horario excede la vigencia del período o de los recursos.");
            var vv = referencias.vinculoVehiculo(s.vinculoVehiculoEmpresaId());
            var vp = referencias.vinculoPersona(s.vinculoPersonaEmpresaId());
            recursos.add(new Recurso(n, s, vv.vehiculoId(), vp.personaId(), referencias.vehiculo(vv.vehiculoId()).placa()));
        }
        for (int i = 0; i < recursos.size(); i++) for (int j = i + 1; j < recursos.size(); j++) {
            var a = recursos.get(i); var b = recursos.get(j);
            boolean solapan = a.s().inicioProgramado().isBefore(b.s().finProgramado()) && b.s().inicioProgramado().isBefore(a.s().finProgramado());
            if (solapan && a.vehiculo().equals(b.vehiculo())) throw new ConflictoPlanificacion("Servicios " + a.numero() + " y " + b.numero() + ": el vehículo " + a.placa() + " tiene horarios superpuestos.");
            if (solapan && a.persona().equals(b.persona())) throw new ConflictoPlanificacion("Servicios " + a.numero() + " y " + b.numero() + ": la misma persona responsable tiene horarios superpuestos.");
        }
        repositorio.bloquearRecursos(recursos.stream().map(Recurso::vehiculo).toList(), recursos.stream().map(Recurso::persona).toList());
        for (var r : recursos) {
            var c = repositorio.conflictos(r.vehiculo(), r.persona(), r.s().inicioProgramado(), r.s().finProgramado());
            if (!c.isEmpty()) {
                var x = c.get(0);
                throw new ConflictoPlanificacion("Servicio " + r.numero() + ": " + (x.vehiculo() ? "el vehículo " + x.placa() : "el responsable " + x.responsable())
                    + " ya está asignado a otro servicio de " + HORA.format(x.inicio()) + (x.fin() == null ? "" : "–" + HORA.format(x.fin())) + ".");
            }
        }
        var ahora = Instant.now().truncatedTo(ChronoUnit.MICROS);
        var cabecera = new Cabecera(UUID.randomUUID(), codigo, nombre, plan.fechaOperativa(), plan.inicioGeneral(), plan.finGeneral(),
            plan.observaciones() == null || plan.observaciones().isBlank() ? null : plan.observaciones().strip(), ahora);
        repositorio.insertar(cabecera, actor == null ? null : actor.usuarioId());
        // Cada servicio usa las mismas validaciones y registros que una jornada individual (periodo, versión vigente, recursos).
        for (var r : recursos) {
            var s = r.s();
            var creada = jornadas.crearEnColectiva(new GestionarJornadas.Programacion(s.periodoServicioId(), s.rutaVersionId(), s.inicioProgramado(), s.finProgramado()), cabecera.id());
            jornadas.asignar(creada.jornada().id(), s.vinculoVehiculoEmpresaId(), s.vinculoPersonaEmpresaId());
        }
        return detalle(cabecera.id(), actor);
    }

    public List<Resumen> listar(LocalDate desde, LocalDate hasta, UUID empresa, String buscar) {
        var fin = hasta == null ? LocalDate.now(ZONA).plusDays(31) : hasta;
        var inicio = desde == null ? fin.minusDays(62) : desde;
        if (inicio.isAfter(fin)) throw new IllegalArgumentException("El rango de fechas es contradictorio.");
        if (ChronoUnit.DAYS.between(inicio, fin) > 366) throw new IllegalArgumentException("Consulte como máximo un año de jornadas colectivas.");
        return repositorio.listar(inicio, fin, empresa, buscar, 500);
    }

    public Detalle detalle(UUID id, UsuarioAutenticado actor) {
        var cabecera = repositorio.buscar(id).orElseThrow(() -> new ReferenciaPlanificacionNoEncontrada("Jornada colectiva no encontrada."));
        boolean ejecucion = actor == null || permisos.tiene(actor, "MONITOREO_JORNADA_CONSULTAR");
        boolean gps = actor == null || permisos.tiene(actor, "TRAYECTORIA_JORNADA_CONSULTAR");
        boolean incidencias = actor == null || permisos.tiene(actor, "CORRECTIVA_CONSULTAR");
        return new Detalle(cabecera, repositorio.servicios(id), ejecucion, gps, incidencias);
    }

    private static String texto(String valor, String campo, int maximo) {
        if (valor == null || valor.isBlank()) throw new IllegalArgumentException("Indique " + campo + ".");
        var t = valor.strip();
        if (t.length() > maximo) throw new IllegalArgumentException("Abrevie " + campo + " (máximo " + maximo + " caracteres).");
        return t;
    }
}

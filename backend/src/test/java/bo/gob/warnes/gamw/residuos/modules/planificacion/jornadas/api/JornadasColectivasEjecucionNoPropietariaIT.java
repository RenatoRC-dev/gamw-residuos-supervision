package bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.api;
import bo.gob.warnes.gamw.residuos.shared.config.EjecucionNoPropietaria;
import org.springframework.context.annotation.Import;
/** CR-JOR-01 bajo el rol SQL de ejecuci?n, sin propiedad de tablas ni DDL. */
@Import(EjecucionNoPropietaria.class)
class JornadasColectivasEjecucionNoPropietariaIT extends JornadasColectivasIT { }

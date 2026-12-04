package bo.gob.warnes.gamw.residuos.modules.historial.api;

import bo.gob.warnes.gamw.residuos.shared.config.EjecucionNoPropietaria;
import org.springframework.context.annotation.Import;

/** Mapa del día con el rol de ejecución NO propietario (solo lectura). */
@Import(EjecucionNoPropietaria.class)
class MapaDiaEjecucionNoPropietariaIT extends MapaDiaIT { }

package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.api;

import bo.gob.warnes.gamw.residuos.shared.config.EjecucionNoPropietaria;
import org.springframework.context.annotation.Import;

/** CU-03: otorgamiento, revocación, escalada, concurrencia y 503 con el rol de ejecución NO propietario. */
@Import(EjecucionNoPropietaria.class)
class PermisosAdministracionEjecucionNoPropietariaIT extends PermisosAdministracionIT { }

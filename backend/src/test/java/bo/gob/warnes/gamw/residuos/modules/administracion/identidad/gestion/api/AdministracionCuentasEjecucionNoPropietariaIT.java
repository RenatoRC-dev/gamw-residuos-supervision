package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.api;

import bo.gob.warnes.gamw.residuos.shared.config.EjecucionNoPropietaria;
import org.springframework.context.annotation.Import;

/** CU-02: consulta, cambio de nombre, desactivación, revocación, concurrencia y 503 con el rol de ejecución NO propietario. */
@Import(EjecucionNoPropietaria.class)
class AdministracionCuentasEjecucionNoPropietariaIT extends AdministracionCuentasIT { }

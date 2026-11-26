package bo.gob.warnes.gamw.residuos.modules.correctivas.api;

import bo.gob.warnes.gamw.residuos.shared.config.EjecucionNoPropietaria;
import org.springframework.context.annotation.Import;

/** CU-22: atención A4 (409, 503, concurrencia, aislamiento por periodo y revocación) con el rol de ejecución NO propietario. */
@Import(EjecucionNoPropietaria.class)
class RespuestaEmpresaEjecucionNoPropietariaIT extends RespuestaEmpresaIT { }

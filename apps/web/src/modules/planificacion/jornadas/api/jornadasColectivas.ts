import { requestJson } from '../../../../shared/api/http';

/** CR-JOR-01: jornada colectiva = plan coordinado de varios servicios individuales (cada uno con ruta, vehículo y responsable). */
export interface ResumenColectiva {
  id: string; codigo: string; nombre: string; fechaOperativa: string; inicioGeneral: string; finGeneral: string;
  servicios: number; serviciosSustituidos: number; vehiculos: number; empresas: string[]; conInicio: number | null; conFin: number | null; conGps: number | null;
}
export interface ServicioColectiva {
  jornadaId: string; vigente: boolean; inicioProgramado: string; finProgramado: string | null; empresaId: string; empresa: string;
  periodoId: string; periodoInicio: string; periodoFin: string; rutaId: string; codigoRuta: string; nombreRuta: string; rutaVersionId: string;
  numeroVersion: number; vehiculoId: string | null; placa: string | null; responsable: string | null;
  ejecucion: 'SIN_INICIO_REGISTRADO' | 'INICIO_REGISTRADO' | 'FIN_REGISTRADO' | null; inicioRegistrado: string | null; finRegistrado: string | null;
  muestrasGps: number | null; ultimaCaptura: string | null; incidencias: number | null; jornadaAntecedenteId: string | null;
}
export interface DetalleColectiva {
  id: string; codigo: string; nombre: string; fechaOperativa: string; inicioGeneral: string; finGeneral: string; observaciones: string | null;
  creadoEn: string; ejecucionVisible: boolean; gpsVisible: boolean; incidenciasVisibles: boolean; vehiculos: number; servicios: ServicioColectiva[];
}
export interface ServicioPlan {
  periodoServicioId: string; rutaVersionId: string; inicioProgramado: string; finProgramado: string;
  vinculoVehiculoEmpresaId: string; vinculoPersonaEmpresaId: string;
}
export interface PlanColectivo {
  codigo: string; nombre: string; fechaOperativa: string; inicioGeneral: string; finGeneral: string; observaciones: string | null; servicios: ServicioPlan[];
}
export interface FiltrosColectivas { desde: string; hasta: string; empresaId: string; buscar: string }

export const apiJornadasColectivas = {
  listar: (f: FiltrosColectivas, signal?: AbortSignal) => {
    const q = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
    return requestJson<ResumenColectiva[]>(`/jornadas-colectivas?${q}`, 'GET', undefined, signal);
  },
  obtener: (id: string, signal?: AbortSignal) => requestJson<DetalleColectiva>(`/jornadas-colectivas/${encodeURIComponent(id)}`, 'GET', undefined, signal),
  crear: (plan: PlanColectivo) => requestJson<DetalleColectiva>('/jornadas-colectivas', 'POST', plan),
};

/** Fecha operativa + hora local de Bolivia (UTC−04:00, sin horario de verano) → instante ISO. */
export const instanteBolivia = (fecha: string, hora: string) => new Date(`${fecha}T${hora}:00-04:00`).toISOString();

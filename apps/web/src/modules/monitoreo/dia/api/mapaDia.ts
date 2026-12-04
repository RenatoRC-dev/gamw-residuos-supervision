import { requestJson } from '../../../../shared/api/http';
import type { LineString } from 'geojson';

export interface MuestraDia { lon: number; lat: number; capturadoEn: string }
export interface ResumenGpsDia { muestras: number; primera: string | null; ultima: string | null; intervalosSinMuestras: number; distanciaEstimadaMetros: number; tramos: MuestraDia[][];
  ultimaPosicion: MuestraDia | null; ultimaRecepcion: string | null; ultimaPrecisionMetros: number | null }
export interface JornadaDia {
  id: string; inicioProgramado: string; finProgramado: string | null; vigente: boolean; empresaId: string; empresa: string; periodoId: string;
  periodoInicio: string; periodoFin: string; incidencias: number | null;
  rutaId: string; codigoRuta: string; nombreRuta: string; rutaVersionId: string; numeroVersion: number; longitudPlanificadaMetros: number; rutaPlanificada: LineString;
  vehiculoId: string | null; placa: string | null; conductor: string | null;
  ejecucion: 'SIN_INICIO_REGISTRADO' | 'INICIO_REGISTRADO' | 'FIN_REGISTRADO' | null; inicioRegistrado: string | null; finRegistrado: string | null; gps: ResumenGpsDia;
  /** CR-JOR-01: pertenencia registrada; null = servicio individual sin jornada colectiva (p. ej. anterior al cambio). */
  jornadaColectivaId?: string | null; codigoColectiva?: string | null; nombreColectiva?: string | null;
}
export interface ColectivaDia { id: string; codigo: string; nombre: string; inicioGeneral: string; finGeneral: string; servicios: number }
export interface MapaDia { fecha: string; criterio: string; huecoSegundos: number; truncado: boolean; ejecucionVisible: boolean; jornadas: JornadaDia[];
  colectivas?: ColectivaDia[]; colectivaSeleccionada?: string | null }

export const mapaDiaApi = {
  obtener: (fecha: string, signal?: AbortSignal, colectiva?: string) => requestJson<MapaDia>(`/monitoreo/mapa-dia?fecha=${encodeURIComponent(fecha)}${colectiva ? `&jornadaColectivaId=${encodeURIComponent(colectiva)}` : ''}`, 'GET', undefined, signal),
};

/** Color estable por vehículo (o por jornada sin vehículo): misma clave → mismo color en todas las capas. */
const PALETA = ['#1565c0', '#c2410c', '#047857', '#7c3aed', '#b91c1c', '#0e7490', '#a16207', '#be185d', '#4d7c0f', '#4338ca', '#9a3412', '#0f766e'];
export function colorDe(clave: string) { let h = 0; for (const c of clave) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PALETA[h % PALETA.length]; }

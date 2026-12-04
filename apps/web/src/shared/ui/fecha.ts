// Presentación (no almacenamiento) de instantes, fechas, duraciones y coordenadas en la zona de negocio de GAMW.
const ZONA = 'America/La_Paz';
const formatoBolivia = new Intl.DateTimeFormat('es-BO', { dateStyle: 'short', timeStyle: 'short', timeZone: ZONA });
const formatoFecha = new Intl.DateTimeFormat('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: ZONA });
const formatoHora = new Intl.DateTimeFormat('es-BO', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: ZONA });

const valida = (instante?: string | null) => { if (!instante) return null; const d = new Date(instante); return Number.isNaN(d.getTime()) ? null : d; };
export function fechaHoraBolivia(instante: string) { const d = valida(instante); return d ? formatoBolivia.format(d) : instante; }
/** Solo fecha (dd/mm/aaaa) en hora de Bolivia; un límite 04:00Z se muestra como el día local correcto. Una fecha civil (AAAA-MM-DD) no se desplaza. */
export function fechaBolivia(instante?: string | null) {
  if (instante && /^\d{4}-\d{2}-\d{2}$/.test(instante)) return `${instante.slice(8, 10)}/${instante.slice(5, 7)}/${instante.slice(0, 4)}`;
  const d = valida(instante); return d ? formatoFecha.format(d) : (instante ?? '—');
}
/** Instante completo o fecha civil, según lo que llegue. */
export function fechaFlexible(valor?: string | null) { return !valor ? '—' : /^\d{4}-\d{2}-\d{2}$/.test(valor) ? fechaBolivia(valor) : fechaHoraBolivia(valor); }
export function horaBolivia(instante?: string | null) { const d = valida(instante); return d ? formatoHora.format(d) : '—'; }
export function periodoBolivia(desde?: string | null, hasta?: string | null) { return `${fechaBolivia(desde)} – ${hasta ? fechaBolivia(hasta) : 'sin cierre'}`; }

/** Duración legible: 105879 s → «1 d 5 h»; 840 s → «14 min». */
export function duracionLegible(segundos?: number | null) {
  if (segundos == null || !Number.isFinite(segundos)) return '—';
  const s = Math.abs(Math.round(segundos)), signo = segundos < 0 ? '−' : '';
  if (s < 60) return `${signo}${s} s`;
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  if (d) return `${signo}${d} d${h ? ` ${h} h` : ''}`;
  if (h) return `${signo}${h} h${m ? ` ${m} min` : ''}`;
  return `${signo}${m} min${s % 60 && m < 10 ? ` ${s % 60} s` : ''}`;
}
/** Antigüedad relativa a «ahora» en texto. */
export function antiguedadLegible(instante: string | null | undefined, ahora: number) {
  const d = valida(instante); return d ? `hace ${duracionLegible((ahora - d.getTime()) / 1000)}` : '—';
}
/** Coordenada para lectura (6 decimales ≈ 0,1 m). No altera el valor almacenado. */
export function coordenadaLegible(longitud?: number | null, latitud?: number | null) {
  if (longitud == null || latitud == null) return '—';
  return `${latitud.toFixed(6)}, ${longitud.toFixed(6)}`;
}
export function metrosLegible(m?: number | null) { return m == null ? '—' : m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`; }

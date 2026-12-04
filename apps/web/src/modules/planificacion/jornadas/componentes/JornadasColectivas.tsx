import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiJornadas, type PeriodoOpcion } from '../api/jornadas';
import { apiJornadasColectivas, instanteBolivia, type DetalleColectiva, type ResumenColectiva, type ServicioPlan } from '../api/jornadasColectivas';
import { apiRutas, type Ruta, type RutaVersion } from '../../rutas/api/rutas';
import { apiVehiculos, type Vehiculo, type VinculoVehiculoEmpresa } from '../../../administracion/registro-operativo/api/vehiculos';
import { apiRegistroOperativo, type VinculoPersonaEmpresa } from '../../../administracion/registro-operativo/api/registroOperativo';
import { cubreFecha, versionAplicable } from '../modelo/vigencia';
import { fechaBolivia, horaBolivia, periodoBolivia } from '../../../../shared/ui/fecha';
import { PanelDetalle } from '../../../../shared/ui/PanelDetalle';
import { PanelLateral } from '../../../../shared/ui/PanelLateral';
import { SeleccionBuscable } from '../../../../shared/ui/SeleccionBuscable';
import { Icono } from '../../../../shared/ui/Icono';
import { useCapacidades } from '../../../../app/capacidades';

const EJECUCION: Record<string, { texto: string; clase: string }> = {
  SIN_INICIO_REGISTRADO: { texto: 'Sin inicio', clase: 'neutro' }, INICIO_REGISTRADO: { texto: 'Iniciado', clase: 'aviso' }, FIN_REGISTRADO: { texto: 'Finalizado', clase: 'ok' },
};
const hoy = () => new Date(Date.now() - 4 * 3600000).toISOString().slice(0, 10);
const sumarDias = (d: string, n: number) => new Date(Date.parse(d + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);

/**
 * CR-JOR-01 · Directorio de jornadas colectivas: cada fila es un plan coordinado con varios servicios individuales.
 * Los recuentos son descriptivos (servicios, vehículos distintos, registros de inicio/fin y GPS); no expresan cumplimiento.
 */
export function JornadasColectivas({ desde, hasta, cambiarRango }: { desde: string; hasta: string; cambiarRango: (d: string | null, h: string | null) => void }) {
  const { efectivas, accesos } = useCapacidades();
  const puedeCrear = ['JORNADAS_PROGRAMAR', 'JORNADAS_ASIGNAR'].every(p => efectivas?.municipales?.includes(p));
  const rango = { desde: desde || sumarDias(hoy(), -30), hasta: hasta || sumarDias(hoy(), 30) };
  const [buscar, setBuscar] = useState(''), [empresa, setEmpresa] = useState('');
  const [lista, setLista] = useState<ResumenColectiva[] | null>(null), [error, setError] = useState(''), [revision, setRevision] = useState(0);
  const [seleccion, setSeleccion] = useState(''), [detalle, setDetalle] = useState<DetalleColectiva | null>(null), [asistente, setAsistente] = useState(false);
  const [aviso, setAviso] = useState('');
  const [pagina, setPagina] = useState(0), [tamano, setTamano] = useState(25);
  useEffect(() => {
    const a = new AbortController(); setError('');
    const t = setTimeout(() => apiJornadasColectivas.listar({ desde: rango.desde, hasta: rango.hasta, empresaId: '', buscar: buscar.trim() }, a.signal)
      .then(r => { if (!a.signal.aborted) setLista(r); }).catch(e => { if (!a.signal.aborted) { setLista([]); setError(e instanceof Error ? e.message : 'No se pudo consultar las jornadas colectivas.'); } }), 200);
    return () => { clearTimeout(t); a.abort(); };
  }, [rango.desde, rango.hasta, buscar, revision]);
  useEffect(() => {
    setDetalle(null); if (!seleccion) return;
    const a = new AbortController();
    apiJornadasColectivas.obtener(seleccion, a.signal).then(d => { if (!a.signal.aborted) setDetalle(d); }).catch(e => { if (!a.signal.aborted) setError(e instanceof Error ? e.message : 'No se pudo abrir la jornada.'); });
    return () => a.abort();
  }, [seleccion, revision]);
  const empresas = [...new Set((lista ?? []).flatMap(j => j.empresas))].sort();
  const visibles = (lista ?? []).filter(j => !empresa || j.empresas.includes(empresa));
  const paginaValida = Math.min(pagina, Math.max(0, Math.ceil(visibles.length / tamano) - 1));
  const registros = visibles.slice(paginaValida * tamano, (paginaValida + 1) * tamano);
  const puede = (r: string) => accesos[r] === 'permitido';

  return <section aria-label="Jornadas colectivas">
    {aviso && <p role="status" className="aviso aviso-exito">{aviso}</p>}
    <form className="ct-herramientas" role="search" aria-label="Filtros de jornadas colectivas" onSubmit={e => e.preventDefault()}>
      <label className="ct-herramientas-busqueda">Buscar<input type="search" placeholder="Código o nombre de la jornada" value={buscar} onChange={e => setBuscar(e.target.value)} /></label>
      <label>Desde<input type="date" value={rango.desde} onChange={e => cambiarRango(e.target.value, null)} /></label>
      <label>Hasta<input type="date" value={rango.hasta} onChange={e => cambiarRango(null, e.target.value)} /></label>
      <label>Empresa<select value={empresa} onChange={e => setEmpresa(e.target.value)}><option value="">Todas</option>{empresas.map(x => <option key={x}>{x}</option>)}</select></label>
      {puedeCrear && <button type="button" className="boton boton-primario" onClick={() => { setAviso(''); setAsistente(true); }}><Icono nombre="agregar" tamano={18} />Nueva jornada colectiva</button>}
      <span className="ct-herramientas-resumen">{visibles.length} {visibles.length === 1 ? 'jornada colectiva' : 'jornadas colectivas'}</span>
    </form>
    {error && <div className="aviso aviso-error"><p role="alert">{error}</p><button type="button" className="boton boton-secundario" onClick={() => setRevision(n => n + 1)}>Volver a consultar</button></div>}
    {lista && lista.length >= 500 && <p role="status" className="aviso aviso-advertencia">Se muestran hasta 500 jornadas. Acote las fechas o busque por código para localizar otros registros.</p>}
    <div className="ct-maestro" data-detalle={seleccion ? 'abierto' : undefined}>
      <div>
        {!lista ? <p role="status" className="ct-suave">Consultando jornadas colectivas…</p> : !visibles.length
          ? <div className="ct-tarjeta"><h3>Sin jornadas colectivas en el rango</h3><p className="ct-suave">Los servicios anteriores a la planificación colectiva se consultan en «Servicios individuales»; no se agrupan por fecha.</p></div>
          : <div className="ct-tabla-contenedor"><table className="ct-tabla-compacta ct-tabla-evidencia" aria-label="Directorio de jornadas colectivas">
            <thead><tr><th scope="col">Jornada</th><th scope="col">Fecha y horario</th><th scope="col" className="ct-num">Servicios</th><th scope="col" className="ct-num">Vehículos</th><th scope="col">Empresas</th><th scope="col">Registros</th></tr></thead>
            <tbody>{registros.map(j => <tr key={j.id} data-fila="" data-colectiva={j.id} aria-selected={j.id === seleccion} onClick={() => setSeleccion(j.id)}>
              <td data-etiqueta="Jornada" className="ct-celda-principal"><button type="button" className="boton-enlace" onClick={e => { e.stopPropagation(); setSeleccion(j.id); }}><strong>{j.codigo}</strong></button><span className="ct-suave">{j.nombre}</span></td>
              <td data-etiqueta="Fecha y horario"><strong>{fechaBolivia(j.fechaOperativa + 'T12:00:00Z')}</strong><br /><span className="ct-suave ct-mono">{horaBolivia(j.inicioGeneral).slice(0, 5)}–{horaBolivia(j.finGeneral).slice(0, 5)}</span></td>
              <td data-etiqueta="Servicios" className="ct-num">{j.servicios}{j.serviciosSustituidos > 0 && <><br /><span className="ct-suave">+{j.serviciosSustituidos} sustituido(s)</span></>}</td>
              <td data-etiqueta="Vehículos" className="ct-num">{j.vehiculos}</td>
              <td data-etiqueta="Empresas">{j.empresas.join(', ')}</td>
              <td data-etiqueta="Registros"><span className="ct-suave">Inicio {j.conInicio ?? '—'} · Fin {j.conFin ?? '—'} · GPS {j.conGps ?? '—'}</span></td>
            </tr>)}</tbody></table></div>}
        <nav className="ct-paginacion" aria-label="Páginas de jornadas colectivas"><label>Por página<select value={tamano} onChange={e => { setTamano(Number(e.target.value)); setPagina(0); }}>{[25,50,100].map(n => <option key={n}>{n}</option>)}</select></label><span>Página {paginaValida + 1} de {Math.max(1, Math.ceil(visibles.length / tamano))}</span><button type="button" disabled={paginaValida === 0} onClick={() => setPagina(paginaValida - 1)}>Anterior</button><button type="button" disabled={(paginaValida + 1) * tamano >= visibles.length} onClick={() => setPagina(paginaValida + 1)}>Siguiente</button></nav>
        <p className="ct-suave">Recuentos descriptivos de registros recibidos: no expresan recolección ni cumplimiento.</p>
      </div>
      {seleccion && <PanelDetalle etiqueta="Detalle de jornada colectiva" antetitulo="Jornada colectiva" clave={seleccion} alCerrar={() => setSeleccion('')}
        titulo={detalle ? `${detalle.codigo} · ${detalle.nombre}` : 'Cargando…'}
        subtitulo={detalle ? `${fechaBolivia(detalle.fechaOperativa + 'T12:00:00Z')} · ${horaBolivia(detalle.inicioGeneral).slice(0, 5)}–${horaBolivia(detalle.finGeneral).slice(0, 5)}` : undefined}
        atributos={{ 'data-colectiva': seleccion }}>
        {!detalle ? <p role="status" className="ct-suave">Consultando servicios…</p> : <>
          <dl className="ct-datos">
            <div><dt>Servicios vigentes</dt><dd>{detalle.servicios.filter(s => s.vigente).length}</dd></div>
            <div><dt>Vehículos distintos</dt><dd>{detalle.vehiculos}</dd></div>
            <div><dt>Empresas</dt><dd>{[...new Set(detalle.servicios.map(s => s.empresa))].join(', ')}</dd></div>
            <div><dt>Con evidencia GPS</dt><dd>{detalle.gpsVisible ? detalle.servicios.filter(s => s.vigente && (s.muestrasGps ?? 0) > 0).length : 'Sin acceso'}</dd></div>
          </dl>
          {detalle.observaciones && <p>{detalle.observaciones}</p>}
          <div className="ct-acciones-detalle">
            {puede('/monitoreo/mapa-dia') && <Link className="boton boton-primario" to={`/monitoreo/mapa-dia?fecha=${detalle.fechaOperativa}&colectiva=${encodeURIComponent(detalle.id)}`}><Icono nombre="mapa" tamano={18} />Ver en el mapa del día</Link>}
            {puede('/reportes-servicio') && <Link className="boton boton-secundario" to={`/reportes-servicio?tipo=COLECTIVA&colectivaId=${encodeURIComponent(detalle.id)}&desde=${detalle.fechaOperativa}&hasta=${detalle.fechaOperativa}`}>Preparar reporte</Link>}
          </div>
          <h3>Servicios asignados</h3>
          <ul className="ct-servicios-colectiva">{detalle.servicios.map(s => <li key={s.jornadaId} data-servicio={s.jornadaId} data-vigente={s.vigente}>
            <div className="ct-servicio-cabecera"><strong>{s.placa ?? 'Sin vehículo asignado'}</strong>
              <span className="ct-suave ct-mono">{horaBolivia(s.inicioProgramado).slice(0, 5)}{s.finProgramado ? `–${horaBolivia(s.finProgramado).slice(0, 5)}` : ''}</span>
              {!s.vigente && <span className="ct-chip neutro">Sustituido</span>}
              {s.ejecucion && <span className={`ct-chip ${EJECUCION[s.ejecucion].clase}`}>{EJECUCION[s.ejecucion].texto}</span>}</div>
            <span>{s.nombreRuta} · {s.codigoRuta} v{s.numeroVersion}</span>
            <span className="ct-suave">Responsable: {s.responsable ?? '—'} · {s.empresa}</span>
            <span className="ct-suave">GPS: {s.muestrasGps == null ? 'sin acceso' : `${s.muestrasGps} muestras`}{s.incidencias != null ? ` · Incidencias: ${s.incidencias}` : ''}
              {s.inicioRegistrado ? ` · Registrado ${horaBolivia(s.inicioRegistrado).slice(0, 5)}${s.finRegistrado ? `–${horaBolivia(s.finRegistrado).slice(0, 5)}` : ''}` : ''}</span>
            <span className="ct-acciones-contexto">
              {puede('/fiscalizacion') && <Link to={`/fiscalizacion?jornada=${encodeURIComponent(s.jornadaId)}`}>Expediente</Link>}
              {puede('/trayectorias') && <Link to={`/trayectorias?jornada=${encodeURIComponent(s.jornadaId)}`}>Trayectoria</Link>}
              {puede('/correctivas') && <Link to={`/correctivas?jornada=${encodeURIComponent(s.jornadaId)}`}>Incidencias</Link>}
            </span>
          </li>)}</ul>
          <p className="ct-suave">Cada servicio conserva su identidad, asignación histórica y evidencia propias. La fiscalización es una decisión municipal humana.</p>
        </>}
      </PanelDetalle>}
    </div>
    {asistente && <AsistenteColectiva alCerrar={() => setAsistente(false)} creada={d => { setAsistente(false); setAviso(`Jornada colectiva ${d.codigo} registrada con ${d.servicios.length} servicios.`); setRevision(n => n + 1); setSeleccion(d.id); }} />}
  </section>;
}

interface Borrador { clave: number; periodo: string; ruta: string; version: string; inicio: string; fin: string; vehiculo: string; persona: string }
type Recursos = { vehiculos: VinculoVehiculoEmpresa[]; personas: VinculoPersonaEmpresa[] };

/** Asistente de tres pasos: datos generales → servicios (agregar, editar, quitar) → revisión y confirmación. Nada se registra hasta confirmar. */
function AsistenteColectiva({ alCerrar, creada }: { alCerrar: () => void; creada: (d: DetalleColectiva) => void }) {
  const [paso, setPaso] = useState(1), [ocupado, setOcupado] = useState(false), [error, setError] = useState('');
  const [codigo, setCodigo] = useState(''), [nombre, setNombre] = useState(''), [fecha, setFecha] = useState(sumarDias(hoy(), 1));
  const [inicioGeneral, setInicioGeneral] = useState('06:00'), [finGeneral, setFinGeneral] = useState('12:00'), [observaciones, setObservaciones] = useState('');
  const [editando, setEditando] = useState(1), [servicios, setServicios] = useState<Borrador[]>([]), [siguiente, setSiguiente] = useState(1);
  const [periodos, setPeriodos] = useState<PeriodoOpcion[]>([]), [rutas, setRutas] = useState<Ruta[]>([]), [maestros, setMaestros] = useState<Vehiculo[]>([]);
  const [versiones, setVersiones] = useState<Record<string, RutaVersion[]>>({}), [recursos, setRecursos] = useState<Record<string, Recursos>>({});
  useEffect(() => {
    const a = new AbortController();
    Promise.all([apiJornadas.periodos(a.signal), apiRutas.listar(a.signal), apiVehiculos.listar(a.signal)])
      .then(([p, r, v]) => { if (!a.signal.aborted) { setPeriodos(p.filter(x => x.activo && x.empresaActiva)); setRutas(r.filter(x => x.activo)); setMaestros(v); } })
      .catch(e => { if (!a.signal.aborted) setError(e instanceof Error ? e.message : 'No se pudieron cargar periodos, rutas y vehículos.'); });
    return () => a.abort();
  }, []);
  const empresaDe = (periodo: string) => periodos.find(p => p.id === periodo)?.empresaOperadoraId ?? '';
  // Carga perezosa de versiones por ruta y de recursos por empresa (catálogos existentes, sin duplicarlos).
  useEffect(() => {
    for (const s of servicios) {
      if (s.ruta && !versiones[s.ruta]) apiRutas.versiones(s.ruta).then(v => setVersiones(x => ({ ...x, [s.ruta]: v }))).catch(() => setError('No se pudieron cargar las opciones del servicio. Cambie la selección para reintentar.'));
      const e = empresaDe(s.periodo);
      if (e && !recursos[e]) Promise.all([apiVehiculos.vinculos(e), apiRegistroOperativo.personal(e)])
        .then(([vehiculos, personas]) => setRecursos(x => ({ ...x, [e]: { vehiculos, personas } }))).catch(() => setError('No se pudieron cargar las opciones del servicio. Cambie la selección para reintentar.'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [servicios, periodos]);
  const cambiar = (clave: number, c: Partial<Borrador>) => setServicios(xs => xs.map(s => s.clave === clave ? { ...s, ...c } : s));
  const agregar = () => { const previo = servicios.at(-1); setServicios(xs => [...xs, { clave: siguiente, periodo: previo?.periodo ?? '', ruta: '', version: '', inicio: previo?.inicio ?? inicioGeneral, fin: previo?.fin ?? finGeneral, vehiculo: '', persona: '' }]); setEditando(siguiente); setSiguiente(n => n + 1); };
  const general = !!codigo.trim() && !!nombre.trim() && !!fecha && inicioGeneral < finGeneral;
  const incompleto = (s: Borrador) => !s.periodo || !s.ruta || !s.version || !s.inicio || !s.fin || !s.vehiculo || !s.persona || s.inicio >= s.fin || s.inicio < inicioGeneral || s.fin > finGeneral;
  const placa = (vinculo: string, e: string) => maestros.find(m => m.id === recursos[e]?.vehiculos.find(v => v.id === vinculo)?.vehiculoId)?.placa ?? '—';
  const persona = (vinculo: string, e: string) => { const p = recursos[e]?.personas.find(x => x.id === vinculo)?.persona; return p ? [p.nombres, p.apellidoPaterno].filter(Boolean).join(' ') : '—'; };
  // Conflictos visibles antes de enviar (el servidor vuelve a validar contra todas las asignaciones existentes).
  const conflictos = useMemo(() => {
    const salida: string[] = [];
    servicios.forEach((a, i) => servicios.slice(i + 1).forEach((b, k) => {
      const solapa = a.inicio < b.fin && b.inicio < a.fin;
      if (solapa && a.vehiculo && a.vehiculo === b.vehiculo) salida.push(`Servicios ${i + 1} y ${i + k + 2}: mismo vehículo en horarios superpuestos.`);
      if (solapa && a.persona && a.persona === b.persona) salida.push(`Servicios ${i + 1} y ${i + k + 2}: misma persona responsable en horarios superpuestos.`);
    }));
    return salida;
  }, [servicios]);
  async function confirmar() {
    setOcupado(true); setError('');
    try {
      const plan = { codigo: codigo.trim(), nombre: nombre.trim(), fechaOperativa: fecha, inicioGeneral: instanteBolivia(fecha, inicioGeneral), finGeneral: instanteBolivia(fecha, finGeneral),
        observaciones: observaciones.trim() || null, servicios: servicios.map<ServicioPlan>(s => ({ periodoServicioId: s.periodo, rutaVersionId: s.version,
          inicioProgramado: instanteBolivia(fecha, s.inicio), finProgramado: instanteBolivia(fecha, s.fin), vinculoVehiculoEmpresaId: s.vehiculo, vinculoPersonaEmpresaId: s.persona })) };
      creada(await apiJornadasColectivas.crear(plan));
    } catch (e) { setError(e instanceof Error ? e.message : 'La jornada no se registró. Revise los servicios.'); }
    finally { setOcupado(false); }
  }
  const pie = <>
    {paso > 1 && <button type="button" className="boton boton-secundario" disabled={ocupado} onClick={() => setPaso(paso - 1)}>Anterior</button>}
    <span className="separador" />
    {paso === 1 && <button type="button" className="boton boton-primario" disabled={!general} onClick={() => { if (!servicios.length) agregar(); setPaso(2); }}>Continuar con los servicios</button>}
    {paso === 2 && <button type="button" className="boton boton-primario" disabled={!servicios.length || servicios.some(incompleto) || conflictos.length > 0} onClick={() => setPaso(3)}>Revisar jornada</button>}
    {paso === 3 && <button type="button" className="boton boton-primario" disabled={ocupado} aria-busy={ocupado} onClick={() => void confirmar()}>{ocupado ? 'Registrando…' : 'Confirmar jornada colectiva'}</button>}
  </>;
  return <PanelLateral titulo="Nueva jornada colectiva" ancho="amplio" ocupado={ocupado} alCerrar={alCerrar} pie={pie}
    subtitulo={<ol className="ct-pasos" aria-label="Pasos">{['Datos generales', 'Servicios', 'Revisión'].map((t, i) => <li key={t} aria-current={paso === i + 1 ? 'step' : undefined}>{i + 1}. {t}</li>)}</ol>}>
    {error && <p role="alert" className="aviso aviso-error">{error}</p>}
    {paso === 1 && <div className="ct-formulario-colectiva" role="group" aria-label="Datos generales">
      <label>Código operativo<input value={codigo} maxLength={64} required placeholder="p. ej. JOR-2026-06-10-M" onChange={e => setCodigo(e.target.value)} /></label>
      <label>Nombre<input value={nombre} maxLength={200} required placeholder="p. ej. Turno mañana" onChange={e => setNombre(e.target.value)} /></label>
      <label>Fecha operativa<input type="date" value={fecha} required onChange={e => setFecha(e.target.value)} /></label>
      <div className="ct-fila-campos"><label>Inicio general (Bolivia)<input type="time" value={inicioGeneral} required onChange={e => setInicioGeneral(e.target.value)} /></label>
        <label>Fin general (Bolivia)<input type="time" value={finGeneral} required onChange={e => setFinGeneral(e.target.value)} /></label></div>
      {inicioGeneral >= finGeneral && <p className="ct-error-campo">El fin general debe ser posterior al inicio (misma fecha).</p>}
      <label>Observaciones (opcional)<textarea rows={2} maxLength={2000} value={observaciones} onChange={e => setObservaciones(e.target.value)} /></label>
      <p className="ct-suave">Una jornada colectiva coordina varios servicios; no fija una cantidad institucional de vehículos.</p>
    </div>}
    {paso === 2 && <div className="ct-servicios-borrador">
      {servicios.map((s, i) => { const e = empresaDe(s.periodo), r = recursos[e];
        const vigentes = (versiones[s.ruta] ?? []).filter(v => versionAplicable(instanteBolivia(fecha, s.inicio || '00:00'), v.vigenteDesde, v.vigenteHasta));
        const vehiculos = (r?.vehiculos ?? []).filter(v => v.activo && cubreFecha(fecha, v.fechaInicio, v.fechaFin) && maestros.some(m => m.id === v.vehiculoId && m.activo));
        const personas = (r?.personas ?? []).filter(p => p.activo && p.persona.activo && cubreFecha(fecha, p.fechaInicio, p.fechaFin));
        return <details key={s.clave} className="ct-servicio-editor" open={editando === s.clave}><summary onClick={ev => { ev.preventDefault(); setEditando(editando === s.clave ? 0 : s.clave); }}>Servicio {i + 1} · {placa(s.vehiculo, e)} · {s.inicio}–{s.fin}<span>{incompleto(s) ? 'Por completar' : 'Listo para revisar'}</span></summary><fieldset className="ct-servicio-borrador" aria-label={`Servicio ${i + 1}`}>
          <legend>Servicio {i + 1}</legend>
          <button type="button" className="boton-icono ct-quitar-servicio" aria-label={`Quitar servicio ${i + 1}`} onClick={() => { const restantes = servicios.filter(x => x.clave !== s.clave); setServicios(restantes); setEditando(restantes[Math.min(i, restantes.length - 1)]?.clave ?? 0); }}><Icono nombre="cerrar" /></button>
          <label>Periodo de servicio<select value={s.periodo} onChange={ev => cambiar(s.clave, { periodo: ev.target.value, vehiculo: '', persona: '' })}><option value="">Seleccione</option>
            {periodos.filter(p => cubreFecha(fecha, p.fechaInicio, p.fechaFin)).map(p => <option key={p.id} value={p.id}>{p.razonSocial} · {periodoBolivia(p.fechaInicio, p.fechaFin)}</option>)}</select></label>
          <SeleccionBuscable etiqueta={`Ruta del servicio ${i + 1}`} valor={s.ruta} cambiar={id => cambiar(s.clave, { ruta: id, version: '' })} opciones={rutas.map(x => ({ id: x.id, nombre: x.nombre, detalle: x.codigo }))} />
          <label>Versión histórica<select value={s.version} disabled={!s.ruta} onChange={ev => cambiar(s.clave, { version: ev.target.value })}><option value="">{s.ruta && !vigentes.length ? 'Sin versión vigente en el horario' : 'Seleccione'}</option>
            {vigentes.map(v => <option key={v.id} value={v.id}>Versión {v.numeroVersion} · desde {fechaBolivia(v.vigenteDesde)}</option>)}</select></label>
          <div className="ct-fila-campos"><label>Inicio<input type="time" value={s.inicio} onChange={ev => cambiar(s.clave, { inicio: ev.target.value })} /></label>
            <label>Fin<input type="time" value={s.fin} onChange={ev => cambiar(s.clave, { fin: ev.target.value })} /></label></div>
          {(s.inicio < inicioGeneral || s.fin > finGeneral || s.inicio >= s.fin) && <p className="ct-error-campo">El horario debe estar dentro de {inicioGeneral}–{finGeneral} y terminar después de iniciar.</p>}
          <SeleccionBuscable etiqueta={`Vehículo del servicio ${i + 1}`} valor={s.vehiculo} disabled={!e} cambiar={id => cambiar(s.clave, {vehiculo:id})}
            opciones={vehiculos.map(v => ({id:v.id,nombre:maestros.find(m => m.id === v.vehiculoId)?.placa ?? 'Vehículo',detalle:'Recurso de la empresa seleccionada'}))} />
          <SeleccionBuscable etiqueta={`Responsable del servicio ${i + 1}`} valor={s.persona} disabled={!e} cambiar={id => cambiar(s.clave, {persona:id})} opciones={personas.map(p => ({id:p.id,nombre:[p.persona.nombres,p.persona.apellidoPaterno].filter(Boolean).join(' '),detalle:p.funcionesOperativas.map(f=>f.nombre).join(', ')}))} />
        </fieldset></details>; })}
      {conflictos.map(c => <p key={c} role="alert" className="ct-error-campo">{c}</p>)}
      <button type="button" className="boton boton-secundario" onClick={agregar}><Icono nombre="agregar" tamano={18} />Agregar servicio</button>
      <p className="ct-suave">{servicios.length} {servicios.length === 1 ? 'servicio' : 'servicios'} · {new Set(servicios.map(s => s.vehiculo).filter(Boolean)).size} vehículos distintos</p>
    </div>}
    {paso === 3 && <div aria-label="Revisión de la jornada colectiva" role="group">
      <dl className="ct-datos">
        <div><dt>Código</dt><dd>{codigo}</dd></div><div><dt>Nombre</dt><dd>{nombre}</dd></div>
        <div><dt>Fecha</dt><dd>{fechaBolivia(fecha + 'T12:00:00Z')}</dd></div><div><dt>Horario general</dt><dd>{inicioGeneral}–{finGeneral}</dd></div>
      </dl>
      <div className="ct-tabla-contenedor"><table className="ct-tabla-compacta ct-tabla-evidencia" aria-label="Servicios a registrar"><thead><tr><th>#</th><th>Empresa y período</th><th>Horario</th><th>Ruta</th><th>Vehículo</th><th>Responsable</th></tr></thead>
        <tbody>{servicios.map((s, i) => { const e = empresaDe(s.periodo), p = periodos.find(p => p.id === s.periodo); return <tr key={s.clave}><td data-etiqueta="Servicio">{i + 1}</td><td data-etiqueta="Empresa y período">{p?.razonSocial}{p && <span className="ct-suave"> · {periodoBolivia(p.fechaInicio, p.fechaFin)}</span>}</td><td data-etiqueta="Horario" className="ct-mono">{s.inicio}–{s.fin}</td>
          <td data-etiqueta="Ruta">{rutas.find(x => x.id === s.ruta)?.nombre} · v{versiones[s.ruta]?.find(v => v.id === s.version)?.numeroVersion}</td><td data-etiqueta="Vehículo">{placa(s.vehiculo, e)}</td><td data-etiqueta="Responsable">{persona(s.persona, e)}</td></tr>; })}</tbody></table></div>
      <p className="ct-suave">Al confirmar se registran la jornada y todos sus servicios en una sola operación; si uno no es válido, no se registra ninguno.</p>
    </div>}
  </PanelLateral>;
}

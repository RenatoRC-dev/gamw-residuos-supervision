import { SeleccionBuscable } from '../../../../shared/ui/SeleccionBuscable';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiJornadas as api, type DetalleJornada, type AsignacionJornada, type PeriodoOpcion } from '../api/jornadas';
import { fechaBolivia, fechaHoraBolivia, horaBolivia, periodoBolivia } from '../../../../shared/ui/fecha';
import { PanelLateral } from '../../../../shared/ui/PanelLateral';
import { PanelDetalle } from '../../../../shared/ui/PanelDetalle';
import { Icono } from '../../../../shared/ui/Icono';
import { JornadasColectivas } from '../componentes/JornadasColectivas';
import { apiRutas, type Ruta, type RutaVersion } from '../../rutas/api/rutas';
import { apiRegistroOperativo, type VinculoPersonaEmpresa } from '../../../administracion/registro-operativo/api/registroOperativo';
import { apiVehiculos, type Vehiculo, type VinculoVehiculoEmpresa } from '../../../administracion/registro-operativo/api/vehiculos';
import { cubreFecha, versionAplicable } from '../modelo/vigencia';
import './jornadas.css';
import { ResumenEjecucion } from '../../../ejecucion/jornadas/componentes/ResumenEjecucion';
import { useCapacidades } from '../../../../app/capacidades';
import { EncabezadoPagina } from '../../../../shared/ui/Institucional';

export function PaginaJornadas() {
  const { efectivas, accesos } = useCapacidades();
  const puedeProgramar = efectivas?.municipales?.includes('JORNADAS_PROGRAMAR') === true;
  const puedeAsignar = efectivas?.municipales?.includes('JORNADAS_ASIGNAR') === true;
  const [periodos, setPeriodos] = useState<PeriodoOpcion[]>([]);
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [jornadas, setJornadas] = useState<DetalleJornada[]>([]);
  const [busqueda, setBusqueda] = useSearchParams();
  const filtroDesde = busqueda.get('desde') ?? '', filtroHasta = busqueda.get('hasta') ?? '';
  const diaServicio = (iso: string) => new Date(Date.parse(iso) - 4 * 3600000).toISOString().slice(0, 10);
  const visibles = jornadas.filter(d => (!filtroDesde || diaServicio(d.jornada.inicioProgramado) >= filtroDesde) && (!filtroHasta || diaServicio(d.jornada.inicioProgramado) <= filtroHasta));
  const [versiones, setVersiones] = useState<RutaVersion[]>([]);
  const [seleccionada, setSeleccionada] = useState<DetalleJornada | null>(null);
  const [historial, setHistorial] = useState<AsignacionJornada[]>([]);
  const [vinculosVehiculos, setVinculosVehiculos] = useState<VinculoVehiculoEmpresa[]>([]);
  const [personal, setPersonal] = useState<VinculoPersonaEmpresa[]>([]);
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [periodoId, setPeriodoId] = useState('');
  const [rutaId, setRutaId] = useState('');
  const [versionId, setVersionId] = useState('');
  const [inicio, setInicio] = useState('');
  const [fin, setFin] = useState('');
  const [motivoReprogramacion, setMotivoReprogramacion] = useState('');
  const [reprogramando, setReprogramando] = useState<DetalleJornada | null>(null);
  const [reasignando, setReasignando] = useState(false);
  const [vinculoVehiculoId, setVinculoVehiculoId] = useState('');
  const [vinculoPersonaId, setVinculoPersonaId] = useState('');
  const [motivoCambio, setMotivoCambio] = useState('');
  const [ocupado, setOcupado] = useState(true);
  const [cargandoVersiones, setCargandoVersiones] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [formulario, setFormulario] = useState(false), [buscar, setBuscar] = useState(''), [estadoFiltro, setEstadoFiltro] = useState('');
  const [tamano, setTamano] = useState(25), [paginaActual, setPaginaActual] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    Promise.all([puedeProgramar ? api.periodos(abort.signal) : Promise.resolve([]), puedeProgramar ? apiRutas.listar(abort.signal) : Promise.resolve([]), api.listar(abort.signal)])
      .then(([p, r, j]) => { if (!abort.signal.aborted) { setPeriodos(p); setRutas(r); setJornadas(j); } })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : 'No se pudo cargar la planificación.'); })
      .finally(() => { if (!abort.signal.aborted) setOcupado(false); });
    return () => abort.abort();
  }, [puedeProgramar]);

  useEffect(() => {
    const abort = new AbortController();
    setVersiones([]);
    if (!rutaId) { setCargandoVersiones(false); return () => abort.abort(); }
    setCargandoVersiones(true);
    apiRutas.versiones(rutaId).then(v => { if (!abort.signal.aborted) setVersiones(v); })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : 'No se pudieron consultar versiones.'); })
      .finally(() => { if (!abort.signal.aborted) setCargandoVersiones(false); });
    return () => abort.abort();
  }, [rutaId]);

  async function cargarDetalle(id: string) {
    const d = await api.obtener(id);
    const [h, v, p, maestros] = await Promise.all([api.historial(id), puedeAsignar ? apiVehiculos.vinculos(d.empresaOperadora.id) : Promise.resolve([]),
      puedeAsignar ? apiRegistroOperativo.personal(d.empresaOperadora.id) : Promise.resolve([]), puedeAsignar ? apiVehiculos.listar() : Promise.resolve([])]);
    setSeleccionada(d); setHistorial(h); setVinculosVehiculos(v); setPersonal(p); setVehiculos(maestros);
    setReasignando(false); setVinculoVehiculoId(''); setVinculoPersonaId(''); setMotivoCambio('');
  }
  async function ejecutar(accion: () => Promise<void>) {
    setOcupado(true); setError(''); setMensaje('');
    try { await accion(); setMensaje('Planificación guardada y recuperada del servidor.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo completar la planificación.'); }
    finally { setOcupado(false); }
  }
  function nueva() {
    setReprogramando(null); setPeriodoId(''); setRutaId(''); setVersionId(''); setInicio(''); setFin(''); setMotivoReprogramacion('');
  }
  function programar(event: FormEvent) {
    event.preventDefault();
    if (!periodoId || !rutaId || !versionId) { setError('Seleccione el período, la ruta y su versión válida.'); return; }
    void ejecutar(async () => {
      const datos = { periodoServicioId: periodoId, rutaVersionId: versionId, inicioProgramado: new Date(inicio).toISOString(),
        finProgramado: fin ? new Date(fin).toISOString() : null };
      const creada = reprogramando ? await api.reprogramar(reprogramando.jornada.id, datos, motivoReprogramacion) : await api.crear(datos);
      setJornadas(await api.listar()); await cargarDetalle(creada.jornada.id); nueva(); setFormulario(false);
    });
  }
  function asignar(event: FormEvent) {
    event.preventDefault();
    if (!vinculoVehiculoId || !vinculoPersonaId) { setError('Seleccione un vehículo y una persona responsable habilitados.'); return; }
    if (!seleccionada) return;
    void ejecutar(async () => {
      const recursos = { vinculoVehiculoEmpresaId: vinculoVehiculoId, vinculoPersonaEmpresaId: vinculoPersonaId };
      if (reasignando) await api.reasignar(seleccionada.jornada.id, recursos, motivoCambio);
      else await api.asignar(seleccionada.jornada.id, recursos);
      setJornadas(await api.listar()); await cargarDetalle(seleccionada.jornada.id);
    });
  }
  const periodo = periodos.find(p => p.id === periodoId);
  const disponibles = versiones.filter(v => !inicio || versionAplicable(new Date(inicio).toISOString(), v.vigenteDesde, v.vigenteHasta));
  const fecha = seleccionada?.fechaServicio ?? '';
  const vehiculosValidos = vinculosVehiculos.filter(v => v.activo && cubreFecha(fecha, v.fechaInicio, v.fechaFin)
    && vehiculos.some(m => m.id === v.vehiculoId && m.activo));
  const personasValidas = personal.filter(p => p.activo && p.persona.activo && cubreFecha(fecha, p.fechaInicio, p.fechaFin));
  const vigente = seleccionada?.jornada.vigente;
  const texto = (d: DetalleJornada) => `${d.rutaVersion.nombreRuta} ${d.empresaOperadora.razonSocial} ${d.asignacionActual?.vehiculo.placa ?? ''} ${d.asignacionActual?.responsable.nombres ?? ''}`.toLowerCase();
  const encontradas = visibles.filter(d => (!estadoFiltro || (estadoFiltro === 'vigente') === d.jornada.vigente) && (!buscar.trim() || texto(d).includes(buscar.trim().toLowerCase())))
    .sort((a, b) => b.jornada.inicioProgramado.localeCompare(a.jornada.inicioProgramado));
  const paginas = Math.max(1, Math.ceil(encontradas.length / tamano)), pagina = Math.min(paginaActual, paginas - 1);
  const filas = encontradas.slice(pagina * tamano, pagina * tamano + tamano);
  const fijarRango = (clave: 'desde' | 'hasta', valor: string) => setBusqueda(p => { const n = new URLSearchParams(p); if (valor) n.set(clave, valor); else n.delete(clave); return n; });
  const abrir = (id: string) => void ejecutar(() => cargarDetalle(id));
  const vista = busqueda.get('vista') === 'servicios' ? 'servicios' : 'colectivas';
  const cambiarVista = (v: string) => setBusqueda(p => { const n = new URLSearchParams(p); if (v === 'servicios') n.set('vista', v); else n.delete('vista'); return n; });
  const navegacionVista = <nav className="ct-segmentado ct-vistas" aria-label="Vista de planificación">
    <button type="button" aria-pressed={vista === 'colectivas'} aria-selected={vista === 'colectivas'} onClick={() => cambiarVista('colectivas')}>Jornadas colectivas</button>
    <button type="button" aria-pressed={vista === 'servicios'} aria-selected={vista === 'servicios'} onClick={() => cambiarVista('servicios')}>Servicios individuales</button>
  </nav>;
  if (vista === 'colectivas') return <main className="jornadas">
    <EncabezadoPagina seccion="Planificación" titulo="Planificación de jornadas" descripcion="Cada jornada coordina varios servicios con ruta, vehículo y responsable. La planificación no acredita ejecución ni recolección." />
    {navegacionVista}
    <JornadasColectivas desde={filtroDesde} hasta={filtroHasta} cambiarRango={(d, h) => setBusqueda(p => { const n = new URLSearchParams(p); if (d !== null) { if (d) n.set('desde', d); else n.delete('desde'); } if (h !== null) { if (h) n.set('hasta', h); else n.delete('hasta'); } return n; })} />
  </main>;
  return <main className="jornadas">
    <EncabezadoPagina seccion="Planificación" titulo="Planificación de jornadas" descripcion="Servicios individuales: ruta, vehículo y responsable. Incluye los servicios anteriores a la planificación colectiva."
      acciones={puedeProgramar ? <button type="button" className="boton boton-primario" onClick={() => { nueva(); setError(''); setFormulario(true); }}><Icono nombre="agregar" tamano={18} />Nuevo servicio individual</button> : undefined} />
    {navegacionVista}
    {error && !formulario && <p role="alert">{error}</p>}
    {(ocupado || mensaje) && <p role="status" className="ct-suave">{ocupado ? 'Consultando planificación…' : mensaje}</p>}
    <fieldset disabled={ocupado} className="ct-sin-marco"><legend className="visualmente-oculto">Programación y recursos</legend>
      {puedeProgramar && formulario && <PanelLateral titulo={reprogramando ? 'Nueva jornada por reprogramación' : 'Nuevo servicio individual'} subtitulo="Período, ruta y versión vigentes en la fecha programada." alCerrar={() => setFormulario(false)} ocupado={ocupado}>
      <form aria-label="Programación de jornada" onSubmit={programar}>
        {error && <p role="alert">{error}</p>}
        {reprogramando && <p>Se conservará la jornada del {reprogramando.jornada.inicioProgramado} y se creará otra sin copiar recursos.</p>}
        <label>Periodo de servicio<select aria-label="Periodo de servicio" required value={periodoId} onChange={e => setPeriodoId(e.target.value)}>
          <option value="">Seleccione un periodo</option>{periodos.map(p => <option key={p.id} value={p.id} disabled={!p.activo || !p.empresaActiva}>
            {p.razonSocial} · {periodoBolivia(p.fechaInicio, p.fechaFin)}{p.activo && p.empresaActiva ? '' : ' · Inactivo'}
          </option>)}
        </select></label>
        <p>Empresa del periodo: <output aria-label="Empresa del periodo">{periodo?.razonSocial ?? 'Seleccione un periodo'}</output></p>
        <SeleccionBuscable etiqueta="Ruta de referencia" valor={rutaId} cambiar={id=>{setRutaId(id);setVersionId('');}} opciones={rutas.map(r=>({id:r.id,nombre:r.nombre,detalle:r.codigo}))} />
        <label>Inicio programado<input type="datetime-local" step="1" required value={inicio} onChange={e => { setInicio(e.target.value); setVersionId(''); }} /></label>
        <label>Fin programado<input type="datetime-local" step="1" value={fin} onChange={e => setFin(e.target.value)} /></label>
        <label>Versión de ruta<select aria-label="Versión de ruta" required disabled={cargandoVersiones} value={versionId} onChange={e => setVersionId(e.target.value)}>
          <option value="">Seleccione una versión válida</option>{disponibles.map(v => <option key={v.id} value={v.id}>Versión {v.numeroVersion} · desde {fechaBolivia(v.vigenteDesde)}{v.vigenteHasta ? ` hasta ${fechaBolivia(v.vigenteHasta)}` : ' · abierta'}</option>)}
        </select></label>
        {reprogramando && <label>Motivo de reprogramación<input required value={motivoReprogramacion} onChange={e => setMotivoReprogramacion(e.target.value)} /></label>}
        <button type="submit" disabled={cargandoVersiones}>{reprogramando ? 'Confirmar reprogramación' : 'Programar jornada'}</button>
        {reprogramando && <button type="button" onClick={nueva}>Cancelar reprogramación</button>}
      </form></PanelLateral>}
      <form className="ct-herramientas" role="search" aria-label="Filtros de jornadas" onSubmit={e => e.preventDefault()}>
        <label className="ct-herramientas-busqueda">Buscar<input type="search" placeholder="Ruta, empresa, placa o responsable" value={buscar} onChange={e => { setBuscar(e.target.value); setPaginaActual(0); }} /></label>
        {/* El rango que llega desde el panel se aplica y se muestra; nunca se descarta en silencio. */}
        <label>Desde<input type="date" value={filtroDesde} onChange={e => { fijarRango('desde', e.target.value); setPaginaActual(0); }} /></label>
        <label>Hasta<input type="date" value={filtroHasta} onChange={e => { fijarRango('hasta', e.target.value); setPaginaActual(0); }} /></label>
        <label>Vigencia<select value={estadoFiltro} onChange={e => { setEstadoFiltro(e.target.value); setPaginaActual(0); }}><option value="">Todas</option><option value="vigente">Vigentes</option><option value="sustituida">Sustituidas</option></select></label>
        {(filtroDesde || filtroHasta) && <p role="status" className="ct-chip">Fecha de servicio {fechaBolivia(filtroDesde)} – {fechaBolivia(filtroHasta)} · {visibles.length} de {jornadas.length} jornadas
          <button type="button" className="boton-enlace" onClick={() => setBusqueda(p => { const n = new URLSearchParams(p); n.delete('desde'); n.delete('hasta'); return n; })}>Quitar filtro</button></p>}
        <span className="ct-herramientas-resumen">{encontradas.length} {encontradas.length === 1 ? 'jornada' : 'jornadas'}</span>
      </form>
      <div className="ct-maestro" data-detalle={seleccionada ? 'abierto' : undefined}>
      <section aria-label="Jornadas registradas">
      <div className="ct-tabla-contenedor"><table className="ct-tabla-compacta ct-tabla-evidencia"><thead><tr><th scope="col">Programación</th><th scope="col">Ruta y versión</th><th scope="col">Empresa y periodo</th><th scope="col">Vehículo y responsable</th><th scope="col">Vigencia</th><th scope="col"><span className="visualmente-oculto">Acción</span></th></tr></thead>
        <tbody>{filas.map(d => <tr key={d.jornada.id} data-fila="" aria-selected={seleccionada?.jornada.id === d.jornada.id} onClick={e => { if (!(e.target as HTMLElement).closest('button')) abrir(d.jornada.id); }}>
          <td data-etiqueta="Programación" className="ct-celda-principal"><strong>{fechaBolivia(d.jornada.inicioProgramado)}</strong><span className="ct-suave ct-mono">{horaBolivia(d.jornada.inicioProgramado)}{d.jornada.finProgramado ? ` – ${horaBolivia(d.jornada.finProgramado)}` : ' · sin fin programado'}</span></td>
          <td data-etiqueta="Ruta y versión">{d.rutaVersion.nombreRuta}<br /><span className="ct-suave">Versión {d.rutaVersion.numeroVersion}</span></td>
          <td data-etiqueta="Empresa y periodo">{d.empresaOperadora.razonSocial}<br /><span className="ct-suave">{periodoBolivia(d.periodoServicio.fechaInicio, d.periodoServicio.fechaFin)}</span></td>
          <td data-etiqueta="Vehículo y responsable">{d.asignacionActual ? <><strong>{d.asignacionActual.vehiculo.placa}</strong><br /><span className="ct-suave">{d.asignacionActual.responsable.nombres}</span></> : <span className="ct-chip aviso">Sin asignación</span>}</td>
          <td data-etiqueta="Vigencia">{d.jornada.vigente ? <span className="ct-chip ok">Vigente</span> : <span className="ct-chip neutro">Sustituida por reprogramación</span>}</td>
          <td><button type="button" className="boton-tabla" onClick={() => abrir(d.jornada.id)}>Consultar jornada</button></td>
        </tr>)}</tbody></table></div>
      {!encontradas.length && <p className="ct-suave">No hay jornadas registradas para este filtro.</p>}
      {encontradas.length > 25 && <div className="ct-paginacion">
        <label className="ct-casilla">Filas por página<select value={tamano} onChange={e => { setTamano(Number(e.target.value)); setPaginaActual(0); }}>{[25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
        <span className="ct-suave">Página {pagina + 1} de {paginas}</span>
        <span><button type="button" disabled={!pagina} onClick={() => setPaginaActual(pagina - 1)}>Anterior</button> <button type="button" disabled={pagina + 1 >= paginas} onClick={() => setPaginaActual(pagina + 1)}>Siguiente</button></span>
      </div>}
      </section>
      {seleccionada && <PanelDetalle etiqueta="Detalle de jornada" antetitulo="Jornada seleccionada" clave={seleccionada.jornada.id} alCerrar={() => setSeleccionada(null)}
        titulo={`${seleccionada.rutaVersion.nombreRuta} · v${seleccionada.rutaVersion.numeroVersion}`}
        subtitulo={`${fechaHoraBolivia(seleccionada.jornada.inicioProgramado)}${seleccionada.jornada.finProgramado ? ` – ${horaBolivia(seleccionada.jornada.finProgramado)}` : ''}`}>
        <p>Inicio: {fechaHoraBolivia(seleccionada.jornada.inicioProgramado)} · Empresa: {seleccionada.empresaOperadora.razonSocial}</p>
        <p>{vigente ? <span className="ct-chip ok">Programación vigente</span> : <span className="ct-chip neutro">Programación histórica sustituida</span>}</p>
        {seleccionada.jornada.motivoReprogramacion && <p>Motivo de reprogramación: {seleccionada.jornada.motivoReprogramacion}</p>}
        <div className="ct-acciones-detalle">
        {seleccionada.jornada.jornadaAntecedenteId && <button type="button" onClick={() => void ejecutar(() => cargarDetalle(seleccionada.jornada.jornadaAntecedenteId!))}>Consultar antecedente</button>}
        {jornadas.filter(d => d.jornada.jornadaAntecedenteId === seleccionada.jornada.id).map(d => <button type="button" key={d.jornada.id} onClick={() => void ejecutar(() => cargarDetalle(d.jornada.id))}>Consultar sucesora</button>)}
        {vigente && accesos['/empresa/jornadas']==='permitido' && <Link to="/empresa/jornadas">Reprogramar desde el espacio de empresa</Link>}
        </div>
        <h3>Asignación actual</h3>
        <p>{seleccionada.asignacionActual ? `${seleccionada.asignacionActual.vehiculo.placa} · ${seleccionada.asignacionActual.responsable.nombres}` : 'Sin asignación de recursos'}</p>
        {puedeAsignar && vigente && seleccionada.asignacionActual && !reasignando && <button onClick={() => { setReasignando(true); setMensaje(''); }}>Reasignar recursos</button>}
        {puedeAsignar && vigente && (!seleccionada.asignacionActual || reasignando) && <form aria-label="Asignación de recursos" onSubmit={asignar}>
          <label>Vínculo de vehículo<select aria-label="Vínculo de vehículo" required value={vinculoVehiculoId} onChange={e => setVinculoVehiculoId(e.target.value)}>
            <option value="">Seleccione un vínculo válido</option>{vehiculosValidos.map(v => <option key={v.id} value={v.id}>{vehiculos.find(m => m.id === v.vehiculoId)?.placa} · desde {fechaBolivia(v.fechaInicio)}</option>)}
          </select></label>
          <SeleccionBuscable etiqueta="Responsable de la jornada" valor={vinculoPersonaId} cambiar={setVinculoPersonaId} opciones={personasValidas.map(p=>({id:p.id,nombre:[p.persona.nombres,p.persona.apellidoPaterno,p.persona.apellidoMaterno].filter(Boolean).join(' '),detalle:p.funcionesOperativas.map(f=>f.nombre).join(', ')}))} />
          {reasignando && <label>Motivo de reasignación<input required value={motivoCambio} onChange={e => setMotivoCambio(e.target.value)} /></label>}
          <button type="submit">{reasignando ? 'Confirmar reasignación' : 'Asignar recursos'}</button>
          {reasignando && <button type="button" onClick={() => setReasignando(false)}>Cancelar reasignación</button>}
        </form>}
        <h3>Historial administrativo de asignaciones</h3>
        <ul className="ct-historial-asignaciones">{historial.map(a => <li key={a.id}>{a.vehiculo.placa} · {a.responsable.nombres} · {fechaHoraBolivia(a.vigenteDesde)} – {a.vigenteHasta ? fechaHoraBolivia(a.vigenteHasta) : 'abierta'}
          {a.motivoCambio ? ` · Motivo: ${a.motivoCambio}` : ' · Asignación inicial'}</li>)}</ul>
        <ResumenEjecucion key={seleccionada.jornada.id} jornadaId={seleccionada.jornada.id} />
      </PanelDetalle>}
      </div>
    </fieldset>
  </main>;
}

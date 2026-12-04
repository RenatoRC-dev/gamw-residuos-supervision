import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { FeatureCollection, Geometry } from 'geojson';
import { useSesionActual } from '../../../administracion/identidad/aplicacion/contextoAutenticacion';
import { crearMapaReferencias } from '../../../../shared/map/adaptadorReferenciasEspaciales';
import { ErrorEspacial, referenciasApi, type ReferenciaEspacial, type VersionRutaControl } from '../api/referenciasEspaciales';
import { useCapacidades } from '../../../../app/capacidades';
import { SeleccionBuscable } from '../../../../shared/ui/SeleccionBuscable';
import { fechaBolivia, fechaHoraBolivia, metrosLegible } from '../../../../shared/ui/fecha';

import { EncabezadoPagina } from '../../../../shared/ui/Institucional';
export function PaginaReferenciasEspaciales() {
  const { sesion } = useSesionActual();
  return <main className="pagina-sig ct-espacio-sig">
    <EncabezadoPagina seccion="Planificación" titulo="Puntos de control y geocercas" descripcion="Referencias para la revisión GPS; no prueban recolección." />
    {sesion ? <Gestion key={sesion.tokenAcceso} token={sesion.tokenAcceso} /> : <Link to="/acceso">Autenticarse</Link>}
  </main>;
}
function Gestion({ token }: { token: string }) {
  const { efectivas } = useCapacidades();
  const puedeGestionar = efectivas?.municipales?.includes('REFERENCIA_ESPACIAL_GESTIONAR') === true;
  const [filas, setFilas] = useState<ReferenciaEspacial[]>([]), [rutas, setRutas] = useState<VersionRutaControl[]>([]);
  const [desde, setDesde] = useState(0), [siguiente, setSiguiente] = useState<number | null>(null), [paginaRutas, setPaginaRutas] = useState(0);
  const [revision, setRevision] = useState(0), [versionando, setVersionando] = useState<ReferenciaEspacial | null>(null);
  const [nombre, setNombre] = useState(''), [ruta, setRuta] = useState(''), [motivo, setMotivo] = useState(''), [radio, setRadio] = useState('');
  const [geometria, setGeometria] = useState<Geometry | null>(null), [error, setError] = useState(''), [aviso, setAviso] = useState(''), [avisoMapa, setAvisoMapa] = useState('');
  const [ocupado, setOcupado] = useState(false), [gestionDenegada, setSoloConsulta] = useState(false);
  const [filtroTipo, setFiltroTipo] = useState(''), [mostrarCerradas, setMostrarCerradas] = useState(false);
  const soloConsulta = !puedeGestionar || gestionDenegada;
  const nodo = useRef<HTMLDivElement>(null), mapa = useRef<ReturnType<typeof crearMapaReferencias> | null>(null);
  const peticion = useRef<AbortController | null>(null);
  const cambio = useCallback((g: Geometry | null) => setGeometria(g), []);
  useEffect(() => {
    if (!nodo.current) return;
    // Los avisos del mapa (p. ej. sin mapa base) son informativos: no se anuncian como error.
    try { mapa.current = crearMapaReferencias(nodo.current, cambio, setAvisoMapa); }
    catch { setError('No se pudo iniciar el editor cartográfico.'); }
    return () => { mapa.current?.destruir(); peticion.current?.abort(); };
  }, [cambio]);
  useEffect(() => {
    const abort = new AbortController(); setFilas([]);
    referenciasApi.listar(token, desde, abort.signal).then(r => { if (!abort.signal.aborted) { setFilas(r.referencias); setSiguiente(r.siguiente); } })
      .catch(e => { if (!abort.signal.aborted) setError((e as Error).message); });
    return () => abort.abort();
  }, [token, desde, revision]);
  useEffect(() => {
    const abort = new AbortController(); setRutas([]);
    if (!puedeGestionar) return () => abort.abort();
    referenciasApi.rutas(token, paginaRutas, abort.signal).then(r => { if (!abort.signal.aborted) { setRutas(r); setSoloConsulta(false); } })
      .catch(e => {
        if (abort.signal.aborted) return;
        // Las versiones de ruta solo se ofrecen para gestionar: un 403 aquí no es un fallo de la consulta de referencias.
        if (e instanceof ErrorEspacial && e.estado === 403) setSoloConsulta(true); else setError((e as Error).message);
      });
    return () => abort.abort();
  }, [token, paginaRutas, puedeGestionar]);
  useEffect(() => {
    const coleccion: FeatureCollection = { type: 'FeatureCollection', features: filas.map(v => ({ type: 'Feature', id: v.id,
      geometry: v.geometria, properties: { nombre: v.nombre, detalle: `${v.tipo === 'PUNTO' ? 'Punto de control' : 'Geocerca'} v${v.numeroVersion}`, cerrada: !!v.vigenteHasta, vigenteHasta: v.vigenteHasta } })) };
    mapa.current?.mostrar(coleccion);
  }, [filas]);
  const guardar = async (event: FormEvent) => {
    event.preventDefault();
    if (!ruta) { setError('Seleccione una versión de ruta.'); return; }
    if (!geometria || !ruta) { setError('Dibuje o seleccione una geometría y su versión de ruta.'); return; }
    peticion.current?.abort(); const abort = new AbortController(); peticion.current = abort; setOcupado(true); setError('');
    try {
      const v = await referenciasApi.guardar(token, versionando?.referenciaId ?? null, { nombre, rutaVersionId: ruta, motivo,
        geometria, tipo: geometria.type === 'Point' ? 'PUNTO' : 'GEOCERCA', radioMetros: geometria.type === 'Point' ? Number(radio) : null }, abort.signal);
      if (!abort.signal.aborted) {
        setAviso(`Versión ${v.numeroVersion} conservada desde ${fechaHoraBolivia(v.vigenteDesde)}.`); setVersionando(null); setRevision(n => n + 1);
        // El borrador se retira: la capa persistida (recuperada del servidor) es la que queda a la vista.
        mapa.current?.limpiar(); setGeometria(null);
      }
    } catch (e) { if (!abort.signal.aborted) setError((e as Error).message); }
    finally { if (!abort.signal.aborted) setOcupado(false); }
  };
  const cerrar = async (v: ReferenciaEspacial) => {
    if (!motivo.trim()) { setError('Indique un motivo de cierre en el formulario.'); return; }
    peticion.current?.abort(); const abort = new AbortController(); peticion.current = abort; setOcupado(true);
    try { await referenciasApi.cerrar(token, v.referenciaId, motivo, abort.signal); if (!abort.signal.aborted) setRevision(n => n + 1); }
    catch (e) { if (!abort.signal.aborted) setError((e as Error).message); }
    finally { if (!abort.signal.aborted) setOcupado(false); }
  };
  const visibles = filas.filter(v => (mostrarCerradas || !v.vigenteHasta) && (filtroTipo === '' || v.tipo === filtroTipo));
  return <>
    {error && <p role="alert">{error}</p>}{aviso && <p role="status" className="success">{aviso}</p>}
    {avisoMapa && <p role="status" className="ct-chip aviso">{avisoMapa}</p>}
    <div className={`ct-sig-trabajo ${soloConsulta ? '' : 'ct-sig-trabajo-tres'}`}>
        <section className="ct-sig-directorio-panel" aria-label="Referencias registradas">
          <header><h2>Referencias <span className="ct-suave">{visibles.length}</span></h2>
          <div className="ct-fila-filtros">
            <label>Tipo<select value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}><option value="">Todos</option><option value="PUNTO">Puntos de control</option><option value="GEOCERCA">Geocercas</option></select></label>
            <label className="ct-casilla"><input type="checkbox" checked={mostrarCerradas} onChange={e => setMostrarCerradas(e.target.checked)} /><span>Incluir cerradas</span></label>
          </div></header>
          <ul className="ct-lista-simple ct-sig-lista">{visibles.map(v => <li key={v.id} className="ct-item-referencia">
            <button type="button" className="boton-enlace" onClick={() => mapa.current?.enfocar(v.geometria)}>{v.nombre}</button>
            <span className="ct-chip">{v.tipo === 'PUNTO' ? 'Punto' : 'Geocerca'} · v{v.numeroVersion}</span>{v.vigenteHasta && <span className="ct-chip">Cerrada</span>}
            <br /><span className="ct-suave">{rutas.find(r => r.rutaVersionId === v.rutaVersionId)?.nombre ?? 'Ruta de referencia conservada'} · desde {fechaBolivia(v.vigenteDesde)}{v.vigenteHasta ? ` hasta ${fechaBolivia(v.vigenteHasta)}` : ''}{v.radioMetros ? ` · radio ${metrosLegible(v.radioMetros)}` : ''}</span>
            {!soloConsulta && !v.vigenteHasta && <div className="ct-paginacion">
              <button disabled={ocupado} onClick={() => { setVersionando(v); setNombre(v.nombre); setRuta(v.rutaVersionId); setGeometria(v.geometria); setRadio(v.radioMetros?.toString() ?? ''); setMotivo(''); mapa.current?.enfocar(v.geometria); }}>Nueva versión</button>
              <button disabled={ocupado} onClick={() => void cerrar(v)}>Cerrar vigencia</button></div>}
          </li>)}</ul>
          {!visibles.length && <p className="ct-suave" style={{ padding: 14 }}>Sin referencias en esta página.</p>}
          <div className="ct-paginacion" style={{ padding: '0 12px' }}>
            <button disabled={!desde} onClick={() => setDesde(Math.max(0, desde - 100))}>Anterior</button>
            <button disabled={siguiente === null} onClick={() => setDesde(siguiente!)}>Siguiente</button>
          </div>
          {soloConsulta && <p role="note" className="ct-suave" style={{ padding: '0 14px 12px' }}>Vista de consulta de referencias territoriales.</p>}
        </section>
      <div className="ct-sig-lienzo">
        <div ref={nodo} role="region" aria-label="Editor de referencias espaciales" className="ct-mapa" />
        {!soloConsulta && <div className="ct-barra-flotante" role="toolbar" aria-label="Herramientas de dibujo">
          <button type="button" onClick={() => mapa.current?.dibujar('point')}>Dibujar punto de control</button>
          <button type="button" onClick={() => mapa.current?.dibujar('polygon')}>Dibujar geocerca</button>
        </div>}
        <div className="ct-sig-leyenda" aria-label="Leyenda"><span className="control">Geocerca / punto de control</span><span className="borrador">Borrador sin guardar</span>{!soloConsulta && <span className="ct-sin-trazo">Punto: un clic · Geocerca: cierre en el primer vértice</span>}</div>
      </div>
    {!soloConsulta && <aside className="ct-sig-directorio-panel ct-sig-evidencia" aria-label="Editor de referencia"><form onSubmit={guardar} className="ct-detalle-simple">
      <h2>{versionando ? `Nueva versión de ${versionando.nombre}` : 'Registrar referencia'}</h2>
      <label>Nombre<input required maxLength={1000} value={nombre} onChange={e => setNombre(e.target.value)} /></label>
      <SeleccionBuscable etiqueta="Versión de ruta" valor={ruta} cambiar={setRuta} opciones={rutas.map(r=>({id:r.rutaVersionId,nombre:r.nombre,detalle:`${r.codigo} · versión ${r.numeroVersion}`}))} />
      <button type="button" disabled={!paginaRutas} onClick={() => setPaginaRutas(Math.max(0, paginaRutas - 100))}>Versiones anteriores</button>
      <button type="button" disabled={rutas.length < 100} onClick={() => setPaginaRutas(paginaRutas + 100)}>Más versiones de ruta</button>
      <label>Radio explícito del punto (m)<input type="number" min="0.01" max="10000" step="any" required={geometria?.type === 'Point'} disabled={geometria?.type !== 'Point'} value={radio} onChange={e => setRadio(e.target.value)} /></label>
      <label>Motivo del registro, cambio o cierre<input required maxLength={1000} value={motivo} onChange={e => setMotivo(e.target.value)} /></label>
      <p className="ct-suave">Vigencia desde el guardado; no se retrofecha. Cada cambio crea una versión sin sobrescribir geometrías. El radio es técnico explícito, no contractual.</p>
      <p>Geometría: {geometria ? (geometria.type === 'Point' ? 'punto dibujado' : 'área dibujada') : 'sin dibujar'}.</p>
      <div className="ct-paginacion">
        <button type="submit" disabled={ocupado}>Guardar {versionando ? 'nueva versión' : 'referencia'}</button>
        <button type="button" onClick={() => { mapa.current?.limpiar(); setVersionando(null); setGeometria(null); setNombre(''); setRadio(''); }}>Nuevo registro</button>
      </div>
      <p className="ct-suave">Referencias de revisión registradas en el sistema; no son ubicaciones oficiales ni prueban recolección.</p>
    </form></aside>}
    </div>
  </>;
}

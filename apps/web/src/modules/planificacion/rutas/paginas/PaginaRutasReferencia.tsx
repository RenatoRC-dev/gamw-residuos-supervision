import { useEffect, useRef, useState, type FormEvent } from 'react';
import { apiRutas, type Ruta, type RutaVersion } from '../api/rutas';
import { MapaRuta, type ComandosMapaRuta } from '../componentes/MapaRuta';
import { validarLineString, type GeometriaLineString } from '../modelo/geometria';
import { useCapacidades } from '../../../../app/capacidades';
import { fechaBolivia, fechaHoraBolivia, metrosLegible } from '../../../../shared/ui/fecha';
import { Icono } from '../../../../shared/ui/Icono';

/** Longitud geodésica aproximada (haversine) solo para lectura; no es una medición oficial. */
function longitudMetros(c: number[][]) {
  const r = 6371008.8, rad = Math.PI / 180;
  let total = 0;
  for (let i = 1; i < c.length; i++) {
    const [lo1, la1] = c[i - 1], [lo2, la2] = c[i];
    const a = Math.sin((la2 - la1) * rad / 2) ** 2 + Math.cos(la1 * rad) * Math.cos(la2 * rad) * Math.sin((lo2 - lo1) * rad / 2) ** 2;
    total += 2 * r * Math.asin(Math.sqrt(a));
  }
  return total;
}

function fechaHoraLocal(now = new Date()) {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}

export function PaginaRutasReferencia() {
  const { efectivas } = useCapacidades();
  const puedeGestionar = efectivas?.municipales?.includes('RUTAS_GESTIONAR') === true;
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [seleccionada, setSeleccionada] = useState<Ruta | null>(null);
  const [versiones, setVersiones] = useState<RutaVersion[]>([]);
  const [persistida, setPersistida] = useState<RutaVersion | null>(null);
  const [borrador, setBorrador] = useState<GeometriaLineString | null>(null);
  const [agregar, setAgregar] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [vigenteDesde, setVigenteDesde] = useState(fechaHoraLocal);
  const [motivoCambio, setMotivoCambio] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [buscar, setBuscar] = useState('');
  const map = useRef<ComandosMapaRuta>(null);

  useEffect(() => {
    const abort = new AbortController();
    apiRutas.listar(abort.signal).then(setRutas).catch(error => {
      if (!abort.signal.aborted) setError(error instanceof Error ? error.message : 'No se pudieron consultar las rutas.');
    });
    return () => abort.abort();
  }, []);

  async function cargar(id: string, numeroVersion?: number) {
    const [ruta, historial] = await Promise.all([apiRutas.obtener(id), apiRutas.versiones(id)]);
    const version = await apiRutas.obtenerVersion(id, numeroVersion ?? historial[0].numeroVersion);
    map.current?.limpiarBorrador();
    setSeleccionada(ruta); setVersiones(historial); setPersistida(version); setAgregar(false);
    setCodigo(ruta.codigo); setNombre(ruta.nombre); setBorrador(null); setMotivoCambio('');
  }

  async function ejecutar(action: () => Promise<void>) {
    setBusy(true); setError(''); setMessage('');
    try { await action(); }
    catch (error) { setError(error instanceof Error ? error.message : 'No se pudo completar la operación.'); }
    finally { setBusy(false); }
  }

  function nuevaRuta() {
    map.current?.limpiarBorrador(); setSeleccionada(null); setVersiones([]); setPersistida(null); setBorrador(null);
    setAgregar(false); setCodigo(''); setNombre(''); setMotivoCambio(''); setVigenteDesde(fechaHoraLocal()); setMessage(''); setError('');
  }

  function iniciarVersion() {
    if (!persistida) return;
    const siguienteVigencia = new Date(Math.max(Date.now(), Date.parse(versiones[0]?.vigenteDesde ?? persistida.vigenteDesde) + 1000));
    setAgregar(true); setVigenteDesde(fechaHoraLocal(siguienteVigencia)); setMotivoCambio(''); setMessage('');
    map.current?.editarGeometria(persistida.geometria);
  }

  function guardar(event: FormEvent) {
    event.preventDefault();
    void ejecutar(async () => {
      const geometria = validarLineString(borrador);
      const input = { geometria, vigenteDesde: new Date(vigenteDesde).toISOString(), motivoCambio: motivoCambio || undefined };
      if (agregar && seleccionada) {
        const creada = await apiRutas.agregarVersion(seleccionada.id, input);
        await cargar(seleccionada.id, creada.numeroVersion);
      } else {
        const creada = await apiRutas.crear({ ...input, codigo: codigo.trim(), nombre: nombre.trim() });
        await cargar(creada.ruta.id, creada.version.numeroVersion);
      }
      setRutas(await apiRutas.listar());
      setMessage('Versión guardada y recuperada del servidor.');
    });
  }

  const filtradas = rutas.filter(r => `${r.codigo} ${r.nombre}`.toLowerCase().includes(buscar.trim().toLowerCase()));
  return <main className="pagina-rutas pagina-sig ct-espacio-sig">
    <header className="ct-encabezado"><div><p className="antetitulo">Planificación</p><h1>Rutas operativas de referencia</h1>
      <p>Consulte la referencia territorial o conserve un cambio como una nueva versión. Digitalizar una ruta no certifica recolección.</p></div>
      {puedeGestionar && <div className="ct-encabezado-acciones"><button type="button" className="boton boton-primario" onClick={nuevaRuta} disabled={busy}><Icono nombre="agregar" tamano={18} />Nueva ruta</button></div>}</header>
    {error && <p role="alert" className="error">{error}</p>}
    {message && <p role="status" className="success">{message}</p>}
    <div className="ct-sig-trabajo ct-sig-trabajo-tres">
      <section className="ct-sig-directorio-panel" aria-label="Directorio de rutas">
        <header><h2>Rutas <span className="ct-suave">{rutas.length}</span></h2>
          <label className="visualmente-oculto" htmlFor="buscar-ruta">Buscar ruta</label>
          <input id="buscar-ruta" type="search" placeholder="Buscar por código o nombre" value={buscar} onChange={e => setBuscar(e.target.value)} /></header>
        <ul className="ct-lista-vehiculos ct-directorio-rutas ct-sig-lista">{filtradas.map(r => <li key={r.id}>
          <button type="button" aria-pressed={seleccionada?.id === r.id} disabled={busy} onClick={() => void ejecutar(() => cargar(r.id))}>
            <span className="ct-punto-estado" aria-hidden="true" /><strong>{r.nombre}</strong><span className="ct-chip">{r.codigo}</span>
          </button></li>)}</ul>
        {!filtradas.length && <p className="ct-suave" style={{ padding: 14 }}>{rutas.length ? 'Sin coincidencias.' : 'Aún no hay rutas registradas.'}</p>}
      </section>
      <div className="ct-sig-lienzo">
        <MapaRuta ref={map} persistida={persistida?.geometria ?? null} alCambiarBorrador={setBorrador} disabled={busy || !puedeGestionar} editable={puedeGestionar} />
      </div>
      <aside className="ct-sig-directorio-panel ct-sig-evidencia" aria-label="Inspector de ruta">
        {!persistida && !puedeGestionar && <p className="ct-suave" style={{ padding: 14 }}>Seleccione una ruta para ver sus versiones.</p>}
        {persistida && <section className="ct-detalle-simple" aria-label="Versión persistida">
          <h2>Versiones</h2>
          <label className="visualmente-oculto" htmlFor="version-ruta">Versión</label>
          <select id="version-ruta" aria-label="Versión" value={persistida.numeroVersion} disabled={busy}
            onChange={event => { const numeroVersion = Number(event.target.value); if (seleccionada) void ejecutar(() => cargar(seleccionada.id, numeroVersion)); }}>
            {versiones.map(version => <option key={version.id} value={version.numeroVersion}>Versión {version.numeroVersion} · desde {fechaBolivia(version.vigenteDesde)}{version.vigenteHasta ? ` hasta ${fechaBolivia(version.vigenteHasta)}` : ' · vigente'}</option>)}
          </select>
          <dl className="ct-detalle-lista">
            <dt>Vigencia</dt><dd>{fechaHoraBolivia(persistida.vigenteDesde)}{persistida.vigenteHasta ? ` – ${fechaHoraBolivia(persistida.vigenteHasta)}` : ' · abierta'}</dd>
            <dt>Vértices</dt><dd>{persistida.geometria.coordinates.length}</dd>
            <dt>Longitud aprox.</dt><dd>{metrosLegible(longitudMetros(persistida.geometria.coordinates))}</dd>
          </dl>
          <div className="ct-paginacion">
            <button type="button" disabled={busy} onClick={() => { if (seleccionada) void ejecutar(() => cargar(seleccionada.id, persistida.numeroVersion)); }}>Recargar versión</button>
            {puedeGestionar && <button type="button" disabled={busy} onClick={iniciarVersion}>Editar como nueva versión</button>}
          </div>
        </section>}
        {puedeGestionar && <form onSubmit={guardar} className="ct-detalle-simple ct-formulario-ruta">
          <h2>{agregar ? 'Nueva versión' : seleccionada ? 'Ruta recuperada' : 'Crear ruta'}</h2>
          <label>Código<input required maxLength={64} value={codigo} disabled={busy || !!seleccionada} onChange={event => setCodigo(event.target.value)} /></label>
          <label>Nombre<input required maxLength={160} value={nombre} disabled={busy || !!seleccionada} onChange={event => setNombre(event.target.value)} /></label>
          <label>Vigente desde<input type="datetime-local" step="1" required value={vigenteDesde} disabled={busy || (!!seleccionada && !agregar)} onChange={event => setVigenteDesde(event.target.value)} /></label>
          <label>Motivo del cambio<input maxLength={500} value={motivoCambio} disabled={busy || (!!seleccionada && !agregar)} onChange={event => setMotivoCambio(event.target.value)} /></label>
          <p>{borrador ? `${borrador.coordinates.length} posiciones en el borrador` : 'Sin borrador terminado'}</p>
          <button type="submit" disabled={busy || !borrador || (!!seleccionada && !agregar)}>{busy ? 'Procesando…' : agregar ? 'Guardar nueva versión' : 'Guardar ruta'}</button>
        </form>}
      </aside>
    </div>
  </main>;
}

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { crearMapaRuta, URL_ENRUTAMIENTO, type AdaptadorMapaRuta, type EstadoTrazado } from '../../../../shared/map/adaptadorMapaRuta';
import { validarLineString, type GeometriaLineString } from '../modelo/geometria';
import 'maplibre-gl/dist/maplibre-gl.css';

export interface ComandosMapaRuta { limpiarBorrador(): void; editarGeometria(geometria: GeometriaLineString): void }

export const MapaRuta = forwardRef<ComandosMapaRuta, {
  persistida: GeometriaLineString | null; alCambiarBorrador(geometria: GeometriaLineString | null): void; disabled: boolean; editable?: boolean;
}>(function MapaRuta({ persistida, alCambiarBorrador, disabled, editable = true }, ref) {
  const container = useRef<HTMLDivElement>(null);
  const adapter = useRef<AdaptadorMapaRuta | null>(null);
  const changed = useRef(alCambiarBorrador);
  changed.current = alCambiarBorrador;
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [porCalles, setPorCalles] = useState(false), [trazado, setTrazado] = useState<EstadoTrazado | null>(null);
  useImperativeHandle(ref, () => ({
    limpiarBorrador: () => adapter.current?.limpiarBorrador(),
    editarGeometria: geometria => adapter.current?.editarLinea(geometria),
  }), []);

  useEffect(() => {
    if (!container.current) return;
    try {
      const instance = crearMapaRuta(container.current, {
        ready: () => setReady(true),
        changed: geometria => {
          try { changed.current(geometria ? validarLineString(geometria) : null); }
          catch { changed.current(null); }
        },
        failed: message => setError(`No se pudo representar el mapa: ${message}`),
        aviso: setAviso,
        trazado: setTrazado,
      });
      adapter.current = instance;
      return () => { instance.destruir(); adapter.current = null; };
    } catch { setError('Este navegador no pudo iniciar el mapa WebGL.'); }
  }, []);

  useEffect(() => { if (ready) adapter.current?.mostrarPersistida(persistida); }, [persistida, ready]);

  return <section className="seccion-mapa-ruta" aria-label="Digitalización de ruta">
    {editable && <div className="barra-mapa">
      {URL_ENRUTAMIENTO && <button type="button" aria-pressed={porCalles} disabled={!ready || disabled} onClick={() => { const v = !porCalles; setPorCalles(v); adapter.current?.trazarPorCalles(v); }}>{porCalles ? 'Terminar trazado por calles' : 'Trazar por calles'}</button>}
      <button type="button" disabled={!ready || disabled} onClick={() => { setPorCalles(false); adapter.current?.trazarPorCalles(false); adapter.current?.dibujarLinea(); }}>Dibujar línea</button>
      <button type="button" disabled={!ready || disabled} onClick={() => adapter.current?.editarLinea()}>Editar borrador</button>
      <button type="button" disabled={!ready || disabled} onClick={() => adapter.current?.limpiarBorrador()}>Borrar borrador</button>
    </div>}
    {editable && porCalles && <div className="ct-tarjeta ct-trazado" role="region" aria-label="Trazado por calles">
      <p><strong>Trazado por calles:</strong> haga clic en el mapa para agregar puntos de paso en orden; la línea sigue la red vial.
        {trazado ? ` ${trazado.puntos} puntos${trazado.longitudMetros != null ? ` · ${(trazado.longitudMetros / 1000).toFixed(2)} km` : ''}${trazado.calculando ? ' · calculando…' : ''}` : ''}</p>
      {trazado?.error && <p role="alert">{trazado.error}</p>}
      <div className="ct-paginacion">
        <button type="button" disabled={!trazado?.puntos} onClick={() => adapter.current?.deshacerPunto()}>Deshacer punto</button>
        <button type="button" disabled={!trazado?.puntos} onClick={() => adapter.current?.limpiarPuntos()}>Quitar puntos</button>
        <button type="button" disabled={!trazado?.geometria} onClick={() => { adapter.current?.usarTrazado(); setPorCalles(false); }}>Usar trazado como borrador</button>
      </div>
      <p className="ct-suave">Vista previa en naranja; no se guarda hasta confirmar la versión. Enrutamiento: datos © OpenStreetMap (ODbL). No es optimización de rutas.</p>
    </div>}
    {error && <p role="alert">{error}</p>}
    {aviso && <p role="status" className="ct-chip aviso">{aviso}</p>}
    <div ref={container} className="ct-mapa mapa-ruta" data-testid="mapa-ruta" aria-describedby="map-help" />
    <p role="status" className="visualmente-oculto">{ready ? 'Mapa listo' : 'Cargando mapa…'}</p>
    <div className="ct-leyenda-mapa" aria-label="Leyenda"><span className="plan">Versión recuperada</span><span className="borrador">Borrador sin guardar</span></div>
    <p id="map-help" className="ct-suave">{editable ? 'Dibuje la línea marcando vértices; Enter termina y Escape cancela. En edición arrastre vértices o puntos medios; los cambios se guardan como una versión nueva.' : 'Vista de consulta de la versión seleccionada.'}</p>
  </section>;
});

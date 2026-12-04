import { Link } from 'react-router-dom';
import { useCapacidades } from '../../app/capacidades';

const PESTANAS: [string, string][] = [['/monitoreo/mapa-dia', 'Mapa del día'], ['/monitoreo', 'Últimas posiciones'], ['/trayectorias', 'Trayectorias'], ['/revision-gps', 'Revisión de evidencia GPS']];

/** Centro de monitoreo: las tres vistas existentes como pestañas; conserva la jornada seleccionada al cambiar de pestaña. */
export function PestanasMonitoreo({ activa, jornada }: { activa: string; jornada?: string }) {
  const { accesos } = useCapacidades();
  const visibles = PESTANAS.filter(([ruta]) => ruta === activa || accesos[ruta] !== 'denegado');
  return <div className="ct-centro-monitoreo">
    <p className="antetitulo">Centro de monitoreo</p>
    <nav className="ct-pestanas-centro" aria-label="Centro de monitoreo">
      {visibles.map(([ruta, titulo]) => <Link key={ruta} to={jornada ? `${ruta}?jornada=${encodeURIComponent(jornada)}` : ruta} aria-current={ruta === activa ? 'page' : undefined}>{titulo}</Link>)}
    </nav>
  </div>;
}

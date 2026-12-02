import { ResumenOperativo } from './ResumenOperativo';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { readTechnicalHealth } from '../shared/api/health';
import { useSesionActual } from '../modules/administracion/identidad/aplicacion/contextoAutenticacion';
import { Icono, type NombreIcono } from '../shared/ui/Icono';
import { fechaHoraBolivia } from '../shared/ui/fecha';
import { useCapacidades, type EstadoAcceso } from './capacidades';

// Accesos a vistas existentes. Los textos de enlace son contrato de navegación (E2E).
// No hay indicadores: no existe una API de resumen autorizada para el panel.
interface Acceso { ruta: string; texto: string; aviso?: string }
interface Area { titulo: string; icono: NombreIcono; descripcion: string; enlaces: Acceso[] }
const areas: Area[] = [
  { titulo: 'Administración institucional', icono: 'edificio', descripcion: 'Cuentas, concesiones explícitas, empresas operadoras, periodos, personal y vehículos.', enlaces: [
    { ruta: '/administracion/usuarios', texto: 'Administrar usuarios y permisos institucionales' },
    { ruta: '/operadores', texto: 'Gestionar empresas, periodos y personal' },
  ] },
  { titulo: 'Planificación del servicio', icono: 'mapa', descripcion: 'Rutas de referencia versionadas, puntos de control, geocercas y jornadas con recursos asignados.', enlaces: [
    { ruta: '/rutas', texto: 'Digitalizar ruta de referencia' },
    { ruta: '/referencias', texto: 'Gestionar referencias espaciales' },
    { ruta: '/jornadas', texto: 'Programar jornadas y asignar recursos' },
  ] },
  { titulo: 'Monitoreo y evidencia GPS', icono: 'monitoreo', descripcion: 'Posiciones recibidas, trayectorias históricas y revisión técnica. El GPS es evidencia técnica, no prueba de recolección.', enlaces: [
    { ruta: '/monitoreo', texto: 'Monitorear últimas posiciones' },
    { ruta: '/trayectorias', texto: 'Consultar trayectoria GPS de jornada' },
    { ruta: '/revision-gps', texto: 'Revisar evidencia GPS' },
  ] },
  { titulo: 'Fiscalización municipal', icono: 'fiscalizacion', descripcion: 'Inspección, determinación humana e incidencias con actuaciones correctivas conservadas.', enlaces: [
    { ruta: '/fiscalizacion', texto: 'Registrar inspección y fiscalizar jornada' },
    { ruta: '/correctivas', texto: 'Incidencias y actuaciones correctivas' },
  ] },
  { titulo: 'Empresa operadora', icono: 'camion', descripcion: 'Programación y atención de correctivas limitadas a los periodos de servicio concedidos a la cuenta.', enlaces: [
    { ruta: '/mi-empresa', texto: 'Mi empresa y personal autorizado' },
    { ruta: '/empresa/jornadas', texto: 'Reprogramar jornadas de periodos autorizados' },
    { ruta: '/empresa/correctivas', texto: 'Atender correctivas de periodos autorizados' },
  ] },
  { titulo: 'Reclamos y consulta', icono: 'bitacora', descripcion: 'Reclamos institucionales, puntos críticos candidatos, historial retenido y conteos descriptivos.', enlaces: [
    { ruta: '/reclamos', texto: 'Gestionar reclamos institucionales y puntos críticos' },
    { ruta: '/historial-servicio', texto: 'Consultar historial institucional del servicio' },
    { ruta: '/reportes-servicio', texto: 'Consultar reportes descriptivos del servicio' },
    { ruta: '/bitacora', texto: 'Consultar bitácora de acciones relevantes', aviso: 'Bloqueada: requiere una facultad de auditoría aún no aprobada (CU-31).' },
  ] },
];

/** Solo se informa la disponibilidad cuando impide trabajar: el estado normal no aporta acción. */
function AvisoDisponibilidad() {
  const [caido, setCaido] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    readTechnicalHealth(controller.signal).catch(() => { if (!controller.signal.aborted) setCaido(true); });
    return () => controller.abort();
  }, []);
  if (!caido) return null;
  return <div className="aviso aviso-error" role="alert">
    <Icono nombre="error" tamano={18} />
    <div><strong>Servicio no disponible.</strong> El servicio no responde; el ingreso y las consultas pueden fallar. Intente nuevamente en unos minutos.</div>
  </div>;
}

export function PaginaInicio() {
  const { sesion } = useSesionActual();
  return sesion ? <InicioInstitucional /> : <InicioPublico />;
}

function InicioPublico() {
  return <main className="pagina pagina-inicio pagina-publica">
    <AvisoDisponibilidad />
    <section className="portada" aria-labelledby="titulo-portada">
      <div className="portada-texto">
        <p className="antetitulo">Caso de estudio · Gobierno Autónomo Municipal de Warnes</p>
        <h1 id="titulo-portada">Panel principal</h1>
        <p className="portada-lema">Supervisión, evidencia y trazabilidad del servicio de recolección de residuos urbanos.</p>
        <p className="encabezado-descripcion">Plataforma institucional para planificar el servicio, revisar evidencia GPS y registrar la fiscalización municipal.</p>
        <Link to="/acceso" className="boton boton-primario">Autenticarse en GAMW<Icono nombre="derecha" tamano={18} /></Link>
      </div>
      <img className="portada-marca" src="/branding/civitraza-isotipo.png" alt="" width={128} height={128} />
    </section>

    <section className="tarjeta pasos-acceso" aria-labelledby="titulo-pasos">
      <h2 id="titulo-pasos" className="tarjeta-titulo">¿Cómo obtener acceso?</h2>
      <ol>
        <li>Solicite una cuenta a la administración institucional del GAMW.</li>
        <li>Ingrese con el nombre de usuario y la contraseña asignados.</li>
        <li>Verá solo las secciones que su cuenta tiene autorizadas.</li>
      </ol>
    </section>
  </main>;
}

function InicioInstitucional() {
  const { sesion } = useSesionActual();
  const { accesos, refrescar } = useCapacidades();
  useEffect(() => { refrescar(); }, [refrescar]);
  const estadoDe = (ruta: string): EstadoAcceso => accesos[ruta] ?? 'verificando';
  const verificando = Object.values(accesos).length === 0 || Object.values(accesos).some(e => e === 'verificando');
  // Solo accesos confirmados por el servidor (o sin verificar por falla técnica); nunca entradas denegadas.
  const disponibles = areas
    .map(a => ({ ...a, enlaces: a.enlaces.filter(e => ['permitido', 'sin-verificar'].includes(estadoDe(e.ruta))) }))
    .filter(a => a.enlaces.length > 0);

  return <main className="pagina pagina-inicio">
    <AvisoDisponibilidad />
    <header className="encabezado-pagina encabezado-inicio">
      <div>
        <p className="antetitulo">Caso de estudio · Gobierno Autónomo Municipal de Warnes</p>
        <h1>Panel principal</h1>
        <p className="encabezado-descripcion">Sesión de <strong>{sesion!.nombreUsuario}</strong>, vigente hasta {fechaHoraBolivia(sesion!.expiraEn)} (hora de Bolivia).</p>
      </div>
      <Link to="/acceso" className="boton boton-secundario boton-compacto"><Icono nombre="usuario" tamano={18} />Autenticarse en GAMW con otra cuenta</Link>
    </header>

    <ResumenOperativo />
    <section aria-labelledby="titulo-areas">
      <div className="titulo-con-estado">
        <h2 id="titulo-areas" className="titulo-seccion">Sus áreas de trabajo</h2>
        {verificando && <span className="chip chip-neutro" role="status">Verificando accesos…</span>}
      </div>
      {disponibles.length === 0 && verificando
        ? <div className="rejilla-areas" aria-hidden="true">{[0, 1, 2].map(i => <div className="tarjeta tarjeta-esqueleto" key={i} />)}</div>
        : disponibles.length === 0
        ? <div className="tarjeta estado-vacio">
            <span className="estado-acceso-icono"><Icono nombre="escudo" tamano={26} /></span>
            <div>
              <h3>Su cuenta aún no tiene vistas web habilitadas</h3>
              <p className="texto-secundario">La sesión es válida, pero el servidor no autorizó ninguna vista de gestión para esta cuenta.</p>
              <ul className="lista-pasos">
                <li>Si necesita acceso, solicite a la administración institucional la concesión que corresponda.</li>
                <li>Una vez otorgada, cierre sesión y vuelva a ingresar para ver las secciones habilitadas.</li>
              </ul>
            </div>
          </div>
        : <div className="rejilla-areas">
          {disponibles.map(a => <article className="tarjeta tarjeta-area" key={a.titulo}>
            <div className="tarjeta-area-cabecera"><span className="tarjeta-area-icono"><Icono nombre={a.icono} /></span><h3>{a.titulo}</h3></div>
            <p className="texto-secundario">{a.descripcion}</p>
            <ul className="lista-accesos">
              {a.enlaces.map(e => <li key={e.ruta}>
                <Link to={e.ruta}><span>{e.texto}</span>
                  {estadoDe(e.ruta) === 'sin-verificar' ? <span className="chip chip-neutro">Sin verificar</span> : <Icono nombre="derecha" tamano={16} />}
                </Link>
              </li>)}
            </ul>
          </article>)}
        </div>}
    </section>

    <p className="nota nota-inicio"><Icono nombre="info" tamano={18} />La evidencia GPS apoya la supervisión; la determinación de cumplimiento corresponde a la fiscalización municipal.</p>
  </main>;
}

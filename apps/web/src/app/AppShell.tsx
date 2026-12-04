import { useEffect, useRef, useState, useSyncExternalStore, type FocusEvent, type KeyboardEvent as EventoTeclado } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useSesionActual } from '../modules/administracion/identidad/aplicacion/contextoAutenticacion';
import { accesoLocalDesarrollo } from '../shared/api/http';
import { Icono } from '../shared/ui/Icono';
import { fechaHoraBolivia } from '../shared/ui/fecha';
import { ProveedorCapacidades, useAccesos, useCapacidades, visibleEnNavegacion, type EstadoAcceso } from './capacidades';
import { contextoDeRuta, enlaceDeRuta, grupoDeRuta, gruposNavegacion, rutasInternas } from './navegacion';
import { PaginaPrimerAcceso } from '../modules/administracion/identidad/paginas/PaginaPrimerAcceso';

const ISOTIPO = '/branding/civitraza-isotipo.png';
const CONSULTA_MOVIL = '(max-width: 960px)';

function suscribirMovil(aviso: () => void) {
  if (typeof window.matchMedia !== 'function') return () => undefined;
  const m = window.matchMedia(CONSULTA_MOVIL);
  m.addEventListener('change', aviso);
  return () => m.removeEventListener('change', aviso);
}
const esMovil = () => typeof window.matchMedia === 'function' && window.matchMedia(CONSULTA_MOVIL).matches;
function useEsMovil() { return useSyncExternalStore(suscribirMovil, esMovil, () => false); }

// Sin sesión: marco público sin navegación institucional. La pantalla /acceso es independiente.
// No se persiste estado en localStorage/sessionStorage: la sesión web vive solo en memoria.
export function AppShell() {
  const { sesion } = useSesionActual();
  const { pathname } = useLocation();
  if (!sesion) return pathname === '/acceso' ? <Outlet /> : <MarcoPublico />;
  // V26: con credencial temporal solo se muestra el cambio de contraseña (el servidor bloquea lo demás).
  if (sesion.cambioContrasenaRequerido) return <PaginaPrimerAcceso />;
  return <ProveedorCapacidades><MarcoTrabajo /></ProveedorCapacidades>;
}

function MarcoPublico() {
  const { pathname } = useLocation();
  // Vista interna sin sesión: pantalla de acceso requerido. El modo explícito de desarrollo
  // local (Vite dev + loopback + bandera) conserva el comportamiento previo de las vistas.
  const requiereAcceso = rutasInternas.has(pathname) && !accesoLocalDesarrollo();
  return <div className="marco-publico">
    <a className="saltar-contenido" href="#contenido">Saltar al contenido</a>
    <header className="barra-superior barra-publica">
      <Link to="/" className="marca-publica" aria-label="CiviTraza, panel principal">
        <img src="/branding/civitraza-logo-horizontal.png" alt="" width={150} height={45} />
      </Link>
      <span className="barra-espacio" />
      <Link to="/acceso" className="boton boton-primario boton-compacto"><Icono nombre="usuario" tamano={18} />Ingresar</Link>
    </header>
    <div className="contenido" id="contenido" tabIndex={-1}>
      {requiereAcceso ? <AccesoRequerido titulo={contextoDeRuta(pathname).titulo} /> : <Outlet />}
    </div>
  </div>;
}

function AccesoRequerido({ titulo }: { titulo: string }) {
  return <main className="pagina pagina-estado">
    <section className="tarjeta estado-acceso" aria-labelledby="titulo-acceso-requerido">
      <span className="estado-acceso-icono"><Icono nombre="usuario" tamano={28} /></span>
      <p className="antetitulo">{titulo}</p>
      <h1 id="titulo-acceso-requerido">Inicie sesión para continuar</h1>
      <p className="texto-secundario">Esta es una vista institucional. Ingrese con su cuenta asignada; el servidor verificará si su cuenta tiene autorización para consultarla.</p>
      <div className="acciones">
        <Link to="/acceso" className="boton boton-primario">Autentíquese para consultar.</Link>
        <Link to="/" className="boton boton-secundario">Volver al panel principal</Link>
      </div>
    </section>
  </main>;
}

function MarcoTrabajo() {
  const { pathname } = useLocation();
  const movil = useEsMovil();
  const accesos = useAccesos();
  const entornoPruebas = useCapacidades().efectivas?.rbacQaHabilitado === true;
  // El menú lateral de escritorio inicia expandido y solo se compacta por acción explícita.
  const [contraida, setContraida] = useState(false);
  const [cajon, setCajon] = useState(false);
  // Decisiones explícitas por grupo: sin decisión, todos los grupos inician abiertos.
  const [elegidos, setElegidos] = useState<Record<string, boolean>>({});
  const [ayuda, setAyuda] = useState<{ texto: string; top: number } | null>(null);
  const [flotante, setFlotante] = useState<{ id: string; top: number } | null>(null);
  const hamburguesa = useRef<HTMLButtonElement>(null);
  const lateral = useRef<HTMLElement>(null);
  const menuFlotante = useRef<HTMLDivElement>(null);
  const restaurarFoco = useRef(false);
  const contexto = contextoDeRuta(pathname);
  const rail = contraida && !movil;
  const cajonAbierto = cajon && movil;
  const grupoActivo = grupoDeRuta(pathname);
  const verificando = Object.values(accesos).some(e => e === 'verificando');

  useEffect(() => { setCajon(false); setAyuda(null); setFlotante(null); }, [pathname]);
  useEffect(() => {
    if (grupoActivo) setElegidos(a => a[grupoActivo] === false ? { ...a, [grupoActivo]: true } : a);
  }, [grupoActivo]);
  useEffect(() => { if (!movil) setCajon(false); }, [movil]);
  useEffect(() => {
    if (!cajonAbierto) return;
    (lateral.current?.querySelector<HTMLElement>('a[aria-current="page"]') ?? lateral.current?.querySelector<HTMLElement>('a, button'))?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrarCajon(); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [cajonAbierto]);
  // El botón está dentro del contenido inerte mientras el cajón está abierto: se enfoca tras cerrarlo.
  useEffect(() => {
    if (!cajonAbierto && restaurarFoco.current) { restaurarFoco.current = false; hamburguesa.current?.focus(); }
  }, [cajonAbierto]);
  useEffect(() => {
    if (!ayuda) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAyuda(null); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [ayuda]);
  // Submenú del modo compacto: foco al primer enlace, Escape devuelve el foco al icono del grupo.
  useEffect(() => {
    if (!flotante) return;
    menuFlotante.current?.querySelector<HTMLElement>('a')?.focus();
    const boton = () => lateral.current?.querySelector<HTMLElement>(`[aria-controls="menu-compacto-${flotante.id}"]`);
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { setFlotante(null); boton()?.focus(); } };
    const fuera = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!menuFlotante.current?.contains(t) && !boton()?.contains(t)) setFlotante(null);
    };
    document.addEventListener('keydown', tecla);
    document.addEventListener('mousedown', fuera);
    return () => { document.removeEventListener('keydown', tecla); document.removeEventListener('mousedown', fuera); };
  }, [flotante]);
  useEffect(() => { if (!rail) setFlotante(null); }, [rail]);

  function cerrarCajon() { restaurarFoco.current = true; setCajon(false); }
  const alternar = () => { if (movil) setCajon(!cajon); else { setContraida(!contraida); setAyuda(null); } };
  const alternarGrupo = (id: string, actual: boolean) => setElegidos(a => ({ ...a, [id]: !actual }));
  const mostrarAyuda = (texto: string, el: HTMLElement) => {
    if (!rail || flotante) return;
    const r = el.getBoundingClientRect(); setAyuda({ texto, top: r.top + r.height / 2 });
  };
  const abrirFlotante = (id: string, el: HTMLElement) => {
    setAyuda(null);
    if (flotante?.id === id) { setFlotante(null); return; }
    const r = el.getBoundingClientRect();
    setFlotante({ id, top: Math.max(8, Math.min(r.top, window.innerHeight - 280)) });
  };
  const salirFlotante = (e: FocusEvent<HTMLDivElement>) => {
    const destino = e.relatedTarget as Node | null;
    if (destino && !e.currentTarget.contains(destino) && !lateral.current?.contains(destino)) setFlotante(null);
  };
  // Cajón modal: el foco no sale del panel mientras está abierto.
  const atraparFoco = (e: EventoTeclado) => {
    if (!cajonAbierto || e.key !== 'Tab' || !lateral.current) return;
    const focos = [...lateral.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')];
    const primero = focos[0], ultimo = focos[focos.length - 1];
    if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
  };

  const grupos = gruposNavegacion
    .map(g => ({ ...g, enlaces: g.enlaces.filter(e => visibleEnNavegacion(e, accesos)) }))
    .filter(g => g.enlaces.length > 0);
  const grupoFlotante = flotante ? grupos.find(g => g.id === flotante.id) : undefined;
  const ayudaEventos = (texto: string) => ({
    onMouseEnter: (ev: { currentTarget: HTMLElement }) => mostrarAyuda(texto, ev.currentTarget), onMouseLeave: () => setAyuda(null),
    onFocus: (ev: { currentTarget: HTMLElement }) => mostrarAyuda(texto, ev.currentTarget), onBlur: () => setAyuda(null),
  });

  return <div className="marco" data-contraida={rail ? 'si' : undefined} data-cajon={cajonAbierto ? 'abierto' : undefined}>
    <a className="saltar-contenido" href="#contenido">Saltar al contenido</a>
    <aside className="lateral" id="navegacion-principal" ref={lateral} aria-label="Navegación principal" onKeyDown={atraparFoco}
      {...(cajonAbierto ? { role: 'dialog', 'aria-modal': true } : {})}>
      <div className="lateral-marca">
        <Link to="/" className="marca" aria-label="CiviTraza, panel principal">
          <span className="marca-sello"><img src={ISOTIPO} alt="" width={28} height={28} /></span>
          <span className="marca-texto"><span className="marca-nombre">CiviTraza</span><span className="marca-lema">Supervisión, evidencia y trazabilidad</span></span>
        </Link>
        {movil && <button type="button" className="boton-icono boton-icono-oscuro" aria-label="Cerrar menú de navegación" onClick={cerrarCajon}><Icono nombre="cerrar" /></button>}
      </div>
      <nav className="lateral-navegacion" aria-label="Secciones de CiviTraza" aria-busy={verificando}>
        {rail
          ? <ul className="rail-lista">
            {grupos.map(g => <li key={g.id}>
              {g.id === 'general'
                ? <NavLink to="/" end className="nav-enlace rail-boton" {...ayudaEventos(g.titulo)}>
                  <Icono nombre={g.icono} /><span className="nav-etiqueta">{g.titulo}</span>
                </NavLink>
                : <button type="button" className="nav-enlace rail-boton" data-activo={g.id === grupoActivo ? 'si' : undefined}
                  aria-expanded={flotante?.id === g.id} aria-controls={`menu-compacto-${g.id}`}
                  onClick={ev => abrirFlotante(g.id, ev.currentTarget)} {...ayudaEventos(g.titulo)}>
                  <Icono nombre={g.icono} /><span className="nav-etiqueta">{g.titulo}</span>
                </button>}
            </li>)}
          </ul>
          : grupos.map(g => {
            const abierto = g.id === 'general' || (elegidos[g.id] ?? true);
            return <div className="nav-grupo" key={g.id}>
              {g.id !== 'general' && <button type="button" className="nav-grupo-titulo" id={`nav-${g.id}`} aria-expanded={abierto}
                aria-controls={`nav-lista-${g.id}`} onClick={() => alternarGrupo(g.id, abierto)}>
                <Icono nombre={g.icono} tamano={16} className="nav-grupo-icono" /><span>{g.titulo}</span>
                <Icono nombre="abajo" tamano={14} className="nav-grupo-flecha" />
              </button>}
              <ul id={`nav-lista-${g.id}`} aria-labelledby={g.id !== 'general' ? `nav-${g.id}` : undefined} hidden={!abierto}>
                {g.enlaces.filter(e => !e.fusionadoEn || !g.enlaces.some(x => x.ruta === e.fusionadoEn)).map(e => <li key={e.ruta}>
                  <NavLink to={e.ruta} end={e.ruta === '/'} className="nav-enlace" aria-current={e.activoEn?.includes(pathname) ? 'page' : undefined}>
                    <Icono nombre={e.icono} />
                    <span className="nav-etiqueta">{e.etiqueta}{accesos[e.ruta] === 'sin-verificar' && <span className="visualmente-oculto"> (acceso no verificado)</span>}</span>
                    {accesos[e.ruta] === 'sin-verificar' && <Icono nombre="info" tamano={14} className="nav-marca" />}
                  </NavLink>
                </li>)}
              </ul>
            </div>;
          })}
        {verificando && <p className="nav-verificando" role="status">Verificando accesos con el servidor…</p>}
      </nav>
      <div className="lateral-pie">
        <p className="lateral-aviso">Se muestran las secciones que el servidor autorizó para esta cuenta. Cada operación se vuelve a validar.</p>
      </div>
    </aside>
    {rail && grupoFlotante && flotante && <div className="menu-compacto" id={`menu-compacto-${grupoFlotante.id}`} ref={menuFlotante}
      role="group" aria-labelledby="menu-compacto-titulo" style={{ top: flotante.top }} onBlur={salirFlotante}>
      <p className="menu-compacto-titulo" id="menu-compacto-titulo">{grupoFlotante.titulo}</p>
      <ul>
        {grupoFlotante.enlaces.filter(e => !e.fusionadoEn || !grupoFlotante.enlaces.some(x => x.ruta === e.fusionadoEn)).map(e => <li key={e.ruta}>
          <NavLink to={e.ruta} className="menu-compacto-enlace"><Icono nombre={e.icono} tamano={18} />{e.etiqueta}</NavLink>
        </li>)}
      </ul>
    </div>}
    {ayuda && <div className="ayuda-rail" role="tooltip" style={{ top: ayuda.top }}>{ayuda.texto}</div>}
    {cajonAbierto && <div className="velo" aria-hidden="true" onClick={cerrarCajon} />}
    <div className="marco-principal" inert={cajonAbierto || undefined}>
      <header className="barra-superior">
        <button ref={hamburguesa} type="button" className="boton-icono hamburguesa" onClick={alternar} aria-controls="navegacion-principal"
          aria-expanded={movil ? cajonAbierto : !contraida}
          aria-label={movil ? (cajonAbierto ? 'Cerrar menú de navegación' : 'Abrir menú de navegación') : (contraida ? 'Expandir menú lateral' : 'Contraer menú lateral')}>
          <Icono nombre="menu" />
        </button>
        <img className="barra-isotipo solo-movil" src={ISOTIPO} alt="" width={28} height={28} />
        <div className="barra-contexto">
          {/* Raíz de ubicación única para todas las vistas internas (sustituye los enlaces «Inicio» por página). */}
          {pathname !== '/acceso' && <Link to="/" className="barra-grupo barra-inicio" aria-current={pathname === '/' ? 'page' : undefined}>Inicio</Link>}
          {contexto.grupo && <span className="barra-grupo">{contexto.grupo}</span>}
          <span className="barra-titulo">{contexto.titulo}</span>
        </div>
        <MenuSesion />
      </header>
      {import.meta.env.VITE_GAMW_ENTORNO_DEMO === 'true' ? <div className="ct-entorno">Entorno de demostración</div>
        : entornoPruebas && <div className="ct-entorno">Entorno de pruebas · Datos sintéticos</div>}
      <div className="contenido" id="contenido" tabIndex={-1}>
        <GuardiaRuta />
      </div>
    </div>
  </div>;
}

/**
 * Una vista interna se monta solo con acceso confirmado por el servidor. Si el acceso no está
 * confirmado (denegación previa, verificación pendiente o falla técnica), se vuelve a consultar en
 * cada navegación: una concesión otorgada durante la sesión se refleja sin reingresar. Solo un 403
 * explícito produce la página de denegación; un fallo de red monta la vista, que informa su propio
 * error. El servidor sigue validando cada lectura y operación de la vista.
 */
function GuardiaRuta() {
  const { pathname, key } = useLocation();
    const { accesos, verificar, efectivas } = useCapacidades();
  const destino = enlaceDeRuta(pathname);
  // La verificación se asocia a ruta + clave: una navegación externa a React Router (history.pushState sin
  // estado) llega con clave «default» y no debe reutilizar el resultado de otra ruta.
  const navegacion = `${pathname}#${key}`;
  const [fresco, setFresco] = useState<{ navegacion: string; estado: EstadoAcceso } | null>(null);
  const previo = useRef(accesos[pathname]); previo.current = accesos[pathname];
  useEffect(() => {
     if (!destino?.enlace.comprobaciones || (previo.current === 'permitido' && !efectivas?.rbacQaHabilitado)) return;
    let vigente = true;
    void verificar(destino.enlace).then(estado => { if (vigente) setFresco({ navegacion, estado }); });
    return () => { vigente = false; };
    // Se verifica en cada navegación (ruta y clave de ubicación).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navegacion, verificar]);
  if (!destino?.enlace.comprobaciones) return <Outlet />;
  const confirmado = fresco?.navegacion === navegacion ? fresco.estado : undefined;
  const estado = confirmado ?? accesos[pathname];
  if (estado === 'denegado' && confirmado) return <SinAutorizacion titulo={destino.enlace.etiqueta} grupo={destino.grupo.id} ruta={pathname} />;
  // Un acceso previamente confirmado se muestra mientras se revalida; una denegación previa se revalida antes de decidir.
  if (estado === 'permitido' || estado === 'sin-verificar') return <Outlet />;
  return <main className="pagina pagina-estado"><p className="verificando-vista" role="status">Verificando autorización con el servidor…</p></main>;
}

function SinAutorizacion({ titulo, grupo, ruta }: { titulo: string; grupo: string; ruta: string }) {
  const mensaje = ruta === '/bitacora'
    ? 'La consulta de auditoría está pendiente de habilitación institucional.'
    : grupo === 'empresa'
      ? 'Su cuenta no tiene una concesión de periodo vigente que autorice esta vista.'
      : 'No tiene autorización municipal para consultar esta vista.';
  return <main className="pagina pagina-estado">
    <section className="tarjeta estado-acceso" aria-labelledby="titulo-sin-autorizacion">
      <span className="estado-acceso-icono estado-acceso-denegado"><Icono nombre="escudo" tamano={28} /></span>
      <p className="antetitulo">Acceso restringido · {titulo}</p>
      <h1 id="titulo-sin-autorizacion">Sin autorización para esta vista</h1>
      <p role="alert" className="estado-acceso-mensaje">{mensaje}</p>
      <p className="texto-secundario">Si su función requiere este acceso, solicite una revisión a la administración institucional.</p>
      <div className="acciones"><Link to="/" className="boton boton-primario">Volver al panel principal</Link></div>
    </section>
  </main>;
}

function MenuSesion() {
  const { sesion, cerrar } = useSesionActual();
  const navegar = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => { if (!raiz.current?.contains(e.target as Node)) setAbierto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAbierto(false); boton.current?.focus(); } };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
  }, [abierto]);

  if (!sesion) return null;

  return <div className="menu-sesion" ref={raiz}>
    <button ref={boton} type="button" className="menu-sesion-boton" aria-expanded={abierto} aria-controls="menu-sesion-panel"
      onClick={() => setAbierto(!abierto)}>
      <span className="avatar" aria-hidden="true">{sesion.nombreUsuario.charAt(0).toUpperCase()}</span>
      <span className="menu-sesion-cuenta"><span className="visualmente-oculto">Cuenta: </span>{sesion.nombreUsuario}</span>
      <Icono nombre="abajo" tamano={16} />
    </button>
    {abierto && <div className="menu-sesion-panel" id="menu-sesion-panel" role="group" aria-label="Sesión actual">
      <p className="menu-sesion-etiqueta">Sesión autenticada</p>
      <p className="menu-sesion-nombre">{sesion.nombreUsuario}</p>
      <p className="texto-secundario">Vence: {fechaHoraBolivia(sesion.expiraEn)} (hora de Bolivia)</p>
      <p className="texto-secundario">Se conserva solo en la memoria de esta pestaña.</p>
      <div className="menu-sesion-acciones">
        <Link to="/acceso" className="menu-sesion-opcion" onClick={() => setAbierto(false)}><Icono nombre="escudo" tamano={18} />Detalle de la sesión</Link>
        <button type="button" className="menu-sesion-opcion" onClick={() => { setAbierto(false); cerrar(); navegar('/acceso'); }}>
          <Icono nombre="salir" tamano={18} />Cerrar sesión
        </button>
      </div>
    </div>}
  </div>;
}

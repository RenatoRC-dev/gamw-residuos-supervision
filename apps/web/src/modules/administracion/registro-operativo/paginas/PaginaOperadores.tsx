import { useCapacidades } from '../../../../app/capacidades';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { apiRegistroOperativo as api, type EmpresaOperadora, type PeriodoServicio } from '../api/registroOperativo';
import './operadores.css';
import { PersonalEmpresa } from '../componentes/PersonalEmpresa';
import { SeccionVehiculos } from '../componentes/SeccionVehiculos';
import { Icono } from '../../../../shared/ui/Icono';
import { EncabezadoPagina } from '../../../../shared/ui/Institucional';
import { Pestanas } from '../../../../shared/ui/Pestanas';
import { esDenegacion } from '../../../../shared/api/http';

const opcional = (valor: FormDataEntryValue | null) => String(valor ?? '').trim() || null;
const texto = (datos: FormData, clave: string) => String(datos.get(clave) ?? '');
type Seccion = 'general' | 'periodos' | 'personal' | 'vehiculos';

// CU-04/05/06/07. Las escrituras no tienen una señal previa de autorización en la API: los formularios
// se ofrecen bajo pedido y el servidor decide (403 visible). Una LECTURA denegada (403 confirmado)
// oculta los datos y formularios de esa sección.
export function PaginaOperadores() {
  const { efectivas } = useCapacidades();
  const puedeEmpresa = efectivas?.municipales.includes('EMPRESAS_GESTIONAR') === true;
  const puedePeriodo = efectivas?.municipales.includes('PERIODOS_GESTIONAR') === true;
  const [empresas, setEmpresas] = useState<EmpresaOperadora[]>([]);
  const [empresaId, setEmpresaId] = useState('');
  // Al elegir una empresa, su ficha recibe el foco; en pantallas estrechas se lleva a la vista (nunca queda oculta al final).
  const refDetalle = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = refDetalle.current; if (!empresaId || !el) return;
    el.focus({ preventScroll: true });
    if (typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 1199px)').matches && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'start' });
  }, [empresaId]);
  const [empresaEditada, setEmpresaEditada] = useState<EmpresaOperadora | null>(null);
  const [periodos, setPeriodos] = useState<PeriodoServicio[]>([]);
  const [periodoEditado, setPeriodoEditado] = useState<PeriodoServicio | null>(null);
  const [revision, setRevision] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [claveEmpresa, setClaveEmpresa] = useState(0);
  const [clavePeriodo, setClavePeriodo] = useState(0);
  // Formularios bajo pedido (contextuales).
  const [formEmpresa, setFormEmpresa] = useState(false);
  const [formPeriodo, setFormPeriodo] = useState(false);
  const [seccion, setSeccion] = useState<Seccion>('general');
  const [busquedaEmpresa, setBusquedaEmpresa] = useState(''), [estadoEmpresas, setEstadoEmpresas] = useState('todas');

  // Cada sección se carga por separado: los permisos municipales son independientes (EMPRESAS_*, PERIODOS_*, PERSONAS_*,
  // VEHICULOS_*). Que falte uno no debe ocultar las secciones autorizadas; cada falta se informa en su propia sección.
  const [errorEmpresas, setErrorEmpresas] = useState(''), [empresasDenegadas, setEmpresasDenegadas] = useState(false);
  const [errorPeriodos, setErrorPeriodos] = useState(''), [periodosDenegados, setPeriodosDenegados] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    setCargando(true);
    api.empresas(abort.signal).then(e=>{if(!abort.signal.aborted){setEmpresas(e);setErrorEmpresas('');setEmpresasDenegadas(false);}})
      .catch(e=>{if(!abort.signal.aborted){setEmpresas([]);setEmpresasDenegadas(esDenegacion(e));setErrorEmpresas(e instanceof Error?e.message:'No se pudo cargar empresas.');}})
      .finally(() => { if (!abort.signal.aborted) setCargando(false); });
    return () => abort.abort();
  }, [revision]);

  useEffect(() => {
    const abort = new AbortController();
    setPeriodos([]);setErrorPeriodos('');setPeriodosDenegados(false);
    if(empresaId)api.periodos(empresaId,abort.signal).then(p=>{if(!abort.signal.aborted)setPeriodos(p);}).catch(e=>{if(!abort.signal.aborted){setErrorPeriodos(e instanceof Error?e.message:'No se pudo cargar períodos.');setPeriodosDenegados(esDenegacion(e));}});
    return () => abort.abort();
  }, [empresaId, revision]);

  useEffect(() => {
    setPeriodoEditado(null);setFormPeriodo(false);
    setClavePeriodo(c => c + 1);
  }, [empresaId]);

  async function ejecutar(accion: () => Promise<void>) {
    setGuardando(true); setError(''); setMensaje('');
    try { await accion(); setRevision(r => r + 1); setMensaje('Cambios guardados.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo completar la operación.'); }
    finally { setGuardando(false); }
  }
  const abrirEmpresa = (e: EmpresaOperadora | null) => { setEmpresaEditada(e); setFormEmpresa(true); setClaveEmpresa(c => c + 1); };
  const cerrarEmpresa = () => { setEmpresaEditada(null); setFormEmpresa(false); setClaveEmpresa(c => c + 1); };
  const abrirPeriodo = (p: PeriodoServicio | null) => { setPeriodoEditado(p); setFormPeriodo(true); setClavePeriodo(c => c + 1); };
  const cerrarPeriodo = () => { setPeriodoEditado(null); setFormPeriodo(false); setClavePeriodo(c => c + 1); };

  function guardarEmpresa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    void ejecutar(async () => {
      const entrada = { nit: opcional(datos.get('nit')), razonSocial: texto(datos, 'razonSocial'), nombreComercial: opcional(datos.get('nombreComercial')) };
      const empresa = empresaEditada ? await api.actualizarEmpresa(empresaEditada.id, entrada) : await api.crearEmpresa(entrada);
      if (!empresaEditada) setSeccion('general');
      setEmpresaId(empresa.id); cerrarEmpresa();
    });
  }
  function guardarPeriodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    void ejecutar(async () => {
      const entrada = { fechaInicio: texto(datos, 'fechaInicio'), fechaFin: texto(datos, 'fechaFin') };
      if (periodoEditado) await api.actualizarPeriodo(empresaId, periodoEditado.id, entrada);
      else await api.crearPeriodo(empresaId, entrada);
      cerrarPeriodo();
    });
  }
  const empresaSeleccionada = empresas.find(e => e.id === empresaId);
  const ocupado = cargando || guardando;
  const estado = (activo: boolean, femenino = false) =>
    <span className={`chip ${activo ? 'chip-exito' : 'chip-neutro'}`}>{activo ? (femenino ? 'Activa' : 'Activo') : (femenino ? 'Inactiva' : 'Inactivo')}</span>;
  const nota = (prefijo: string, detalle: string) => <p role="note" className="aviso aviso-advertencia">{prefijo}: {detalle}</p>;
  const empresasVisibles = empresas.filter(e => [e.razonSocial, e.nombreComercial, e.nit].filter(Boolean).join(' ').toLocaleLowerCase('es').includes(busquedaEmpresa.trim().toLocaleLowerCase('es'))
    && (estadoEmpresas === 'todas' || e.activo === (estadoEmpresas === 'activas')));

  const panelGeneral = empresaSeleccionada && <section aria-labelledby="general-titulo" className="bloque-registro">
    <h3 id="general-titulo" className="visualmente-oculto">Datos generales</h3>
    <dl className="lista-datos lista-datos-compacta">
      <div><dt>Razón social</dt><dd>{empresaSeleccionada.razonSocial}</dd></div>
      <div><dt>Nombre comercial</dt><dd>{empresaSeleccionada.nombreComercial ?? 'Sin nombre comercial'}</dd></div>
      <div><dt>NIT</dt><dd>{empresaSeleccionada.nit ?? 'No registrado'}</dd></div>
      <div><dt>Estado</dt><dd>{estado(empresaSeleccionada.activo, true)}</dd></div>
    </dl>
    <p className="texto-secundario">Desactivar la empresa conserva sus periodos, vínculos y jornadas. Use las pestañas para gestionar cada registro.</p>
  </section>;

  const panelPeriodos = <section aria-labelledby="periodos-titulo" className="bloque-registro">
    <div className="panel-cabecera">
      <h3 id="periodos-titulo">Periodos de servicio</h3>
      {!periodosDenegados && puedePeriodo && !formPeriodo && <button type="button" className="boton boton-secundario boton-compacto" onClick={() => abrirPeriodo(null)}>
        <Icono nombre="calendario" tamano={16} />Nuevo periodo</button>}
    </div>
    {errorPeriodos && nota('Periodos no disponibles', errorPeriodos)}
    {!periodosDenegados && <>
      <p className="texto-secundario">Se conservan los periodos históricos (activos e inactivos). Los periodos pueden coexistir: no se aplica una política de solapamiento.</p>
      {!periodos.length && !errorPeriodos && <p className="estado-vacio-texto">Sin periodos registrados para esta empresa.</p>}
      <ul className="lista-registros">{periodos.map(p => <li key={p.id} className={periodoEditado?.id === p.id ? 'fila-seleccionada' : undefined}>
        <span className="fila-registro-texto">{p.fechaInicio} — {p.fechaFin} · {estado(p.activo)}</span>
        <span className="fila-acciones">
          {puedePeriodo && <button className="boton-tabla" onClick={() => abrirPeriodo(p)}>Editar periodo</button>}
          {puedePeriodo && <button className="boton-tabla" onClick={() => void ejecutar(async () => { await api.estadoPeriodo(empresaId, p.id, !p.activo); })}>{p.activo ? 'Desactivar periodo' : 'Activar periodo'}</button>}
        </span>
      </li>)}</ul>
      {puedePeriodo && formPeriodo && <form key={`periodo-${empresaId}-${clavePeriodo}`} onSubmit={guardarPeriodo} aria-label="Datos de periodo" className="formulario-registro">
        <h4>{periodoEditado ? `Editar periodo ${periodoEditado.fechaInicio} — ${periodoEditado.fechaFin}` : 'Nuevo periodo de servicio'}</h4>
        <div className="formulario-linea">
          <label>Inicio del periodo<input name="fechaInicio" type="date" required defaultValue={periodoEditado?.fechaInicio ?? ''} /></label>
          <label>Fin del periodo<input name="fechaFin" type="date" required defaultValue={periodoEditado?.fechaFin ?? ''} /></label>
        </div>
        <div className="acciones-formulario">
          <button type="submit" className="boton boton-primario">{periodoEditado ? 'Guardar periodo' : 'Crear periodo'}</button>
          <button type="button" className="boton boton-texto" onClick={cerrarPeriodo}>{periodoEditado ? 'Cancelar edición de periodo' : 'Cancelar'}</button>
        </div>
      </form>}
    </>}
  </section>;

  // Contratos conservados: etiquetas, nombres de botones, regiones y texto de cada fila («inicio — fin · Estado»).
  return <main className="pagina operadores">
    <EncabezadoPagina seccion="Administración" titulo="Registro de operadores" descripcion="Consulte las empresas, sus períodos de servicio y los recursos vinculados."/>
    {error && <p role="alert" className="aviso aviso-error">{error}</p>}
    {(cargando || guardando || mensaje) && <p role="status" className={mensaje && !cargando && !guardando ? 'aviso aviso-exito' : 'estado-carga'}>{guardando ? 'Guardando…' : cargando ? 'Cargando…' : mensaje}</p>}
    <fieldset disabled={ocupado} className="registro-operativo"><legend className="visualmente-oculto">Administración del registro operativo</legend>
      <div className="ct-maestro ct-maestro-ancho" data-detalle={empresaSeleccionada ? 'abierto' : undefined}>
      <div className="operadores-rejilla">
        <section aria-labelledby="empresas-titulo" className="tarjeta bloque-registro">
          <div className="panel-cabecera">
            <h2 id="empresas-titulo">Empresas operadoras {empresas.length > 0 && <span className="chip chip-neutro">{empresas.length}</span>}</h2>
            {!empresasDenegadas && puedeEmpresa && !formEmpresa && <button type="button" className="boton boton-secundario boton-compacto" onClick={() => abrirEmpresa(null)}>
              <Icono nombre="edificio" tamano={16} />Nueva empresa</button>}
          </div>
          <p className="texto-secundario ayuda-registro">Seleccione una empresa para consultar sus períodos y recursos.</p>
          {!empresasDenegadas && empresas.length > 0 && <div className="filtros-empresas" role="search" aria-label="Filtrar empresas cargadas">
            <label>Buscar empresas<input type="search" value={busquedaEmpresa} onChange={e => setBusquedaEmpresa(e.target.value)} placeholder="Razón social, nombre comercial o NIT" /></label>
            <label>Estado de las empresas<select value={estadoEmpresas} onChange={e => setEstadoEmpresas(e.target.value)}><option value="todas">Todos los estados</option><option value="activas">Activas</option><option value="inactivas">Inactivas</option></select></label>
          </div>}
          {errorEmpresas && nota('Empresas no disponibles', errorEmpresas)}
          {empresas.length > 0 && empresasVisibles.length === 0 && <p className="estado-vacio-texto">No hay empresas que coincidan con los filtros.</p>}
          {empresasVisibles.length > 0 && <div className="tabla-contenedor"><table className="tabla tabla-empresas">
            <thead><tr><th scope="col">Razón social</th><th scope="col">NIT</th><th scope="col">Estado</th><th scope="col"><span className="visualmente-oculto">Acciones</span></th></tr></thead>
            <tbody>{empresasVisibles.map(e => <tr key={e.id} className={e.id === empresaId ? 'fila-seleccionada' : undefined}>
              <td data-etiqueta="Razón social">{e.razonSocial}</td><td data-etiqueta="NIT">{e.nit ?? 'Sin NIT'}</td><td data-etiqueta="Estado">{estado(e.activo, true)}</td><td className="celda-acciones" data-etiqueta="Acciones">
                <button className="boton-tabla boton-tabla-principal" aria-pressed={e.id === empresaId} onClick={() => { setEmpresaId(e.id); setError(''); }}>Seleccionar empresa</button>
                {puedeEmpresa && <button className="boton-tabla" onClick={() => abrirEmpresa(e)}>Editar empresa</button>}
                {puedeEmpresa && <button className="boton-tabla" onClick={() => void ejecutar(async () => { await api.estadoEmpresa(e.id, !e.activo); })}>{e.activo ? 'Desactivar empresa' : 'Activar empresa'}</button>}
              </td></tr>)}</tbody></table></div>}
          {!empresas.length && !errorEmpresas && !cargando && <p className="estado-vacio-texto">No hay empresas registradas.</p>}
          {puedeEmpresa && formEmpresa && <form key={`empresa-${claveEmpresa}`} onSubmit={guardarEmpresa} aria-label="Datos de empresa" className="formulario-registro">
            <h3>{empresaEditada ? 'Editar empresa' : 'Registrar empresa'}</h3>
            <div className="campos-rejilla">
              <label>Razón social<input name="razonSocial" required defaultValue={empresaEditada?.razonSocial ?? ''} /></label>
              <label>NIT<input name="nit" defaultValue={empresaEditada?.nit ?? ''} /></label>
              <label>Nombre comercial<input name="nombreComercial" defaultValue={empresaEditada?.nombreComercial ?? ''} /></label>
            </div>
            <div className="acciones-formulario">
              <button type="submit" className="boton boton-primario">{empresaEditada ? 'Guardar empresa' : 'Crear empresa'}</button>
              <button type="button" className="boton boton-texto" onClick={cerrarEmpresa}>{empresaEditada ? 'Cancelar edición de empresa' : 'Cancelar'}</button>
            </div>
          </form>}
        </section>

      </div>
      {empresaSeleccionada ? <section ref={refDetalle} tabIndex={-1} aria-labelledby="empresa-seleccionada-titulo" className="tarjeta empresa-detalle">
        <div className="empresa-detalle-cabecera">
          <span className="tarjeta-area-icono"><Icono nombre="edificio" /></span>
          <div><h2 id="empresa-seleccionada-titulo">Empresa seleccionada: {empresaSeleccionada.razonSocial}</h2>
            <p className="texto-secundario">{empresaSeleccionada.nombreComercial ?? 'Sin nombre comercial'} · NIT {empresaSeleccionada.nit ?? 'no registrado'} · {empresaSeleccionada.activo ? 'Activa' : 'Inactiva'}</p></div>
        </div>
        <Pestanas id="empresa" etiqueta={`Registros de ${empresaSeleccionada.razonSocial}`} activa={seccion} alCambiar={s => setSeccion(s as Seccion)} pestanas={[
          { id: 'general', titulo: 'General', contenido: panelGeneral },
          { id: 'periodos', titulo: 'Periodos', resumen: periodosDenegados ? undefined : periodos.length, contenido: panelPeriodos },
          { id: 'personal', titulo: 'Personal', contenido: seccion==='personal'?<PersonalEmpresa key={empresaId} empresaId={empresaId}/>:null },
          { id: 'vehiculos', titulo: 'Vehículos', contenido: <SeccionVehiculos key={empresaId} empresaId={empresaId} empresaNombre={empresaSeleccionada.razonSocial} /> },
        ]} />
      </section> : !empresasDenegadas && <div className="tarjeta estado-vacio"><span className="estado-acceso-icono"><Icono nombre="edificio" tamano={26} /></span>
        <div><h2>Sin empresa seleccionada</h2><p className="texto-secundario">Seleccione o registre una empresa para gestionar sus periodos, personal y vehículos.</p></div></div>}
      </div>
    </fieldset>
  </main>;
}

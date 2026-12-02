import { useMemo, useRef, useState } from 'react';
import type { Opciones } from '../api/administracion';
import type { RolQa } from '../api/rbacQa';
import { apiCuentas, correoValido, type CuentaCreada } from '../api/cuentas';
import { apiDirectorio, apiPersonal, type DirectorioPersonal, type FilaDirectorio } from '../../registro-operativo/api/personal';
import { apiRegistroOperativo as registro, type DatosPersona } from '../../registro-operativo/api/registroOperativo';
import { EstadoAccesoChip, FormularioPersona, PasosVinculo, VINCULO_VACIO, fallo, validarVinculo, visible } from '../../registro-operativo/componentes/PersonaPaneles';
import { ErrorHttp } from '../../../../shared/api/http';
import { PanelLateral } from '../../../../shared/ui/PanelLateral';
import { Boton, Campo, Notificacion } from '../../../../shared/ui/Institucional';
import { Icono } from '../../../../shared/ui/Icono';
import { descripcionPerfil, nombrePerfil } from './modeloAcceso';
import { CredencialRevelada } from './CredencialTemporal';

// Alta guiada: PERSONA → CUENTA → PERFIL DE ACCESO → VÍNCULO OPERATIVO (opcional) → REVISIÓN.
// V26: la cuenta usa el correo normalizado como usuario; el servidor genera la contraseña temporal y la devuelve
// una sola vez. El perfil se valida en el servidor (facultades, ámbito, vínculo); aquí solo se ofrecen los elegibles.
type PersonaElegida = { modo: 'existente'; id: string; nombre: string; documento?: string } | { modo: 'nueva'; datos: DatosPersona };
const PASOS = ['Persona', 'Cuenta', 'Perfil y ámbito', 'Confirmación'] as const;
type Paso = typeof PASOS[number];
const nombreDatos = (d: DatosPersona) => [d.nombres, d.apellidoPaterno, d.apellidoMaterno].filter(Boolean).join(' ');

export function NuevoUsuario({ opciones, roles, datos, personaInicial, alCerrar, abrirCuenta, hecho }: {
  token?: string; opciones: Opciones; roles: RolQa[]; datos: DirectorioPersonal; personaInicial?: { id: string; nombre: string };
  alCerrar: () => void; abrirCuenta: (id: string) => void; hecho: (mensaje: string) => void }) {
  const cap = datos.capacidades, puedeCrear = !!cap.crearCuentas;
  const [paso, setPaso] = useState<Paso>(personaInicial ? 'Cuenta' : 'Persona');
  const [persona, setPersona] = useState<PersonaElegida | null>(personaInicial ? { modo: 'existente', ...personaInicial } : null);
  const [documento, setDocumento] = useState(''), [busqueda, setBusqueda] = useState<{ estado: 'nada' | 'buscando' | 'encontrada' | 'nueva'; fila?: FilaDirectorio }>({ estado: 'nada' });
  const [crearCuenta, setCrearCuenta] = useState(puedeCrear), [correo, setCorreo] = useState('');
  const [ambito, setAmbito] = useState(''), [rolId, setRolId] = useState('');
  const [empresarial, setEmpresarial] = useState(false);
  const [conVinculo, setConVinculo] = useState(false), [vinculo, setVinculo] = useState(VINCULO_VACIO);
  const [motivo, setMotivo] = useState(''), [errores, setErrores] = useState<Record<string, string>>({}), [error, setError] = useState(''), [ocupado, setOcupado] = useState(false);
  const [resultado, setResultado] = useState<{ cuenta: CuentaCreada; mensaje: string } | null>(null);
  const progreso = useRef<{ personaId?: string; alta?: string; vinculo?: string; vinculoHecho?: boolean; solicitudCuenta?: string }>({});

  const asignaPerfil = crearCuenta && opciones.puedeAdministrarPermisos && roles.length > 0;
  const pasos = useMemo(() => [...PASOS], []);
  const indice = pasos.indexOf(paso);
  const ambitos = [...new Map(opciones.facultades.filter(f => f.periodoServicioId).map(f => [f.periodoServicioId!, f])).values()];
  // Municipal: perfiles municipales. Empresa (período): perfiles de empresa u operativos. El servidor revalida las facultades.
  const elegibles = roles.filter(r => !r.protegido && (ambito ? ['PERIODO', 'ASIGNACION'].includes(r.alcance) : r.alcance === 'MUNICIPAL')
    && r.permisos.every(p => opciones.facultades.some(f => f.permiso === p && f.periodoServicioId === (ambito || null))));
  const rol = roles.find(r => r.id === rolId);
  const etiquetaAmbito = (p: string) => { if (!p) return 'Municipal'; const f = ambitos.find(x => x.periodoServicioId === p); return f ? `${visible(f.empresa ?? '')} · ${f.fechaInicio} — ${f.fechaFin}` : 'Período autorizado'; };
  const nombrePersona = persona ? persona.modo === 'existente' ? visible(persona.nombre) : nombreDatos(persona.datos) : '';
  const empresaVinculo = datos.empresas.find(e => e.id === vinculo.empresa)?.razonSocial;

  async function buscarDocumento() {
    const d = documento.trim(); if (!d) { setErrores({ documento: 'Indique el documento de identidad.' }); return; }
    setErrores({}); setError(''); setBusqueda({ estado: 'buscando' }); setPersona(null);
    try {
      const r = await apiDirectorio.listar({ buscar: d, empresa: '', funcion: '', acceso: '', desde: 0 });
      const fila = r.registros.find(x => x.documento.trim().toLowerCase() === d.toLowerCase());
      if (fila) { setBusqueda({ estado: 'encontrada', fila }); if (!fila.cuentas?.length && fila.activo) setPersona({ modo: 'existente', id: fila.id, nombre: fila.nombre, documento: fila.documento }); }
      else setBusqueda({ estado: 'nueva' });
    } catch (e) { setBusqueda({ estado: 'nada' }); setError(fallo(e)); }
  }
  function validar(p: Paso) {
    const e: Record<string, string> = {};
    if (p === 'Persona' && !persona) e.persona = 'Seleccione una persona existente o registre sus datos.';
    if (p === 'Cuenta' && crearCuenta && !correoValido(correo)) e.correo = 'Indique un correo electrónico válido, por ejemplo nombre@warnes.gob.bo.';
    if (p === 'Perfil y ámbito' && empresarial && (!ambito || !rolId)) e.perfil = 'Seleccione el período autorizado y un perfil de empresa.';
    if (p === 'Perfil y ámbito' && empresarial && conVinculo) Object.assign(e, validarVinculo(vinculo));
    if (p === 'Perfil y ámbito' && empresarial && persona?.modo === 'nueva' && !conVinculo)
      e.vinculoRequerido = 'Un perfil de empresa exige que la persona esté vinculada a la empresa del período. Agregue el vínculo.';
    if (p === 'Confirmación' && !motivo.trim()) e.motivo = 'Indique el motivo del alta.';
    setErrores(e); return !Object.keys(e).length;
  }
  const ir = (delta: number) => { if (delta > 0 && !validar(paso)) return; setError(''); setPaso(pasos[Math.max(0, Math.min(pasos.length - 1, indice + delta))]); };

  async function confirmar() {
    if (!persona || !validar('Confirmación')) return;
    setOcupado(true); setError('');
    const pr = progreso.current, m = motivo.trim(), vincular = conVinculo && cap.vincular;
    let etapa = 'la persona';
    try {
      if (!pr.personaId) {
        if (persona.modo === 'existente') pr.personaId = persona.id;
        else if (vincular) { pr.alta ??= crypto.randomUUID(); pr.personaId = (await apiPersonal.alta(vinculo.empresa, { solicitudId: pr.alta, persona: persona.datos, motivo: m })).id; }
        else pr.personaId = (await registro.crearPersona(persona.datos)).id;
      }
      if (vincular && !pr.vinculoHecho) { etapa = 'el vínculo operativo'; pr.vinculo ??= crypto.randomUUID();
        await apiPersonal.incorporar(vinculo.empresa, { solicitudId: pr.vinculo, personaId: pr.personaId, periodoReferenciaId: vinculo.periodo, fechaInicio: vinculo.inicio, fechaFin: vinculo.fin, funcionOperativaIds: vinculo.funciones, motivo: m });
        pr.vinculoHecho = true; }
      if (!crearCuenta) { hecho(`${nombrePersona}: persona registrada; sin cuenta de acceso.`); return; }
      etapa = 'la cuenta';
      pr.solicitudCuenta ??= crypto.randomUUID();
      // Alta y perfil en una sola transacción del servidor: o se crean ambos, o ninguno.
      const cuenta = await apiCuentas.crearMunicipal({ solicitudId: pr.solicitudCuenta, personaId: pr.personaId, correo: correo.trim(), rolId: rolId || null, periodoServicioId: rolId && ambito ? ambito : null, motivo: m });
      setResultado({ cuenta, mensaje: `Usuario ${cuenta.nombreUsuario} creado para ${nombrePersona}${rol ? ` con el perfil ${nombrePerfil(rol)}` : ''}.` });
    } catch (e) {
      const ya = [pr.personaId && persona.modo === 'nueva' && 'la persona', pr.vinculoHecho && 'el vínculo operativo'].filter(Boolean).join(' y ');
      setError(`No se pudo registrar ${etapa}: ${fallo(e)}${ya ? ` Ya quedó registrado: ${ya}. Puede corregir y reintentar sin duplicarlo.` : ''}`);
      if (e instanceof ErrorHttp && e.estado < 500 && etapa === 'la cuenta') pr.solicitudCuenta = undefined;
      if (etapa === 'la cuenta' && e instanceof ErrorHttp && e.estado === 409) setPaso('Cuenta');
    } finally { setOcupado(false); }
  }

  if (resultado) return <PanelLateral titulo="Usuario creado" alCerrar={() => hecho(resultado.mensaje)} ancho="amplio"
    pie={<Boton variante="primario" onClick={() => hecho(resultado.mensaje)}>Listo</Boton>}>
    {resultado.cuenta.contrasenaTemporal
      ? <CredencialRevelada usuario={resultado.cuenta.nombreUsuario} contrasena={resultado.cuenta.contrasenaTemporal} />
      : <Notificacion tipo="aviso">La cuenta {resultado.cuenta.nombreUsuario} ya había sido creada con esta solicitud. Si no conserva la contraseña temporal, reemítala desde la ficha de la persona.</Notificacion>}
    <p className="ct-nota">Estado: primer acceso pendiente. La persona deberá cambiar la contraseña al ingresar.</p>
  </PanelLateral>;

  return <PanelLateral titulo={personaInicial ? 'Crear acceso' : 'Nuevo usuario'} ocupado={ocupado} ancho="amplio" alCerrar={alCerrar}
    subtitulo={<ol className="ct-pasos-asistente" aria-label="Pasos">{pasos.map((p, i) => <li key={p} aria-current={p === paso ? 'step' : undefined} className={i < indice ? 'hecho' : undefined}>{p}</li>)}</ol>}
    pie={<>{indice > 0 && !(personaInicial && paso === 'Cuenta') && <Boton variante="terciario" disabled={ocupado} onClick={() => ir(-1)}>Atrás</Boton>}<span className="separador" />
      <Boton variante="terciario" disabled={ocupado} onClick={alCerrar}>Cancelar</Boton>
      {paso === 'Confirmación' ? <Boton variante="primario" ocupado={ocupado} onClick={() => void confirmar()}>{crearCuenta ? 'Crear usuario' : 'Registrar persona'}</Boton>
        : <Boton variante="primario" disabled={paso === 'Persona' && !persona} onClick={() => ir(1)}>Continuar</Boton>}</>}>
    {error && <Notificacion tipo="error">{error}</Notificacion>}

    {paso === 'Persona' && <div className="ct-paso">
      <p className="ct-paso-intro">Busque primero por documento: cada persona se registra una sola vez y puede tener como máximo una cuenta.</p>
      <form className="ct-buscador-documento" onSubmit={e => { e.preventDefault(); void buscarDocumento(); }}>
        <Campo etiqueta="Documento de identidad" obligatorio><input value={documento} onChange={e => { setDocumento(e.target.value); setBusqueda({ estado: 'nada' }); setPersona(null); }} aria-invalid={!!errores.documento} autoFocus /></Campo>
        <Boton type="submit" icono="revision" ocupado={busqueda.estado === 'buscando'}>Buscar</Boton>
      </form>
      {errores.documento && <small className="ct-error-campo" role="alert">{errores.documento}</small>}
      {busqueda.estado === 'encontrada' && busqueda.fila && <div className={`ct-tarjeta-persona ${persona ? 'seleccionada' : ''}`}>
        <span className="ct-avatar" aria-hidden="true">{busqueda.fila.nombre.charAt(0)}</span>
        <div><strong>{visible(busqueda.fila.nombre)}</strong><small>Documento {busqueda.fila.documento}</small></div>
        <EstadoAccesoChip estado={busqueda.fila.estadoAcceso} />
        {busqueda.fila.cuentas?.length ? <div className="ct-tarjeta-persona-nota"><p>Esta persona ya tiene la cuenta <strong>{busqueda.fila.cuentas[0].nombreUsuario}</strong>. No se crea otra.</p>
          <Boton onClick={() => abrirCuenta(busqueda.fila!.cuentas![0].id)}>Abrir cuenta</Boton></div>
          : !busqueda.fila.activo ? <p className="ct-tarjeta-persona-nota">La identidad está inactiva y no puede recibir acceso.</p>
          : <p className="ct-tarjeta-persona-nota"><Icono nombre="correcto" tamano={16} />Persona existente seleccionada.</p>}
      </div>}
      {busqueda.estado === 'nueva' && (cap.gestionarPersonas
        ? <div className="ct-persona-nueva"><h3>No hay una persona con ese documento</h3><p className="texto-secundario">Registre sus datos; se guardarán al confirmar.</p>
          {persona?.modo === 'nueva'
            ? <div className="ct-tarjeta-persona seleccionada"><span className="ct-avatar" aria-hidden="true">{persona.datos.nombres.charAt(0)}</span><div><strong>{nombreDatos(persona.datos)}</strong><small>Documento {persona.datos.ci} · Nueva persona</small></div>
                <Boton variante="terciario" onClick={() => setPersona(null)}>Editar</Boton></div>
            : <FormularioPersona inicial={{ ci: documento.trim() }} documentoFijo ocupado={false} textoEnviar="Usar estos datos" enviar={d => setPersona({ modo: 'nueva', datos: d })} />}</div>
        : <Notificacion tipo="aviso">No se encontró la persona y su cuenta no está autorizada a registrar personas.</Notificacion>)}
    </div>}

    {paso === 'Cuenta' && <div className="ct-paso">
      <div className="ct-tarjeta-persona"><span className="ct-avatar" aria-hidden="true">{nombrePersona.charAt(0)}</span><div><strong>{nombrePersona}</strong><small>{persona?.modo === 'nueva' ? 'Nueva persona' : 'Persona registrada'}</small></div></div>
      {!puedeCrear ? <Notificacion tipo="aviso">Su cuenta no está autorizada a crear cuentas de acceso. Puede registrar a la persona{cap.vincular ? ' y su vínculo operativo' : ''}.</Notificacion>
        : <>
          <label className="ct-interruptor"><input type="checkbox" role="switch" checked={crearCuenta} onChange={e => { setCrearCuenta(e.target.checked); if (!e.target.checked) setRolId(''); }} /><span>Crear cuenta de acceso</span></label>
          {crearCuenta ? <>
            <Campo etiqueta="Correo electrónico de acceso" obligatorio ayuda="Debe ser único. Se guarda en minúsculas.">
              <input type="email" inputMode="email" autoComplete="off" maxLength={254} value={correo} onChange={e => setCorreo(e.target.value)} aria-invalid={!!errores.correo} />
              {errores.correo && <small className="ct-error-campo" role="alert">{errores.correo}</small>}</Campo>
            <p className="ct-nota">Al crear el usuario, el sistema generará una contraseña temporal que verá una sola vez. La persona deberá cambiarla en su primer ingreso.</p>
          </> : <p className="ct-nota">Solo se registrará a la persona; podrá crear su acceso más adelante.</p>}
        </>}
    </div>}

    {paso === 'Perfil y ámbito' && <div className="ct-paso">
      <fieldset className="ct-opciones-perfil"><legend>Ámbito del acceso</legend>
        <label><input type="radio" name="ambito" checked={!empresarial} onChange={() => { setEmpresarial(false); setAmbito(''); setRolId(''); setConVinculo(false); }} />Municipal</label>
        {cap.vincular && <label><input type="radio" name="ambito" checked={empresarial} onChange={() => { setEmpresarial(true); setAmbito(vinculo.periodo); setRolId(''); setConVinculo(true); }} />Empresa operadora</label>}
      </fieldset>
      {empresarial && <>
        <PasosVinculo empresas={datos.empresas} funciones={datos.funciones} estado={vinculo} mostrarRelacion={conVinculo}
          cambiar={c => { setVinculo(x => ({ ...x, ...c })); if (c.periodo !== undefined) { setAmbito(c.periodo); setRolId(''); } }} errores={errores} />
        <label className="casilla"><input type="checkbox" checked={conVinculo} onChange={e => setConVinculo(e.target.checked)} />Registrar un vínculo operativo para este período</label>
        {!conVinculo && <p className="ct-nota">La persona debe tener un vínculo vigente con esta empresa. El servidor lo comprobará.</p>}
        {errores.vinculoRequerido && <small role="alert">{errores.vinculoRequerido}</small>}
      </>}
      <fieldset className="ct-opciones-perfil"><legend>Perfil de acceso</legend>
        {!ambito && <label className={!rolId ? 'seleccionada' : undefined}><input type="radio" name="perfil" checked={!rolId} onChange={() => setRolId('')} /><span><strong>Sin perfil por ahora</strong><small>La cuenta no tendrá acceso administrativo hasta asignarle un perfil.</small></span></label>}
        {(asignaPerfil && (!empresarial || !!ambito) ? elegibles : []).map(r => <label key={r.id} className={rolId === r.id ? 'seleccionada' : undefined}><input type="radio" name="perfil" checked={rolId === r.id} onChange={() => setRolId(r.id)} />
          <span><strong>{nombrePerfil(r)}</strong><small>{descripcionPerfil(r)}</small></span><em>{new Set(r.permisos).size ? `${new Set(r.permisos).size} permisos` : 'Operativo'}</em></label>)}
      </fieldset>
      {!empresarial && <p className="ct-nota">El perfil Administrador municipal está protegido y requiere el procedimiento de habilitación autorizado.</p>}
      {!elegibles.length && <p className="ct-nota">No hay perfiles que su cuenta pueda asignar en este ámbito.</p>}
      {errores.perfil && <small className="ct-error-campo" role="alert">{errores.perfil}</small>}
    </div>}

    {paso === 'Confirmación' && <div className="ct-paso">
      <dl className="ct-revision">
        <div><dt>Persona</dt><dd>{nombrePersona}<small>{persona?.modo === 'nueva' ? `Nueva · Documento ${persona.datos.ci}` : 'Registrada'}</small></dd></div>
        <div><dt>Cuenta</dt><dd>{crearCuenta ? <>{correo.trim().toLowerCase()}<small>Usuario de acceso · contraseña temporal generada por el sistema</small></> : 'Persona registrada; sin cuenta de acceso'}</dd></div>
        {asignaPerfil && <div><dt>Perfil de acceso</dt><dd>{rol ? nombrePerfil(rol) : 'Sin perfil'}<small>{etiquetaAmbito(ambito)}</small></dd></div>}
        {cap.vincular && <div><dt>Vínculo operativo</dt><dd>{conVinculo ? visible(empresaVinculo ?? '') : 'Sin vínculo'}{conVinculo && <small>{vinculo.inicio} — {vinculo.fin} · {datos.funciones.filter(f => vinculo.funciones.includes(f.id)).map(f => f.nombre).join(', ')}</small>}</dd></div>}
      </dl>
      <Campo etiqueta="Motivo del alta" obligatorio><textarea rows={3} maxLength={4000} value={motivo} onChange={e => setMotivo(e.target.value)} aria-invalid={!!errores.motivo} />{errores.motivo && <small className="ct-error-campo" role="alert">{errores.motivo}</small>}</Campo>
    </div>}
    {errores.persona && <small className="ct-error-campo" role="alert">{errores.persona}</small>}
  </PanelLateral>;
}

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { apiDirectorio, apiPersonal, type DirectorioPersonal, type FichaPersona, type FilaDirectorio, type VinculoPersona } from '../api/personal';
import { apiRegistroOperativo as registro, type DatosPersona, type PeriodoServicio, type FuncionOperativa } from '../api/registroOperativo';
import { ErrorHttp } from '../../../../shared/api/http';
import { Boton, Busqueda, Campo, Carga, Notificacion } from '../../../../shared/ui/Institucional';
import { PanelLateral } from '../../../../shared/ui/PanelLateral';
import { fechaHoraBolivia } from '../../../../shared/ui/fecha';
import './persona-paneles.css';
import { apiCuentas } from '../../identidad/api/cuentas';
import { ReemitirCredencial } from '../../identidad/presentacion/CredencialTemporal';

// Paneles compartidos de persona (UX-02.7): ficha, vínculo operativo y formulario de identidad.
// Persona, cuenta, perfil y vínculo son conceptos distintos; el servidor autoriza cada escritura.
export const visible = (s: string) => s.replaceAll('SYNTHETIC QA DATA', 'Datos sintéticos de prueba');
const ACCESO = { SIN_CUENTA: ['Sin cuenta', 'sin'], PRIMER_ACCESO: ['Primer acceso pendiente', 'pendiente'], ACTIVA: ['Activa', 'activo'], DESACTIVADA: ['Suspendida', 'suspendido'], NO_AUTORIZADO: ['—', 'sin'] } as const;
export const fallo = (e: unknown) => e instanceof ErrorHttp
  ? e.estado === 403 ? 'Su cuenta no tiene autorización para esta operación.' : e.estado === 409 ? 'El registro ya existe o cambió. Revise los datos antes de reintentar.'
    : e.estado === 400 || e.estado === 404 ? e.message : 'No se pudo confirmar la operación. Sus datos se conservan; vuelva a intentarlo.'
  : 'No se pudo confirmar la operación. Sus datos se conservan; vuelva a intentarlo.';

export function EstadoAccesoChip({ estado }: { estado: FilaDirectorio['estadoAcceso'] }) {
  const [texto, clase] = ACCESO[estado];
  return estado === 'NO_AUTORIZADO' ? <span className="texto-secundario">—</span> : <span className={`ct-acceso ct-acceso-${clase}`}><span aria-hidden="true" />{texto}</span>;
}

/** Ficha de persona: identidad, vínculos operativos, cuentas e historial, con acciones según autorización. */
export function FichaPanel({ persona, capacidades, empresas, funciones, alCerrar, cambio, abrirCuenta, crearAcceso }: {
  persona: string; capacidades: DirectorioPersonal['capacidades']; empresas: DirectorioPersonal['empresas']; funciones: FuncionOperativa[];
  alCerrar: () => void; cambio: (t: string) => void; abrirCuenta?: (id: string) => void; crearAcceso?: (persona: string) => void }) {
  const [ficha, setFicha] = useState<FichaPersona | null>(null), [error, setError] = useState(''), [version, setVersion] = useState(0);
  const [modo, setModo] = useState<'ver' | 'editar' | 'vincular' | { vinculo: VinculoPersona }>('ver'), [mensaje, setMensaje] = useState(''), [ocupado, setOcupado] = useState(false);
  useEffect(() => { const a = new AbortController(); apiDirectorio.ficha(persona, a.signal).then(f => { if (!a.signal.aborted) setFicha(f); }).catch(e => { if (!a.signal.aborted) setError(fallo(e)); }); return () => a.abort(); }, [persona, version]);
  const hecho = (t: string) => { setMensaje(t); setModo('ver'); setVersion(v => v + 1); cambio(t); };
  async function actuar(accion: () => Promise<unknown>, t: string) { setOcupado(true); setError(''); try { await accion(); hecho(t); } catch (e) { setError(fallo(e)); } finally { setOcupado(false); } }
  const p = ficha?.persona, nombre = p ? visible([p.nombres, p.apellidoPaterno, p.apellidoMaterno].filter(Boolean).join(' ')) : '';
  if (modo === 'vincular' && p) return <VincularPanel persona={{ id: p.id, nombre }} empresas={empresas} funciones={funciones} alCerrar={() => setModo('ver')} hecho={hecho} />;
  return <PanelLateral titulo={nombre || 'Persona'} ocupado={ocupado} alCerrar={alCerrar} ancho="amplio"
    subtitulo={p && <><span>Documento {p.ci}</span>{!p.activo && <span className="ct-acceso ct-acceso-suspendido"><span aria-hidden="true" />Identidad inactiva</span>}{ficha && <EstadoAccesoChip estado={ficha.estadoAcceso} />}</>}>
    {mensaje && <Notificacion>{mensaje}</Notificacion>}{error && <Notificacion tipo="error">{error}</Notificacion>}
    {!ficha || !p ? (!error && <Carga />) : <>
      <Seccion titulo="Identidad" accion={capacidades.gestionarPersonas && modo === 'ver' && <Boton variante="terciario" onClick={() => setModo('editar')}>Editar</Boton>}>
        {modo === 'editar'
          ? <FormularioPersona inicial={p} ocupado={ocupado} enviar={d => actuar(() => registro.actualizarPersona(p.id, d), 'Datos personales actualizados.')} cancelar={() => setModo('ver')} />
          : <dl className="ct-datos"><div><dt>Nombres</dt><dd>{visible(p.nombres)}</dd></div><div><dt>Apellidos</dt><dd>{[p.apellidoPaterno, p.apellidoMaterno].filter(Boolean).join(' ') || '—'}</dd></div>
            <div><dt>Documento</dt><dd>{p.ci}</dd></div><div><dt>Teléfono</dt><dd>{p.telefono || '—'}</dd></div></dl>}
      </Seccion>
      {capacidades.consultarCuentas && <Seccion titulo="Cuenta de usuario">
        {ficha.cuentas.length
          ? <ul className="ct-lista-cuentas">{ficha.cuentas.map(c => <li key={c.id}><div><span className="ct-avatar" aria-hidden="true">{c.nombreUsuario.charAt(0).toUpperCase()}</span><div><strong>{c.nombreUsuario}</strong>
              <small>{c.perfiles?.length ? c.perfiles.map(x => `${x.nombre}${x.empresa ? ` · ${visible(x.empresa)}` : ' · Municipal'}`).join(' — ') : capacidades.administrarPerfiles ? 'Sin perfil de acceso' : 'Cuenta registrada'}</small></div>
              <EstadoAccesoChip estado={!c.activo ? 'DESACTIVADA' : c.primerAcceso ? 'PRIMER_ACCESO' : 'ACTIVA'} /></div>
              {abrirCuenta && <Boton icono="llave" onClick={() => abrirCuenta(c.id)}>Abrir cuenta</Boton>}
              {c.activo && c.primerAcceso && capacidades.crearCuentas && <div className="ct-reemision-contenedor">
                <ReemitirCredencial usuario={c.nombreUsuario} reemitir={m => apiCuentas.reemitirMunicipal(c.id, m).then(r => r.contrasenaTemporal)} /></div>}</li>)}</ul>
          : <div className="ct-aviso-acceso"><p><strong>Sin cuenta de usuario.</strong> La persona existe sin acceso al sistema.</p>
            {crearAcceso && p.activo && <Boton variante="primario" icono="llave" onClick={() => crearAcceso(p.id)}>Crear acceso</Boton>}</div>}
      </Seccion>}
      {(ficha.vinculos.length > 0 || capacidades.vincular) && <Seccion titulo="Vínculos operativos" accion={capacidades.vincular && p.activo && modo === 'ver' && <Boton variante="terciario" icono="vincular" onClick={() => setModo('vincular')}>Vincular a empresa</Boton>}>
        {!ficha.vinculos.length ? <p className="texto-secundario">Sin vínculos con empresas operadoras. No es necesario para usuarios municipales.</p>
          : <ul className="ct-lista-vinculos">{ficha.vinculos.map(v => <li key={v.id} className={v.activo ? undefined : 'inactivo'}>
            <div><strong>{visible(v.empresa)}</strong><span>{v.funciones || 'Sin función registrada'}</span><small>{v.fechaInicio} — {v.fechaFin ?? 'sin cierre'} · {v.activo ? 'Vigente' : 'Cerrado'}</small></div>
            {capacidades.vincular && (typeof modo === 'object' && modo.vinculo.id === v.id
              ? <CierreVinculo vinculo={v} ocupado={ocupado} cancelar={() => setModo('ver')}
                  enviar={(fin, activo) => actuar(() => registro.actualizarVinculo(v.empresaId, v.id, { fechaInicio: v.fechaInicio, fechaFin: fin, activo }), 'Vínculo actualizado; su historia se conserva.')} />
              : <Boton variante="terciario" onClick={() => setModo({ vinculo: v })}>Gestionar</Boton>)}
          </li>)}</ul>}
      </Seccion>}
      {ficha.historial.length > 0 && <Seccion titulo="Historial">
        <ol className="ct-historial">{ficha.historial.map((h, i) => <li key={i}><strong>{({ ALTA_IDENTIDAD: 'Registro de identidad', INCORPORAR: 'Incorporación', ACTUALIZAR_VINCULO: 'Cambio de vínculo' } as Record<string, string>)[h.operacion] ?? 'Actuación'} · {visible(h.empresa)}</strong>
          <span>{fechaHoraBolivia(h.registradaEn)} · {h.actor}</span><span>{h.motivo}</span></li>)}</ol>
      </Seccion>}
    </>}
  </PanelLateral>;
}
export function Seccion({ titulo, accion, children }: { titulo: string; accion?: ReactNode; children: ReactNode }) {
  return <section className="ct-ficha-seccion"><div className="ct-ficha-seccion-cabecera"><h3>{titulo}</h3>{accion}</div>{children}</section>;
}
function CierreVinculo({ vinculo, ocupado, enviar, cancelar }: { vinculo: VinculoPersona; ocupado: boolean; enviar: (fin: string | null, activo: boolean) => void; cancelar: () => void }) {
  return <form className="ct-cierre-vinculo" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); enviar(String(f.get('fin')) || null, f.has('activo')); }}>
    <fieldset disabled={ocupado}><Campo etiqueta="Fin del vínculo" ayuda="Para cambiar la función, cierre este vínculo y cree otro."><input type="date" name="fin" min={vinculo.fechaInicio} defaultValue={vinculo.fechaFin ?? ''} /></Campo>
      <label className="casilla"><input type="checkbox" name="activo" defaultChecked={vinculo.activo} />Vínculo vigente</label>
      <div className="acciones-formulario"><Boton type="submit" variante="primario" ocupado={ocupado}>Guardar</Boton><Boton type="button" variante="terciario" onClick={cancelar}>Cancelar</Boton></div></fieldset>
  </form>;
}

export function FormularioPersona({ inicial, ocupado, enviar, cancelar, documentoFijo, textoEnviar = 'Guardar' }: { inicial?: Partial<DatosPersona>; ocupado: boolean; enviar: (d: DatosPersona) => void; cancelar?: () => void; documentoFijo?: boolean; textoEnviar?: string }) {
  const [errores, setErrores] = useState<Record<string, string>>({});
  function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget), t = (k: string) => String(f.get(k) ?? '').trim();
    const d: DatosPersona = { ci: documentoFijo ? inicial?.ci ?? '' : t('ci'), nombres: t('nombres'), apellidoPaterno: t('apellidoPaterno') || null, apellidoMaterno: t('apellidoMaterno') || null, telefono: t('telefono') || null };
    const err: Record<string, string> = {}; if (!d.ci) err.ci = 'Indique el documento de identidad.'; if (!d.nombres) err.nombres = 'Indique los nombres.';
    setErrores(err); if (!Object.keys(err).length) enviar(d);
  }
  const error = (k: string) => errores[k] && <small className="ct-error-campo" role="alert">{errores[k]}</small>;
  return <form aria-label="Datos de persona" noValidate onSubmit={guardar}><fieldset disabled={ocupado}><div className="campos-rejilla">
    <Campo etiqueta="Documento de identidad" obligatorio><input name="ci" defaultValue={inicial?.ci ?? ''} readOnly={documentoFijo} aria-invalid={!!errores.ci} />{error('ci')}</Campo>
    <Campo etiqueta="Nombres" obligatorio><input name="nombres" defaultValue={inicial?.nombres ?? ''} aria-invalid={!!errores.nombres} />{error('nombres')}</Campo>
    <Campo etiqueta="Apellido paterno"><input name="apellidoPaterno" defaultValue={inicial?.apellidoPaterno ?? ''} /></Campo>
    <Campo etiqueta="Apellido materno"><input name="apellidoMaterno" defaultValue={inicial?.apellidoMaterno ?? ''} /></Campo>
    <Campo etiqueta="Teléfono"><input name="telefono" inputMode="tel" defaultValue={inicial?.telefono ?? ''} /></Campo>
  </div>
    <div className="acciones-formulario"><Boton type="submit" variante="primario" ocupado={ocupado}>{textoEnviar}</Boton>{cancelar && <Boton type="button" variante="terciario" onClick={cancelar}>Cancelar</Boton>}</div></fieldset></form>;
}

/** Selector buscable de empresa (lista filtrable con teclado), sin dependencias. */
function SelectorEmpresa({ empresas, valor, cambiar }: { empresas: DirectorioPersonal['empresas']; valor: string; cambiar: (id: string) => void }) {
  const [filtro, setFiltro] = useState('');
  const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const lista = empresas.filter(e => e.activo && n(visible(e.razonSocial)).includes(n(filtro)));
  return <div className="ct-selector-empresa"><Busqueda etiqueta="Empresa operadora" valor={filtro} cambiar={setFiltro} placeholder="Buscar por razón social" />
    <div role="radiogroup" aria-label="Empresas operadoras activas" className="ct-opciones-empresa">
      {!lista.length ? <p className="texto-secundario">Ninguna empresa activa coincide.</p>
        : lista.slice(0, 8).map(e => <label key={e.id} className={valor === e.id ? 'seleccionada' : undefined}><input type="radio" name="empresa" value={e.id} checked={valor === e.id} onChange={() => cambiar(e.id)} />{visible(e.razonSocial)}</label>)}
      {lista.length > 8 && <small className="texto-secundario">Refine la búsqueda para ver más empresas.</small>}
    </div></div>;
}

export interface EstadoVinculo { empresa: string; periodo: string; inicio: string; fin: string; funciones: string[] }
export const VINCULO_VACIO: EstadoVinculo = { empresa: '', periodo: '', inicio: '', fin: '', funciones: [] };
export function validarVinculo(v: EstadoVinculo) {
  const e: Record<string, string> = {};
  if (!v.empresa) e.empresa = 'Seleccione la empresa operadora.'; else if (!v.periodo) e.periodo = 'Seleccione el período de servicio.';
  else { if (!v.inicio || !v.fin || v.fin < v.inicio) e.fechas = 'Indique un intervalo válido dentro del período.'; if (!v.funciones.length) e.funciones = 'Seleccione al menos una función operativa.'; }
  return e;
}
/** Empresa → período → intervalo → función operativa. */
export function PasosVinculo({ empresas, funciones, estado, cambiar, errores, mostrarRelacion = true }: { empresas: DirectorioPersonal['empresas']; funciones: FuncionOperativa[]; estado: EstadoVinculo; cambiar: (e: Partial<EstadoVinculo>) => void; errores: Record<string, string>; mostrarRelacion?: boolean }) {
  const [periodos, setPeriodos] = useState<PeriodoServicio[] | null>(null), [error, setError] = useState('');
  useEffect(() => { if (!estado.empresa) { setPeriodos(null); return; } const a = new AbortController(); setPeriodos(null); setError('');
    registro.periodos(estado.empresa, a.signal).then(p => { if (!a.signal.aborted) setPeriodos(p.filter(x => x.activo)); }).catch(e => { if (!a.signal.aborted) setError(fallo(e)); }); return () => a.abort(); }, [estado.empresa]);
  const periodo = periodos?.find(p => p.id === estado.periodo);
  const err = (k: string) => errores[k] && <small className="ct-error-campo" role="alert">{errores[k]}</small>;
  return <>
    <SelectorEmpresa empresas={empresas} valor={estado.empresa} cambiar={id => cambiar({ empresa: id, periodo: '', inicio: '', fin: '' })} />{err('empresa')}
    {estado.empresa && (error ? <Notificacion tipo="error">{error}</Notificacion> : !periodos ? <Carga texto="Consultando períodos…" /> : !periodos.length
      ? <Notificacion tipo="aviso">La empresa no tiene períodos de servicio activos. Regístrelo en Operadores y recursos.</Notificacion>
      : <Campo etiqueta="Período de servicio" obligatorio><select value={estado.periodo} onChange={e => { const p = periodos.find(x => x.id === e.target.value); cambiar({ periodo: e.target.value, inicio: p?.fechaInicio ?? '', fin: p?.fechaFin ?? '' }); }}>
          <option value="">Seleccione un período</option>{periodos.map(p => <option key={p.id} value={p.id}>{p.fechaInicio} — {p.fechaFin}</option>)}</select></Campo>)}{err('periodo')}
    {periodo && mostrarRelacion && <><div className="campos-rejilla">
      <Campo etiqueta="Inicio del vínculo" obligatorio><input type="date" min={periodo.fechaInicio} max={periodo.fechaFin} value={estado.inicio} onChange={e => cambiar({ inicio: e.target.value })} /></Campo>
      <Campo etiqueta="Fin del vínculo" obligatorio><input type="date" min={periodo.fechaInicio} max={periodo.fechaFin} value={estado.fin} onChange={e => cambiar({ fin: e.target.value })} /></Campo>
    </div>{err('fechas')}
      <fieldset className="grupo-casillas"><legend>Función operativa</legend>
        <div className="ct-chips-seleccion">{funciones.filter(f => f.activo).map(f => <label className="ct-chip-opcion" key={f.id}><input type="checkbox" checked={estado.funciones.includes(f.id)}
          onChange={e => cambiar({ funciones: e.target.checked ? [...estado.funciones, f.id] : estado.funciones.filter(x => x !== f.id) })} />{f.nombre}</label>)}</div>
        <small className="texto-secundario">La función describe la tarea; no concede permisos de acceso.</small></fieldset>{err('funciones')}</>}
  </>;
}

export function VincularPanel({ persona, empresas, funciones, alCerrar, hecho }: { persona: { id: string; nombre: string }; empresas: DirectorioPersonal['empresas']; funciones: FuncionOperativa[]; alCerrar: () => void; hecho: (t: string) => void }) {
  const [v, setV] = useState(VINCULO_VACIO), [motivo, setMotivo] = useState(''), [errores, setErrores] = useState<Record<string, string>>({}), [error, setError] = useState(''), [ocupado, setOcupado] = useState(false);
  const solicitud = useRef<string | null>(null);
  async function enviar() {
    const e = validarVinculo(v); if (!motivo.trim()) e.motivo = 'Indique el motivo de la incorporación.'; setErrores(e); if (Object.keys(e).length) return;
    solicitud.current ??= crypto.randomUUID(); setOcupado(true); setError('');
    try { await apiPersonal.incorporar(v.empresa, { solicitudId: solicitud.current, personaId: persona.id, periodoReferenciaId: v.periodo, fechaInicio: v.inicio, fechaFin: v.fin, funcionOperativaIds: v.funciones, motivo: motivo.trim() });
      hecho(`${visible(persona.nombre)} quedó vinculada a ${visible(empresas.find(e => e.id === v.empresa)?.razonSocial ?? 'la empresa')}.`); }
    catch (x) { setError(fallo(x)); if (x instanceof ErrorHttp && x.estado < 500) solicitud.current = null; } finally { setOcupado(false); }
  }
  return <PanelLateral titulo="Vincular a empresa" subtitulo={visible(persona.nombre)} ocupado={ocupado} alCerrar={alCerrar}
    pie={<><Boton variante="terciario" onClick={alCerrar}>Cancelar</Boton><Boton variante="primario" ocupado={ocupado} onClick={() => void enviar()}>Vincular</Boton></>}>
    {error && <Notificacion tipo="error">{error}</Notificacion>}
    <PasosVinculo empresas={empresas} funciones={funciones} estado={v} cambiar={c => { solicitud.current = null; setV(x => ({ ...x, ...c })); }} errores={errores} />
    {v.periodo && <Campo etiqueta="Motivo" obligatorio><textarea rows={2} maxLength={4000} value={motivo} onChange={e => { solicitud.current = null; setMotivo(e.target.value); }} /></Campo>}
    {errores.motivo && <small className="ct-error-campo" role="alert">{errores.motivo}</small>}
  </PanelLateral>;
}

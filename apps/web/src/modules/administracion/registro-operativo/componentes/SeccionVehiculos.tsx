import { useCapacidades } from '../../../../app/capacidades';
import { useEffect, useState, type FormEvent } from 'react';
import { esDenegacion } from '../../../../shared/api/http';
import { Icono } from '../../../../shared/ui/Icono';
import { apiVehiculos as api, type MarcaVehiculo, type ModeloVehiculo, type TipoVehiculo,
  type Vehiculo, type VinculoVehiculoEmpresa } from '../api/vehiculos';

const texto = (datos: FormData, campo: string) => String(datos.get(campo) ?? '');
const opcional = (valor: string) => valor.trim() || null;
const numeroOpcional = (valor: string) => {
  if (valor === '') return null;
  const numero = Number(valor);
  if (!Number.isFinite(numero)) throw new Error('Ingrese un valor numérico finito.');
  return numero;
};

/** CU-06 / RF-04. Identidad del vehículo y segmentos históricos de empresa independientes. */
export function SeccionVehiculos({ empresaId, empresaNombre }: { empresaId: string; empresaNombre: string }) {
  const puedeEscribir = useCapacidades().efectivas?.municipales.includes('VEHICULOS_GESTIONAR') === true;
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [marcas, setMarcas] = useState<MarcaVehiculo[]>([]);
  const [modelos, setModelos] = useState<ModeloVehiculo[]>([]);
  const [tipos, setTipos] = useState<TipoVehiculo[]>([]);
  const [vinculos, setVinculos] = useState<VinculoVehiculoEmpresa[]>([]);
  const [vehiculoId, setVehiculoId] = useState('');
  const [editado, setEditado] = useState<Vehiculo | null>(null);
  const [vinculoEditado, setVinculoEditado] = useState<VinculoVehiculoEmpresa | null>(null);
  const [marcaId, setMarcaId] = useState('');
  const [modeloId, setModeloId] = useState('');
  const [tipoId, setTipoId] = useState('');
  const [claveVehiculo, setClaveVehiculo] = useState(0);
  const [claveVinculo, setClaveVinculo] = useState(0);
  const [claveCatalogo, setClaveCatalogo] = useState(0);
  const [ocupado, setOcupado] = useState(true);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  // Lectura denegada por el servidor (403): no se exponen datos ni formularios de la sección.
  const [lecturaDenegada, setLecturaDenegada] = useState(false);
  // Formularios bajo pedido; al registrar un vehículo se ofrece directamente su vínculo con la empresa.
  const [formVehiculo, setFormVehiculo] = useState(false);
  const [formVinculo, setFormVinculo] = useState(false);

  async function recargar(signal?: AbortSignal) {
    const [v, m, mo, t, vi] = await Promise.all([api.listar(signal), api.marcas(signal), api.modelos(undefined, signal), api.tipos(signal), api.vinculos(empresaId, signal)]);
    if (!signal?.aborted) { setVehiculos(v); setMarcas(m); setModelos(mo); setTipos(t); setVinculos(vi); }
  }
  useEffect(() => {
    const abort = new AbortController();
    setOcupado(true);
    void recargar(abort.signal).catch(e => {
      if (abort.signal.aborted) return;
      setLecturaDenegada(esDenegacion(e));
      setError(e instanceof Error ? e.message : 'No se pudo cargar el registro vehicular.');
    }).finally(() => { if (!abort.signal.aborted) setOcupado(false); });
    return () => abort.abort();
    // El componente se monta de nuevo al cambiar empresa; no conserva respuestas de otra empresa.
  }, [empresaId]);

  async function ejecutar(accion: () => Promise<void>) {
    setOcupado(true); setMensaje(''); setError('');
    try { await accion(); await recargar(); setMensaje('Cambios vehiculares guardados.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar el registro vehicular.'); }
    finally { setOcupado(false); }
  }
  function nuevoVehiculo() {
    setEditado(null); setMarcaId(''); setModeloId(''); setTipoId(''); setClaveVehiculo(c => c + 1);
  }
  function abrirVinculo(v: VinculoVehiculoEmpresa | null) {
    setVinculoEditado(v); if (v) setVehiculoId(v.vehiculoId); setFormVinculo(true); setClaveVinculo(c => c + 1);
  }
  function editarVehiculo(vehiculo: Vehiculo) {
    setFormVehiculo(true);
    setEditado(vehiculo);
    setModeloId(vehiculo.modeloVehiculoId ?? '');
    setMarcaId(modelos.find(m => m.id === vehiculo.modeloVehiculoId)?.marcaVehiculoId ?? '');
    setTipoId(vehiculo.tipoVehiculoId ?? '');
    setClaveVehiculo(c => c + 1);
  }
  function guardarVehiculo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const datos = new FormData(event.currentTarget);
    void ejecutar(async () => {
      const entrada = { placa: texto(datos, 'placa'), modeloVehiculoId: modeloId || null, tipoVehiculoId: tipoId || null,
        anio: numeroOpcional(texto(datos, 'anio')), capacidadCargaKg: numeroOpcional(texto(datos, 'capacidadCargaKg')),
        capacidadVolumenM3: numeroOpcional(texto(datos, 'capacidadVolumenM3')) };
      if ((entrada.capacidadCargaKg !== null && entrada.capacidadCargaKg <= 0)
          || (entrada.capacidadVolumenM3 !== null && entrada.capacidadVolumenM3 <= 0)) {
        throw new Error('Las capacidades en kg y m³ deben ser mayores que cero cuando se proporcionan.');
      }
      const nuevo = !editado;
      const vehiculo = editado ? await api.actualizar(editado.id, entrada) : await api.crear(entrada);
      setVehiculoId(vehiculo.id); nuevoVehiculo(); setFormVehiculo(false);
      if (nuevo) { setVinculoEditado(null); setFormVinculo(true); setClaveVinculo(c => c + 1); }
    });
  }
  function guardarVinculo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const datos = new FormData(event.currentTarget);
    void ejecutar(async () => {
      const cierre = { fechaFin: opcional(texto(datos, 'fechaFin')), activo: datos.has('activo') };
      if (vinculoEditado) await api.cerrarVinculo(empresaId, vinculoEditado.id, cierre);
      else await api.crearVinculo(empresaId, { ...cierre, vehiculoId, fechaInicio: texto(datos, 'fechaInicio') });
      setVinculoEditado(null); setFormVinculo(false); setClaveVinculo(c => c + 1);
    });
  }
  function crearCatalogo(event: FormEvent<HTMLFormElement>, catalogo: 'marca' | 'modelo' | 'tipo') {
    event.preventDefault(); const datos = new FormData(event.currentTarget);
    void ejecutar(async () => {
      if (catalogo === 'marca') { const m = await api.crearMarca(texto(datos, 'nombre')); setMarcaId(m.id); setModeloId(''); }
      if (catalogo === 'modelo') {
        const m = await api.crearModelo(texto(datos, 'marcaVehiculoId'), texto(datos, 'nombre')); setMarcaId(m.marcaVehiculoId); setModeloId(m.id);
      }
      if (catalogo === 'tipo') { const t = await api.crearTipo(texto(datos, 'codigo'), texto(datos, 'nombre')); setTipoId(t.id); }
      setClaveCatalogo(c => c + 1);
    });
  }
  const seleccionado = vehiculos.find(v => v.id === vehiculoId);
  const placa = (id: string) => vehiculos.find(v => v.id === id)?.placa ?? 'Vehículo no disponible';
  const chipEstado = (activo: boolean) => <span className={`chip ${activo ? 'chip-exito' : 'chip-neutro'}`}>{activo ? 'Activo' : 'Inactivo'}</span>;
  // Contratos conservados: etiquetas, botones y texto de cada vínculo («placa · inicio — fin · Estado»).
  return <section aria-labelledby="vehiculos-titulo" className="bloque-registro seccion-vehiculos">
    <div className="panel-cabecera">
      <h3 id="vehiculos-titulo">Vehículos de la empresa</h3>
      {!lecturaDenegada && puedeEscribir && <div className="acciones-formulario">
        {!formVinculo && <button type="button" className="boton boton-secundario boton-compacto" disabled={ocupado} onClick={() => abrirVinculo(null)}>
          <Icono nombre="camion" tamano={16} />Vincular un vehículo</button>}
        {!formVehiculo && <button type="button" className="boton boton-secundario boton-compacto" disabled={ocupado} onClick={() => { nuevoVehiculo(); setFormVehiculo(true); }}>
          Registrar vehículo</button>}
      </div>}
    </div>
    <p className="texto-secundario">El vehículo conserva su identidad al cambiar de empresa. Cierre/desactive el vínculo actual y cree otro para la nueva empresa.</p>
    {error && <p role="alert" className="aviso aviso-error">{error}</p>}
    {(ocupado || mensaje) && <p role="status" className={ocupado ? 'estado-carga' : 'aviso aviso-exito'}>{ocupado ? 'Consultando registro vehicular…' : mensaje}</p>}
    {!lecturaDenegada && <fieldset disabled={ocupado} className="registro-operativo"><legend className="visualmente-oculto">Registro vehicular</legend>
      <h4>Vínculos históricos con {empresaNombre}</h4>
      {!vinculos.length && <p className="estado-vacio-texto">No hay vínculos vehiculares registrados para esta empresa.</p>}
      <ul className="lista-registros">{vinculos.map(v => <li key={v.id} className={vinculoEditado?.id === v.id ? 'fila-seleccionada' : undefined}>
        <span className="fila-registro-texto"><strong>{placa(v.vehiculoId)}</strong> · {v.fechaInicio} — {v.fechaFin ?? 'Sin cierre'} · {chipEstado(v.activo)}</span>
        {puedeEscribir && <span className="fila-acciones"><button className="boton-tabla" onClick={() => abrirVinculo(v)}>Editar cierre vehicular</button></span>}
      </li>)}</ul>
      {puedeEscribir && formVinculo && <form key={`vinculo-vehiculo-${claveVinculo}`} aria-label="Vínculo vehicular" onSubmit={guardarVinculo} className="formulario-registro">
        <h4>{vinculoEditado ? `Cerrar o actualizar vínculo de ${placa(vinculoEditado.vehiculoId)}` : 'Vincular vehículo a la empresa'}</h4>
        {vinculoEditado ? <p className="aviso">Identidad histórica: {placa(vinculoEditado.vehiculoId)} · Empresa: {empresaNombre} · Inicio: {vinculoEditado.fechaInicio}.
          Solo puede cambiar el cierre y estado.</p> : null}
        <div className="campos-rejilla">
          {!vinculoEditado && <>
            <label>Vehículo del vínculo<select aria-label="Vehículo del vínculo" required value={vehiculoId} onChange={e => setVehiculoId(e.target.value)}>
              <option value="">Seleccione un vehículo</option>{vehiculos.map(v => <option key={v.id} value={v.id}>{v.placa}</option>)}
            </select></label>
            <label>Inicio del vínculo vehicular<input name="fechaInicio" type="date" required /></label>
          </>}
          <label>Fin del vínculo vehicular<input name="fechaFin" type="date" defaultValue={vinculoEditado?.fechaFin ?? ''} /></label>
          <label className="casilla"><input name="activo" type="checkbox" defaultChecked={vinculoEditado?.activo ?? true} />Vínculo vehicular activo</label>
        </div>
        <div className="acciones-formulario">
          <button type="submit" className="boton boton-primario">{vinculoEditado ? 'Guardar cierre vehicular' : 'Vincular vehículo'}</button>
          {vinculoEditado
            ? <button type="button" className="boton boton-texto" onClick={() => abrirVinculo(null)}>Nuevo vínculo vehicular</button>
            : <button type="button" className="boton boton-texto" onClick={() => setFormVinculo(false)}>Cancelar</button>}
        </div>
      </form>}
      <h4>Vehículos registrados</h4>
      <div className="selector-con-acciones">
        <label>Vehículo existente<select aria-label="Vehículo existente" value={vehiculoId} onChange={e => setVehiculoId(e.target.value)}>
          <option value="">Seleccione un vehículo</option>
          {vehiculos.map(v => <option key={v.id} value={v.id}>{v.placa}{v.activo ? '' : ' · Inactivo'}</option>)}
        </select></label>
        {puedeEscribir && seleccionado && <div className="acciones-formulario">
          <button className="boton boton-secundario boton-compacto" onClick={() => editarVehiculo(seleccionado)}>Editar vehículo</button>
          <button className="boton boton-secundario boton-compacto" onClick={() => void ejecutar(async () => { await api.estado(seleccionado.id, !seleccionado.activo); })}>{seleccionado.activo ? 'Desactivar vehículo' : 'Activar vehículo'}</button>
        </div>}
      </div>
      {puedeEscribir && formVehiculo && <form key={`vehiculo-${claveVehiculo}`} aria-label="Datos de vehículo" onSubmit={guardarVehiculo} className="formulario-registro">
        <h4>{editado ? 'Editar datos del vehículo' : 'Registrar vehículo independiente'}</h4>
        <div className="campos-rejilla">
        <label>Placa<input name="placa" required defaultValue={editado?.placa ?? ''} /></label>
        <label>Marca del vehículo<select aria-label="Marca del vehículo" value={marcaId} onChange={e => { setMarcaId(e.target.value); setModeloId(''); }}>
          <option value="">Sin marca seleccionada</option>
          {marcas.filter(m => m.activo || m.id === marcaId).map(m => <option key={m.id} value={m.id}>{m.nombre}{m.activo ? '' : ' · Inactiva'}</option>)}
        </select></label>
        <label>Modelo del vehículo<select aria-label="Modelo del vehículo" value={modeloId} onChange={e => {
          setModeloId(e.target.value); if (e.target.value) setMarcaId(modelos.find(m => m.id === e.target.value)?.marcaVehiculoId ?? '');
        }}>
          <option value="">Sin modelo</option>
          {modelos.filter(m => (!marcaId || m.marcaVehiculoId === marcaId) && (m.activo || m.id === modeloId)).map(m => <option key={m.id} value={m.id}>{m.nombre}{m.activo ? '' : ' · Inactivo'}</option>)}
        </select></label>
        <label>Tipo del vehículo<select aria-label="Tipo del vehículo" value={tipoId} onChange={e => setTipoId(e.target.value)}>
          <option value="">Sin tipo</option>
          {tipos.filter(t => t.activo || t.id === tipoId).map(t => <option key={t.id} value={t.id}>{t.nombre}{t.activo ? '' : ' · Inactivo'}</option>)}
        </select></label>
        <label>Año<input name="anio" type="number" min="1900" step="1" defaultValue={editado?.anio ?? ''} /></label>
        <label>Capacidad de carga (kg)<input name="capacidadCargaKg" type="number" min="0" step="any" defaultValue={editado?.capacidadCargaKg ?? ''} /></label>
        <label>Capacidad de volumen (m³)<input name="capacidadVolumenM3" type="number" min="0" step="any" defaultValue={editado?.capacidadVolumenM3 ?? ''} /></label>
        </div>
        <div className="acciones-formulario">
          <button type="submit" className="boton boton-primario">{editado ? 'Guardar vehículo' : 'Crear vehículo'}</button>
          <button type="button" className="boton boton-texto" onClick={() => { nuevoVehiculo(); setFormVehiculo(false); }}>{editado ? 'Cancelar edición vehicular' : 'Cancelar'}</button>
        </div>
      </form>}
      {puedeEscribir && <details className="catalogos-vehiculares"><summary>Crear marca, modelo o tipo necesario para el registro</summary>
        <p className="texto-secundario">Registre únicamente valores conocidos. No hay marcas, modelos ni tipos institucionales precargados.</p>
        <div className="catalogos-rejilla">
          <form key={`marca-${claveCatalogo}`} aria-label="Crear marca vehicular" onSubmit={e => crearCatalogo(e, 'marca')} className="formulario-registro">
            <label>Nombre de marca<input name="nombre" required /></label><button type="submit" className="boton boton-secundario">Crear marca</button>
          </form>
          <form key={`modelo-${claveCatalogo}`} aria-label="Crear modelo vehicular" onSubmit={e => crearCatalogo(e, 'modelo')} className="formulario-registro">
            <label>Marca del nuevo modelo<select aria-label="Marca del nuevo modelo" name="marcaVehiculoId" required defaultValue={marcaId}>
              <option value="">Seleccione una marca</option>{marcas.filter(m => m.activo).map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
            </select></label>
            <label>Nombre de modelo<input name="nombre" required /></label><button type="submit" className="boton boton-secundario">Crear modelo</button>
          </form>
          <form key={`tipo-${claveCatalogo}`} aria-label="Crear tipo vehicular" onSubmit={e => crearCatalogo(e, 'tipo')} className="formulario-registro">
            <label>Código de tipo<input name="codigo" required /></label><label>Nombre de tipo<input name="nombre" required /></label>
            <button type="submit" className="boton boton-secundario">Crear tipo</button>
          </form>
        </div>
      </details>}
    </fieldset>}
  </section>;
}

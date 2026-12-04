import { useId, useState, type FormEvent } from 'react';
import { useSesionActual } from '../aplicacion/contextoAutenticacion';
import { Icono } from '../../../../shared/ui/Icono';
import './primer-acceso.css';

const bytes = (s: string) => new TextEncoder().encode(s).length;

/**
 * Primer acceso (V26): la cuenta tiene una contraseña temporal. El servidor rechaza toda operación salvo esta;
 * aquí solo se puede reemplazar la contraseña o cerrar sesión. Las contraseñas nunca se guardan fuera del formulario.
 */
export function PaginaPrimerAcceso() {
  const { sesion, cambiarContrasena, cerrar } = useSesionActual();
  const [actual, setActual] = useState(''), [nueva, setNueva] = useState(''), [confirmacion, setConfirmacion] = useState('');
  const [ver, setVer] = useState(false), [ocupado, setOcupado] = useState(false), [error, setError] = useState(''), [intentado, setIntentado] = useState(false);
  const id = useId();
  const reglas = [
    { ok: nueva.length >= 12, texto: 'Al menos 12 caracteres' },
    { ok: nueva.length > 0 && bytes(nueva) <= 72, texto: 'Como máximo 72 bytes' },
    { ok: nueva.length > 0 && nueva !== actual, texto: 'Distinta de la contraseña temporal' },
    { ok: confirmacion.length > 0 && confirmacion === nueva, texto: 'La confirmación coincide' },
  ];
  const valido = actual.length > 0 && reglas.every(r => r.ok);
  async function enviar(e: FormEvent) {
    e.preventDefault(); setIntentado(true); setError('');
    if (!valido) { setError(!actual ? 'Indique la contraseña temporal que recibió.' : 'Revise los requisitos de la nueva contraseña.'); return; }
    setOcupado(true);
    const fallo = await cambiarContrasena(actual, nueva, confirmacion);
    setOcupado(false);
    if (fallo) { setError(fallo); setActual(''); } else { setActual(''); setNueva(''); setConfirmacion(''); }
  }
  const tipo = ver ? 'text' : 'password';
  const cumplidas = reglas.filter(r => r.ok).length;
  return <div className="acceso primer-acceso ct-acceso">
    <div className="acceso-marca">
      <div className="acceso-marca-contenido">
        <img className="ct-acceso-logo-claro" src="/branding/civitraza-isotipo.png" alt="" width={56} height={56} />
        <p className="acceso-producto">CiviTraza</p>
        <p className="acceso-lema">Proteja su cuenta institucional.</p>
        <ul className="acceso-principios">
          <li><Icono nombre="llave" tamano={20} /><span><strong>Contraseña temporal de un solo uso</strong>Dejará de funcionar al guardar la nueva.</span></li>
          <li><Icono nombre="escudo" tamano={20} /><span><strong>Contraseña personal</strong>Elíjala usted y no la comparta.</span></li>
        </ul>
      </div>
    </div>
    <main className="acceso-panel">
      <div className="acceso-tarjeta">
        <p className="primer-acceso-etiqueta"><Icono nombre="llave" tamano={16} />Primer acceso</p>
        <h1>Defina su contraseña</h1>
        <p className="texto-secundario">Cuenta <strong>{sesion?.nombreUsuario}</strong>. Hasta completar este paso no podrá usar otras funciones.</p>
        {error && <p role="alert" className="aviso aviso-error">{error}</p>}
        <form onSubmit={e => void enviar(e)} noValidate aria-label="Cambio de contraseña" className="formulario-acceso">
          <input type="text" name="username" autoComplete="username" value={sesion?.nombreUsuario ?? ''} readOnly hidden />
          <label htmlFor={`${id}-a`}>Contraseña temporal</label>
          <input id={`${id}-a`} type={tipo} autoComplete="current-password" value={actual} onChange={e => setActual(e.target.value)} disabled={ocupado} aria-invalid={intentado && !actual} />
          <label htmlFor={`${id}-n`}>Nueva contraseña</label>
          <input id={`${id}-n`} type={tipo} autoComplete="new-password" value={nueva} onChange={e => setNueva(e.target.value)} disabled={ocupado} aria-describedby={`${id}-r`} aria-invalid={intentado && !reglas.slice(0, 3).every(r => r.ok)} />
          <label htmlFor={`${id}-c`}>Confirme la nueva contraseña</label>
          <input id={`${id}-c`} type={tipo} autoComplete="new-password" value={confirmacion} onChange={e => setConfirmacion(e.target.value)} disabled={ocupado} aria-invalid={intentado && !reglas[3].ok} />
          <label className="casilla"><input type="checkbox" checked={ver} onChange={e => setVer(e.target.checked)} />Mostrar contraseñas</label>
          <div className="ct-progreso-reglas" aria-hidden="true"><span style={{ width: `${(cumplidas / reglas.length) * 100}%` }} /></div>
          <ul className="primer-acceso-reglas" id={`${id}-r`} aria-label="Requisitos de la nueva contraseña">
            {reglas.map(r => <li key={r.texto} className={r.ok ? 'cumple' : undefined}><Icono nombre={r.ok ? 'correcto' : 'info'} tamano={16} />{r.texto}<span className="visualmente-oculto">{r.ok ? ': cumplido' : ': pendiente'}</span></li>)}
          </ul>
          <button type="submit" className="boton boton-primario boton-bloque" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar y continuar'}</button>
          <button type="button" className="boton boton-texto boton-bloque" disabled={ocupado} onClick={() => cerrar('Sesión cerrada. Podrá cambiar la contraseña en su próximo ingreso.')}>Cerrar sesión</button>
        </form>
      </div>
    </main>
  </div>;
}

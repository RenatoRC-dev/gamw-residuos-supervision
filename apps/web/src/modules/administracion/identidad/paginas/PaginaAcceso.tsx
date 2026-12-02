import { useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useSesionActual } from '../aplicacion/contextoAutenticacion';
import { Icono } from '../../../../shared/ui/Icono';
import { fechaHoraBolivia } from '../../../../shared/ui/fecha';

export function PaginaAcceso() {
  const { sesion, ocupado, aviso, iniciar, verificar, cerrar } = useSesionActual();
  const [nombre, setNombre] = useState('');
  const [clave, setClave] = useState('');
  const [verClave, setVerClave] = useState(false);
  const idClave = useId();
  async function ingresar(e: FormEvent) {
    e.preventDefault();
    const enviada = clave; setClave(''); setVerClave(false);
    await iniciar(nombre, enviada);
  }

  if (sesion) return <main className="pagina pagina-sesion">
    <Link to="/" className="enlace-volver"><Icono nombre="izquierda" tamano={16} />Inicio</Link>
    <header className="encabezado-pagina">
      <p className="antetitulo">Cuenta</p>
      <h1>Sesión y acceso</h1>
    </header>
    {aviso && <p role="status" className="aviso">{aviso}</p>}
    <section className="tarjeta tarjeta-sesion" aria-label="Sesión autenticada">
      <div className="tarjeta-sesion-cabecera">
        <span className="avatar avatar-grande" aria-hidden="true">{sesion.nombreUsuario.charAt(0).toUpperCase()}</span>
        <div>
          <h2>Usuario autenticado</h2>
          <p className="nombre-cuenta">{sesion.nombreUsuario}</p>
        </div>
        <span className="chip chip-exito"><Icono nombre="correcto" tamano={16} />Sesión activa</span>
      </div>
      <dl className="lista-datos">
        <div><dt>Vencimiento de sesión</dt><dd>{fechaHoraBolivia(sesion.expiraEn)} (hora de Bolivia)</dd></div>
        <div><dt>Conservación</dt><dd>Solo en la memoria de esta pestaña; al recargar deberá ingresar nuevamente.</dd></div>
      </dl>
      <p className="nota"><Icono nombre="info" tamano={18} />La autenticación identifica la cuenta. Cada operación requiere su autorización correspondiente.</p>
      <div className="acciones">
        <Link to="/" className="boton boton-primario">Ir al panel principal<Icono nombre="derecha" tamano={18} /></Link>
        <button type="button" className="boton boton-secundario" disabled={ocupado} onClick={() => void verificar()}>
          <Icono nombre="escudo" tamano={18} />Verificar identidad</button>
        <button type="button" className="boton boton-secundario boton-peligro" onClick={() => { setClave(''); cerrar(); }}>
          <Icono nombre="salir" tamano={18} />Cerrar sesión</button>
      </div>
    </section>
  </main>;

  return <div className="acceso">
    <div className="acceso-marca">
      <div className="acceso-marca-contenido">
        <span className="marca-sello marca-sello-grande"><img src="/branding/civitraza-isotipo.png" alt="" width={44} height={44} /></span>
        <p className="acceso-producto">CiviTraza</p>
        <p className="acceso-lema">Supervisión, evidencia y trazabilidad.</p>
        <p className="acceso-contexto">Plataforma para la supervisión, fiscalización y trazabilidad del servicio de recolección de residuos urbanos. Caso de estudio: Gobierno Autónomo Municipal de Warnes.</p>
        <ul className="acceso-principios">
          <li><Icono nombre="monitoreo" tamano={18} />El GPS es evidencia técnica; por sí solo no certifica la recolección.</li>
          <li><Icono nombre="fiscalizacion" tamano={18} />La determinación de cumplimiento corresponde a la fiscalización municipal.</li>
          <li><Icono nombre="historial" tamano={18} />La información del servicio se conserva con trazabilidad histórica.</li>
        </ul>
      </div>
    </div>
    <main className="acceso-panel">
      <div className="acceso-tarjeta">
        <img className="acceso-logo" src="/branding/civitraza-logo-horizontal.png" alt="CiviTraza. Supervisión, evidencia y trazabilidad" width={260} height={78} />
        <h1>Acceso institucional</h1>
        <p className="texto-secundario">Ingrese con la cuenta asignada. Cada vista solicita su autorización al servidor.</p>
        {aviso && <p role="status" className="aviso">{aviso}</p>}
        <form method="post" onSubmit={e => void ingresar(e)} aria-label="Inicio de sesión" className="formulario-acceso">
          <label>Nombre de usuario<input required name="nombreUsuario" autoComplete="username" placeholder="Usuario o correo electrónico" value={nombre} onChange={e => setNombre(e.target.value)} disabled={ocupado} /></label>
          <label htmlFor={idClave} className="etiqueta-clave">Contraseña</label>
          <div className="campo-clave">
            <input id={idClave} required name="contrasena" type={verClave ? 'text' : 'password'} autoComplete="current-password" value={clave} onChange={e => setClave(e.target.value)} disabled={ocupado} />
            <button type="button" className="boton-icono alternar-clave" aria-pressed={verClave} disabled={ocupado}
              aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setVerClave(!verClave)}>
              <Icono nombre={verClave ? 'ojoCerrado' : 'ojo'} />
            </button>
          </div>
          <button disabled={ocupado} type="submit" className="boton boton-primario boton-bloque">{ocupado ? 'Verificando…' : 'Ingresar'}</button>
          {ocupado && <button type="button" className="boton boton-texto boton-bloque" onClick={() => cerrar('Acceso cancelado.')}>Cancelar acceso</button>}
        </form>
        <p className="nota"><Icono nombre="candado" tamano={18} />La sesión se conserva solo en memoria. Al recargar el navegador deberá ingresar nuevamente.</p>
        <p className="acceso-pie"><Link to="/" className="enlace-volver"><Icono nombre="izquierda" tamano={16} />Inicio</Link></p>
      </div>
    </main>
  </div>;
}

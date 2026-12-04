import { useEffect, useId, useState, type FormEvent } from 'react';

import { Link, useNavigate } from 'react-router-dom';
import { useSesionActual } from '../aplicacion/contextoAutenticacion';
import { Icono } from '../../../../shared/ui/Icono';
import { fechaHoraBolivia } from '../../../../shared/ui/fecha';

// Sobrevive al re-montaje: al autenticarse, el marco público se reemplaza por el marco interno y monta otra instancia.
let redirigirTrasIngreso = false;

export function PaginaAcceso() {
  const { sesion, ocupado, aviso, iniciar, verificar, cerrar } = useSesionActual();
  const [nombre, setNombre] = useState('');
  const [clave, setClave] = useState('');
  const [verClave, setVerClave] = useState(false);
  const [intento, setIntento] = useState(false);
  const navegar = useNavigate();
  const idClave = useId();
  // Tras un ingreso normal se abre el panel autorizado; el primer acceso obligatorio lo intercepta el marco antes.
  // Visitar /acceso con sesión vigente sigue mostrando los datos de la sesión (menú de cuenta).
  useEffect(() => {
    if (redirigirTrasIngreso && sesion && !sesion.cambioContrasenaRequerido) { redirigirTrasIngreso = false; navegar('/', { replace: true }); }
  }, [sesion, navegar]);
  async function ingresar(e: FormEvent) {
    e.preventDefault();
    const enviada = clave; setClave(''); setVerClave(false);
    redirigirTrasIngreso = true;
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

  return <div className="acceso ct-acceso">
    <div className="acceso-marca">
      <div className="acceso-marca-contenido">
        <img className="ct-acceso-logo-claro" src="/branding/civitraza-isotipo.png" alt="" width={56} height={56} />
        <p className="acceso-producto">CiviTraza</p>
        <p className="acceso-lema">Supervisión, evidencia y trazabilidad del servicio de recolección.</p>
        <ul className="acceso-principios">
          <li><Icono nombre="calendario" tamano={20} /><span><strong>Planificación</strong>Rutas, servicios, vehículos y responsables con historial.</span></li>
          <li><Icono nombre="monitoreo" tamano={20} /><span><strong>Evidencia GPS</strong>Registro técnico; por sí solo no certifica la recolección.</span></li>
          <li><Icono nombre="fiscalizacion" tamano={20} /><span><strong>Fiscalización humana</strong>El cumplimiento lo determina el municipio.</span></li>
        </ul>
        <p className="ct-acceso-pie-marca">Gobierno Autónomo Municipal de Warnes · caso de estudio</p>
      </div>
    </div>
    <main className="acceso-panel">
      <div className="acceso-tarjeta">
        <img className="acceso-logo" src="/branding/civitraza-logo-horizontal.png" alt="CiviTraza. Supervisión, evidencia y trazabilidad" width={260} height={78} />
        <h1>Ingresar</h1>
        <p className="texto-secundario">Use la cuenta institucional asignada.</p>
        {aviso && <p role="status" className="aviso">{aviso}</p>}
        <form method="post" noValidate onSubmit={e => { if (!nombre.trim() || !clave) { e.preventDefault(); setIntento(true); return; } void ingresar(e); }} aria-label="Inicio de sesión" className="formulario-acceso">
          <label>Nombre de usuario<input required name="nombreUsuario" autoComplete="username" placeholder="Usuario o correo electrónico" value={nombre} onChange={e => setNombre(e.target.value)} disabled={ocupado}
            aria-invalid={intento && !nombre.trim()} aria-describedby={intento && !nombre.trim() ? `${idClave}-u` : undefined} /></label>
          {intento && !nombre.trim() && <p className="ct-error-campo" id={`${idClave}-u`}>Ingrese su nombre de usuario.</p>}
          <label htmlFor={idClave} className="etiqueta-clave">Contraseña</label>
          <div className="campo-clave">
            <input id={idClave} required name="contrasena" type={verClave ? 'text' : 'password'} autoComplete="current-password" value={clave} onChange={e => setClave(e.target.value)} disabled={ocupado}
              aria-invalid={intento && !clave} aria-describedby={intento && !clave ? `${idClave}-c` : undefined} />
            <button type="button" className="boton-icono alternar-clave" aria-pressed={verClave} disabled={ocupado}
              aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setVerClave(!verClave)}>
              <Icono nombre={verClave ? 'ojoCerrado' : 'ojo'} />
            </button>
          </div>
          {intento && !clave && <p className="ct-error-campo" id={`${idClave}-c`}>Ingrese su contraseña.</p>}
          <button disabled={ocupado} type="submit" className="boton boton-primario boton-bloque">{ocupado ? 'Verificando…' : 'Ingresar'}</button>
          {ocupado && <button type="button" className="boton boton-texto boton-bloque" onClick={() => cerrar('Acceso cancelado.')}>Cancelar acceso</button>}
        </form>
        <p className="nota"><Icono nombre="candado" tamano={18} />Por seguridad, la sesión se conserva solo en esta pestaña.</p>
        <p className="acceso-pie">¿Necesita una cuenta? Solicítela a la administración institucional. <Link to="/" className="enlace-volver"><Icono nombre="izquierda" tamano={16} />Inicio</Link></p>
      </div>
    </main>
  </div>;
}

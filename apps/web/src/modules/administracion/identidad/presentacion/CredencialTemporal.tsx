import { useState } from 'react';
import { Boton, Campo, Notificacion } from '../../../../shared/ui/Institucional';
import { Icono } from '../../../../shared/ui/Icono';

/**
 * Muestra UNA vez la contraseña temporal recién generada por el servidor. No se guarda en estado global,
 * almacenamiento del navegador ni registros; al cerrar el panel desaparece.
 */
export function CredencialRevelada({ usuario, contrasena, titulo = 'Usuario creado' }: { usuario: string; contrasena: string; titulo?: string }) {
  const [copiado, setCopiado] = useState<'' | 'ok' | 'error'>('');
  async function copiar() {
    try { await navigator.clipboard.writeText(contrasena); setCopiado('ok'); } catch { setCopiado('error'); }
  }
  return <section className="ct-credencial" aria-labelledby="titulo-credencial">
    <div className="ct-credencial-cabecera"><Icono nombre="correcto" tamano={22} /><h3 id="titulo-credencial">{titulo}</h3></div>
    <dl>
      <div><dt>Usuario de acceso</dt><dd className="ct-usuario">{usuario}</dd></div>
      <div><dt>Contraseña temporal</dt><dd><code className="ct-credencial-valor" aria-label="Contraseña temporal">{contrasena}</code>
        <Boton icono={copiado === 'ok' ? 'correcto' : 'llave'} onClick={() => void copiar()}>{copiado === 'ok' ? 'Copiada' : 'Copiar'}</Boton></dd></div>
    </dl>
    {copiado === 'error' && <p className="ct-error-campo" role="alert">No se pudo copiar automáticamente; selecciónela y cópiela manualmente.</p>}
    <p className="ct-credencial-nota"><Icono nombre="alerta" tamano={16} />Se muestra una sola vez. Entréguela a la persona por un medio seguro: al ingresar deberá definir su propia contraseña.</p>
  </section>;
}

/** Reemisión de la credencial temporal (solo cuentas con primer acceso pendiente). Invalida la anterior y sus sesiones. */
export function ReemitirCredencial({ usuario, reemitir }: { usuario: string; reemitir: (motivo: string) => Promise<string> }) {
  const [abierto, setAbierto] = useState(false), [motivo, setMotivo] = useState(''), [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState(''), [nueva, setNueva] = useState<string | null>(null);
  if (nueva) return <CredencialRevelada usuario={usuario} contrasena={nueva} titulo="Nueva contraseña temporal" />;
  if (!abierto) return <Boton variante="secundario" icono="llave" onClick={() => setAbierto(true)}>Reemitir contraseña temporal</Boton>;
  return <form className="ct-reemision" onSubmit={async e => {
    e.preventDefault(); if (!motivo.trim()) { setError('Indique el motivo de la reemisión.'); return; }
    setOcupado(true); setError('');
    try { setNueva(await reemitir(motivo.trim())); } catch (x) { setError(x instanceof Error && x.message ? x.message : 'No se pudo reemitir la credencial.'); } finally { setOcupado(false); }
  }}>
    <p className="texto-secundario">La contraseña temporal anterior y sus sesiones dejarán de funcionar.</p>
    {error && <Notificacion tipo="error">{error}</Notificacion>}
    <Campo etiqueta="Motivo de la reemisión" obligatorio><textarea rows={2} maxLength={4000} value={motivo} onChange={e => setMotivo(e.target.value)} /></Campo>
    <div className="acciones-formulario"><Boton type="submit" variante="primario" ocupado={ocupado}>Reemitir</Boton><Boton type="button" variante="terciario" onClick={() => setAbierto(false)}>Cancelar</Boton></div>
  </form>;
}

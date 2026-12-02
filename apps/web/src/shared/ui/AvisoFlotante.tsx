import { useEffect } from 'react';
import { Icono } from './Icono';

/** Aviso flotante (toast) para confirmaciones breves. Se anuncia por región viva y se cierra solo o con el botón. */
export function AvisoFlotante({ mensaje, tipo = 'exito', alCerrar, duracion = 6000 }: { mensaje: string; tipo?: 'exito' | 'error'; alCerrar: () => void; duracion?: number }) {
  useEffect(() => { if (!mensaje || tipo === 'error') return; const t = setTimeout(alCerrar, duracion); return () => clearTimeout(t); }, [mensaje, tipo, duracion, alCerrar]);
  return <div className="ct-avisos" aria-live="polite">{mensaje && <div className={`ct-aviso-flotante ct-aviso-flotante-${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>
    <Icono nombre={tipo === 'error' ? 'error' : 'correcto'} tamano={18} /><p>{mensaje}</p>
    <button type="button" className="boton-icono" aria-label="Cerrar aviso" onClick={alCerrar}><Icono nombre="cerrar" tamano={16} /></button>
  </div>}</div>;
}

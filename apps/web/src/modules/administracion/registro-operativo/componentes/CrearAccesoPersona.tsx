import { useRef, useState } from 'react';
import { useSesionActual } from '../../identidad/aplicacion/contextoAutenticacion';
import { administracionApi } from '../../identidad/api/administracion';
import { Boton, Notificacion } from '../../../../shared/ui/Institucional';

/** Usa únicamente el procedimiento manual existente cuando el servidor lo habilita. Sin activación ficticia. */
export function CrearAccesoPersona({personaId,nombre,creado}:{personaId:string;nombre:string;creado:()=>void}){
 const {sesion}=useSesionActual();const [ocupado,setOcupado]=useState(false),[error,setError]=useState('');const clave=useRef<HTMLInputElement>(null);
 return <form aria-label="Crear acceso de la persona" onSubmit={async e=>{
  e.preventDefault();if(!sesion||ocupado||!clave.current)return;const f=new FormData(e.currentTarget);const contrasena=clave.current.value;
  if(contrasena.length<12||new TextEncoder().encode(contrasena).length>72){setError('Use al menos 12 caracteres y como máximo 72 bytes.');return;}
  setOcupado(true);setError('');const solicitud=administracionApi.guardar(sesion.tokenAcceso,'/usuarios','POST',{personaNaturalId:personaId,nombreUsuario:f.get('nombre'),contrasena,motivo:f.get('motivo')},new AbortController().signal);clave.current.value='';
  try{await solicitud;creado();}catch(x){setError((x as Error).message);}finally{setOcupado(false);}
 }}><h3>Crear acceso para {nombre}</h3><p>La cuenta no recibe permisos automáticamente. La entrega de credenciales debe seguir el procedimiento habilitado.</p>{error&&<Notificacion tipo="error">{error}</Notificacion>}
 <fieldset disabled={ocupado}><label>Nombre de usuario<input name="nombre" required maxLength={100} autoComplete="off"/></label><label>Contraseña inicial<input ref={clave} type="password" required minLength={12} maxLength={72} autoComplete="new-password" aria-describedby="ayuda-credencial"/></label><small id="ayuda-credencial">Mínimo 12 caracteres. No se conserva en el navegador; deberá introducirla de nuevo si la operación falla.</small><label>Justificación<textarea name="motivo" required maxLength={4000}/></label><Boton variante="primario" ocupado={ocupado}>Crear acceso</Boton></fieldset></form>;
}

import { expect,it } from 'vitest';
import { proyectarAcceso } from './proyectarAcceso';
import type { AccesoQa,RolQa } from '../api/rbacQa';
it('la revisión distingue herencia, adicionales y exclusiones por período',()=>{
 const datos={roles:[{rol_id:'r',periodo_id:'a',incluye_historico:false}],adicionales:[{permiso:'CORRECTIVA_CONSULTAR',periodo_servicio_id:'b',incluye_historico:false}],exclusiones:[],efectivos:[{permiso:'CORRECTIVA_CONSULTAR',periodoServicioId:'a',incluyeHistorico:false},{permiso:'CORRECTIVA_CONSULTAR',periodoServicioId:'b',incluyeHistorico:false}]} as unknown as AccesoQa;
 const roles=[{id:'r',permisos:['CORRECTIVA_CONSULTAR']}] as RolQa[];
 const impacto=proyectarAcceso(datos,roles,[{accion:'EXCLUIR',clave:{permiso:'CORRECTIVA_CONSULTAR',periodoServicioId:'a',incluyeHistorico:false}}],[]);
 expect(impacto.retirados.map(p=>p.periodoServicioId)).toEqual(['a']);expect(impacto.sinCambios.map(p=>p.periodoServicioId)).toEqual(['b']);expect(impacto.agregados).toEqual([]);
});

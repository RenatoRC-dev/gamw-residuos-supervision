import { StrictMode } from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ProveedorCapacidades, useCapacidades } from './capacidades';
vi.mock('../modules/administracion/identidad/aplicacion/contextoAutenticacion',()=>({useSesionActual:()=>({sesion:{tokenAcceso:'token-sintetico'}})}));
afterEach(()=>vi.unstubAllGlobals());
function Vista(){const c=useCapacidades();return <><p>{c.efectivas?.rbacQaHabilitado?'QA activa':'Pendiente'}</p><p>{c.accesos['/operadores']}</p><button onClick={c.refrescar}>Actualizar</button></>;}
it('recupera capacidades tras cancelación StrictMode y revalida revocación sin sondeos',async()=>{
  let permitido=true, disponible=true;
  const fetcher=vi.fn(async(_url:string,init?:RequestInit)=>{await Promise.resolve();if(init?.signal?.aborted)throw new DOMException('Cancelada','AbortError');return {ok:disponible,json:async()=>({rbacQaHabilitado:true,municipales:[],periodos:[],vistas:{'/operadores':permitido}})};});
  vi.stubGlobal('fetch',fetcher);
  render(<StrictMode><ProveedorCapacidades><Vista/></ProveedorCapacidades></StrictMode>);
  await screen.findByText('QA activa');await screen.findByText('permitido');
  expect(fetcher.mock.calls.every(([url])=>url.endsWith('/autenticacion/capacidades'))).toBe(true);
  permitido=false;fireEvent.click(screen.getByRole('button',{name:'Actualizar'}));
  await waitFor(()=>expect(screen.getByText('denegado')).toBeVisible());
  disponible=false;fireEvent.click(screen.getByRole('button',{name:'Actualizar'}));
  await waitFor(()=>expect(screen.getByText('sin-verificar')).toBeVisible());expect(screen.getByText('QA activa')).toBeVisible();
  expect(fetcher.mock.calls.every(([url])=>url.endsWith('/autenticacion/capacidades'))).toBe(true);
});

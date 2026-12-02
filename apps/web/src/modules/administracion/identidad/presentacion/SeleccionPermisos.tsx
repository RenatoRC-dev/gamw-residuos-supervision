import { describirPermiso } from './permisos';
import { areaPermiso } from './modeloAcceso';
import { SelectorBuscable } from '../../../../shared/ui/Institucional';

/** Solo recibe el subconjunto de permisos y ámbito que devuelve la facultad del servidor. */
export function SeleccionPermisos({ codigos, seleccionados, cambiar, disabled = false, originales }: { codigos: string[]; seleccionados: string[]; cambiar: (p: string[]) => void; disabled?: boolean; originales?: string[] }) {
  return <SelectorBuscable opciones={[...new Set(codigos)].map(p=>({id:p,nombre:describirPermiso(p).nombre,descripcion:describirPermiso(p).descripcion,grupo:areaPermiso(p)}))} seleccionados={seleccionados} cambiar={cambiar} disabled={disabled} originales={originales}/>;
}

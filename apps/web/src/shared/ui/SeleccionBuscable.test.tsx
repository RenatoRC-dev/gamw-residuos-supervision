import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SeleccionBuscable } from './SeleccionBuscable';
it('busca con acentos, pagina y devuelve la identidad de la opción seleccionada', () => {
  const cambiar=vi.fn();render(<SeleccionBuscable etiqueta="Ruta" valor="" cambiar={cambiar} opciones={Array.from({length:21},(_,i)=>({id:String(i),nombre:`Recorrido ${i}`,detalle:i===20?'Fiscalización norte':''}))}/>);
  fireEvent.click(screen.getByText(/Ruta: Seleccione/));
  expect(screen.getAllByRole('radio')).toHaveLength(9);
  fireEvent.change(screen.getByRole('searchbox'),{target:{value:'fiscalizacion'}});
  fireEvent.click(screen.getByRole('radio',{name:/Recorrido 20/}));
  expect(cambiar).toHaveBeenCalledWith('20');
});
it('al cambiar a una página de servidor más corta mantiene opciones visibles',()=>{
  const opciones=Array.from({length:20},(_,i)=>({id:String(i),nombre:`Ruta ${i}`}));
  const {rerender}=render(<SeleccionBuscable etiqueta="Ruta" valor="" cambiar={vi.fn()} opciones={opciones}/>);
  fireEvent.click(screen.getByText(/Ruta: Seleccione/));
  fireEvent.click(screen.getByRole('button',{name:'Siguiente'}));fireEvent.click(screen.getByRole('button',{name:'Siguiente'}));
  rerender(<SeleccionBuscable etiqueta="Ruta" valor="" cambiar={vi.fn()} opciones={[{id:'otra',nombre:'Ruta nueva'}]}/>);
  expect(screen.getByRole('radio',{name:'Ruta nueva'})).toBeInTheDocument();
});

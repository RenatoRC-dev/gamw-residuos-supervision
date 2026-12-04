import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { CampoAntecedente } from './CampoAntecedente';
import { solicitarReclamos } from '../api/reclamos';
const cap=vi.hoisted(()=>({municipales:['RECLAMO_CONSULTAR']}));
vi.mock('../../../app/capacidades',()=>({useCapacidades:()=>({efectivas:cap,accesos:{}})}));
vi.mock('../api/reclamos',async original=>({...await original<typeof import('../api/reclamos')>(),solicitarReclamos:vi.fn()}));
beforeEach(()=>{cap.municipales=['RECLAMO_CONSULTAR'];vi.mocked(solicitarReclamos).mockReset();});
it('consulta por nombre, conserva la referencia real al enviar y la limpia al reiniciar el formulario',async()=>{
  vi.mocked(solicitarReclamos).mockResolvedValue({registros:[{id:'referencia-real',descripcion:'Residuos junto al mercado',recibidoEn:'2026-12-01T12:00:00Z'}],siguiente:null});
  render(<form aria-label="Referencia"><CampoAntecedente token="jwt-sintetico" nombre="reclamo" tipo="RECLAMO"/></form>);
  fireEvent.click(screen.getByText('Relacionar reclamo recibido (opcional)'));
  await waitFor(()=>expect(solicitarReclamos).toHaveBeenCalled());
  fireEvent.click(screen.getByText(/^Reclamo recibido:/));
  fireEvent.click(await screen.findByRole('radio',{name:/Residuos junto al mercado/}));
  const form=screen.getByRole('form',{name:'Referencia'}) as HTMLFormElement;
  expect(new FormData(form).get('reclamo')).toBe('referencia-real');
  expect(screen.queryByText('referencia-real')).toBeNull();
  fireEvent.reset(form);
  expect(new FormData(form).get('reclamo')).toBe('');
});
it('sin permiso de consulta no abre el listado de antecedentes',async()=>{
  cap.municipales=[];
  render(<form><CampoAntecedente token="jwt-sintetico" nombre="reclamo" tipo="RECLAMO" obligatorio/></form>);
  expect(screen.getByText(/no puede listar este tipo de antecedente/)).toBeInTheDocument();
  expect(solicitarReclamos).not.toHaveBeenCalled();
  // Sin listado, solo se ofrece la referencia documentada; el servidor valida existencia y permiso.
  expect(screen.getByLabelText('Referencia del antecedente')).toBeInTheDocument();
  expect(screen.queryByRole('radio')).toBeNull();
});

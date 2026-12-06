import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { App } from './App';
const state = {id:'s1', modo:'CONTROL', escenario:'C', catalogo:[{codigo:'BASICO',nombre:'Básico',precio:'10.00',duracionMinutos:30,puntos:1}], clientes:[{id:'cliente-a',nombre:'Cliente A',puntos:0,recompensas:0}], barberos:[{id:'barbero-1',nombre:'Barbero 1'}], citas:[], diagnostico:{esperado:'Hipótesis de referencia',observado:'Sin prestaciones',impacto:'Sin impacto',violaciones:[]}};
function serve() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify(state)));
}
async function create() { fireEvent.click(screen.getByRole('button',{name:'Crear sesión'})); await screen.findByText('Sesión creada.'); }
describe('laboratorio', () => {
  it('muestra datos reales y reserva con el cuerpo público, sin calcular elegibilidad', async () => {
    const fetcher=serve(); render(<App/>); await create();
    fireEvent.change(screen.getByLabelText('Inicio local'),{target:{value:'2026-01-15T12:00'}});
    fireEvent.click(screen.getByRole('button',{name:'Reservar'}));
    await waitFor(()=>expect(fetcher).toHaveBeenLastCalledWith('/api/sesiones/s1/citas',expect.objectContaining({body:JSON.stringify({clienteId:'cliente-a',barberoId:'barbero-1',servicio:'BASICO',inicio:'2026-01-15T12:00'})})));
    await screen.findByText('Reserva registrada.');
    expect(screen.getByText('Sin prestaciones')).toBeInTheDocument();
  });
  it('tras rechazo consulta GET y conserva evidencia antes/después', async () => {
    const fetcher=serve(); render(<App/>); await create();
    fetcher.mockResolvedValueOnce(new Response(JSON.stringify({codigo:'SALDO',mensaje:'Saldo insuficiente'}),{status:409})).mockResolvedValueOnce(new Response(JSON.stringify({...state,clientes:[{...state.clientes[0],puntos:2}]})));
    fireEvent.click(screen.getByRole('button',{name:'Canjear recompensa'}));
    await screen.findByRole('alert');
    expect(screen.getByRole('alert')).toHaveTextContent('Saldo insuficiente');
    expect(fetcher).toHaveBeenLastCalledWith('/api/sesiones/s1',expect.objectContaining({method:'GET'}));
    expect(screen.getByTestId('antes')).toHaveTextContent('"puntos": 0');
    expect(screen.getByTestId('despues')).toHaveTextContent('"puntos": 2');
    expect(screen.queryByText('Canje registrado.')).not.toBeInTheDocument();
  });
  it('muestra sin reinterpretar cada violación, incluso varias de una misma cita', async () => {
    const diagnostic = {esperado:'Referencia publicada',observado:'Resultado observado real',impacto:'Impacto publicado',violaciones:[{regla:'RN-01',citaId:'cita-1',detalle:'Precio registrado distinto'},{regla:'RN-02',citaId:'cita-1',detalle:'Anticipo insuficiente real'},{regla:'RN-03',citaId:'cita-1',detalle:'Duración requerida superpuesta'}]};
    vi.spyOn(globalThis,'fetch').mockImplementation(async () => new Response(JSON.stringify({...state,diagnostico:diagnostic})));
    render(<App/>); await create();
    for (const text of [diagnostic.esperado,diagnostic.observado,diagnostic.impacto]) expect(screen.getByText(text)).toBeInTheDocument();
    for (const violation of diagnostic.violaciones) expect(screen.getByText(violation.regla + ' · ' + violation.citaId)).toBeInTheDocument();
    expect(screen.queryByText('Sin violaciones reportadas en este snapshot.')).not.toBeInTheDocument();
  });
  it('expone todos los cuerpos HTTP de pago, cambio, transiciones, canje y reinicio', async () => {
    const fixture = {...state, escenario:'B', citas:[{id:'cita-1',clienteId:'cliente-a',barberoId:'barbero-1',servicio:'BASICO',estado:'CONFIRMADA',inicio:'2026-01-15T10:00:00',finReservado:'2026-01-15T10:30:00',finRequerido:'2026-01-15T10:30:00',precioAcordado:'10.00',precioCorrecto:'10.00',duracionReservada:30,duracionRequerida:30,totalPagado:'5.00',saldoPendiente:'5.00',anticipoRequerido:'5.00',pagos:[{monto:'5.00'}]}]};
    const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify(fixture)));
    render(<App/>); await create();
    async function action(label: string, suffix: string, body: object) {
      fireEvent.click(screen.getByRole('button',{name:label}));
      await waitFor(()=>expect(fetcher).toHaveBeenLastCalledWith('/api/sesiones/s1' + suffix,expect.objectContaining({method:'POST',body:JSON.stringify(body)})));
      await waitFor(()=>expect(screen.getByRole('button',{name:label})).toBeEnabled());
    }
    fireEvent.change(screen.getByLabelText('Monto USD (cadena decimal)'),{target:{value:'2.50'}});
    await action('Registrar pago','/citas/cita-1/pagos',{monto:'2.50'});
    await action('Cambiar servicio','/citas/cita-1/cambiar-servicio',{servicio:'PREMIUM'});
    fireEvent.change(screen.getByLabelText('Pago adicional USD (opcional)'),{target:{value:'12.50'}});
    await action('Cambiar servicio','/citas/cita-1/cambiar-servicio',{servicio:'PREMIUM',pagoAdicional:'12.50'});
    for (const verb of ['Confirmar','Cancelar','Completar']) await action(verb,'/citas/cita-1/' + verb.toLowerCase(),{});
    await action('Canjear recompensa','/clientes/cliente-a/canjes',{});
    await action('Reiniciar sesión actual','/reiniciar',{});
  });
  it('crea CONTROL B/C y cada modo aislado con su escenario, conservando la evidencia previa', async () => {
    const fetcher=serve(); render(<App/>); await create();
    expect(fetcher).toHaveBeenCalledWith('/api/sesiones',expect.objectContaining({body:'{"modo":"CONTROL","escenario":"C"}'}));
    fireEvent.change(screen.getByLabelText('Escenario'),{target:{value:'B'}});
    fireEvent.click(screen.getByRole('button',{name:'Crear sesión'}));
    await waitFor(()=>expect(fetcher).toHaveBeenLastCalledWith('/api/sesiones',expect.objectContaining({body:'{"modo":"CONTROL","escenario":"B"}'})));
    for (const [modo,escenario] of [['ENCAPSULAMIENTO','B'],['ABSTRACCION','C'],['HERENCIA','C'],['POLIMORFISMO','C']]) {
      await waitFor(()=>expect(screen.getByRole('button',{name:'Crear sesión'})).toBeEnabled());
      fireEvent.change(screen.getByLabelText('Modo'),{target:{value:modo}});
      fireEvent.click(screen.getByRole('button',{name:'Crear sesión'}));
      await waitFor(()=>expect(fetcher).toHaveBeenLastCalledWith('/api/sesiones',expect.objectContaining({body:JSON.stringify({modo,escenario})})));
    }
    await waitFor(()=>expect(screen.getByRole('button',{name:'Crear sesión'})).toBeEnabled());
    expect(screen.getAllByText(/Operación anterior/).length).toBe(5);
  });
  it('si fallan acción y GET no presenta el estado anterior como posterior verificado', async () => {
    const fetcher=serve(); render(<App/>); await create();
    fetcher.mockRejectedValue(new TypeError('offline'));
    fireEvent.click(screen.getByRole('button',{name:'Canjear recompensa'}));
    await screen.findByRole('alert');
    expect(screen.getByTestId('despues')).toHaveTextContent('Sin snapshot verificado');
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo actualizar');
  });
});

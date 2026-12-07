import { describe, it, expect, vi } from 'vitest';
import { abrirSesion, request, CLAVE_SESION } from './api';
describe('adaptador HTTP', () => {
  it('envía importes decimales como cadenas sin transformación', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));
    await request('/s/citas/c/cambiar-servicio', { servicio: 'PREMIUM', pagoAdicional: '12.50' });
    expect(fetcher).toHaveBeenCalledWith('/api/sesiones/s/citas/c/cambiar-servicio', expect.objectContaining({ method: 'POST', body: '{"servicio":"PREMIUM","pagoAdicional":"12.50"}' }));
  });
  it('conserva el rechazo del backend, nunca lo convierte en éxito', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({codigo:'REGLA', mensaje:'Anticipo insuficiente'}), {status:409}));
    await expect(request('/s/citas/c/confirmar', {})).rejects.toThrow('Anticipo insuficiente');
  });
  it('informa una caída de red en español', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(request('/s')).rejects.toThrow('No se pudo conectar');
  });
});
describe('abrirSesion', () => {
  it('el error HTTP conserva el estado y muestra solo el mensaje de la API', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({codigo:'X', mensaje:'No existe'}), {status:404}));
    await expect(request('/s')).rejects.toMatchObject({ status: 404, message: 'No existe' });
  });
  it('dos aperturas simultáneas crean una sola sesión y guardan ese mismo id', async () => {
    localStorage.removeItem(CLAVE_SESION);
    let contador = 0;
    const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      contador += 1;
      return new Response(JSON.stringify({ id: 'sesion-' + contador }), { status: 201 });
    });
    const [primera, segunda] = await Promise.all([abrirSesion(), abrirSesion()]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(primera.id).toBe('sesion-1');
    expect(segunda.id).toBe('sesion-1');
    expect(localStorage.getItem(CLAVE_SESION)).toBe('sesion-1');
  });
});
describe('abrirSesion por ambiente', () => {
  it('cada ambiente crea su propia sesión con su {modo, escenario} y las aperturas simultáneas se comparten', async () => {
    localStorage.clear();
    let contador = 0;
    const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      contador += 1;
      return new Response(JSON.stringify({ id: 'sesion-' + contador }), { status: 201 });
    });
    const [a, b, c] = await Promise.all([abrirSesion('CONTROL'), abrirSesion('CONTROL'), abrirSesion('EXPERIMENTO')]);
    const cuerpos = fetcher.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
    expect(cuerpos).toEqual([{ modo: 'CONTROL', escenario: 'UNICO' }, { modo: 'APLICACION', escenario: 'UNICO' }]);
    expect(a.id).toBe(b.id);
    expect(c.id).not.toBe(a.id);
    expect(localStorage.getItem('barberbooking.sesion.control')).toBe(a.id);
    expect(localStorage.getItem(CLAVE_SESION)).toBe(c.id);
  });
});

import { describe, it, expect, vi } from 'vitest';
import { request } from './api';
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

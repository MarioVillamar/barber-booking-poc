import { vi } from 'vitest';
import type { Cita, Sesion } from './types';

export const cita = (extra: Partial<Cita> = {}): Cita => ({
  id: 'cita-3', clienteId: 'cliente-a', barberoId: 'barbero-1', servicio: 'BASICO', estado: 'PENDIENTE',
  inicio: '2026-01-15T10:00:00', finReservado: '2026-01-15T10:30:00', finRequerido: '2026-01-15T10:30:00',
  precioAcordado: '10.00', precioCorrecto: '10.00', duracionReservada: 30, duracionRequerida: 30,
  totalPagado: '0.00', saldoPendiente: '10.00', anticipoRequerido: '5.00', pagos: [], ...extra,
});

export const sesion = (citas: Cita[] = [], puntos = 0): Sesion => ({
  id: 's1', modo: 'APLICACION', escenario: 'UNICO',
  catalogo: [
    { codigo: 'BASICO', nombre: 'Corte básico', precio: '10.00', anticipo: '5.00', duracionMinutos: 30, puntos: 1 },
    { codigo: 'PREMIUM', nombre: 'Corte premium', precio: '20.00', anticipo: '10.00', duracionMinutos: 90, puntos: 3 },
  ],
  clientes: [
    { id: 'cliente-a', nombre: 'Valeria Andrade', puntos, recompensas: 0 },
    { id: 'cliente-b', nombre: 'Otro Cliente', puntos: 3, recompensas: 0 },
  ],
  barberos: [{ id: 'barbero-1', nombre: 'Barbero' }],
  citas,
  diagnostico: { violaciones: [{ regla: 'RN-02', citaId: 'cita-3', detalle: 'DETALLE-SECRETO' }], esperado: 'ESPERADO-SECRETO', observado: 'OBSERVADO-SECRETO', impacto: 'IMPACTO-SECRETO' },
});

export const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
export const rechazo = (mensaje: string, status = 409) => json({ codigo: 'REGLA', mensaje }, status);

/** Backend simulado: GET devuelve `estado`; POST devuelve `respuestas` en orden o `estado`. */
export function servidor(estado: Sesion, respuestas: Record<string, Response[]> = {}) {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    const metodo = init?.method ?? 'GET';
    const cola = respuestas[`${metodo} ${String(url)}`];
    return cola?.length ? cola.shift()! : json(estado, metodo === 'POST' && String(url) === '/api/sesiones' ? 201 : 200);
  });
  const llamadas = () => fetcher.mock.calls.map(([url, init]) => `${init?.method ?? 'GET'} ${String(url)}`);
  const cuerpo = (ruta: string) => {
    const hit = fetcher.mock.calls.find(([url, init]) => `${init?.method} ${String(url)}` === ruta);
    return hit?.[1]?.body === undefined ? undefined : JSON.parse(String(hit[1].body));
  };
  return { fetcher, llamadas, cuerpo };
}

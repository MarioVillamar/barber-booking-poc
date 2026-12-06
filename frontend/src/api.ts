import type { Sesion } from './types';

export async function request(path: string, body?: object): Promise<Sesion> {
  let response: Response;
  try {
    response = await fetch('/api/sesiones' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error('No se pudo conectar con el backend. El resultado de la operación es incierto.');
  }
  let data: unknown;
  try { data = await response.json(); }
  catch { throw new Error('Respuesta no válida del backend. Consulte el estado de la sesión.'); }
  if (!response.ok) {
    if (typeof data === 'object' && data !== null && 'mensaje' in data && typeof data.mensaje === 'string') {
      const code = 'codigo' in data && typeof data.codigo === 'string' ? data.codigo : response.status;
      throw new Error(String(code) + ': ' + data.mensaje);
    }
    throw new Error('La solicitud fue rechazada (HTTP ' + response.status + ').');
  }
  return data as Sesion;
}

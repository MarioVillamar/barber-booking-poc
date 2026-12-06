import type { Sesion } from './types';

export const CLAVE_SESION = 'barberbooking.sesion';

export class ApiError extends Error {
  status: number;
  constructor(mensaje: string, status: number) {
    super(mensaje);
    this.status = status;
  }
}

export async function request(path: string, body?: object): Promise<Sesion> {
  let response: Response;
  try {
    response = await fetch('/api/sesiones' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError('No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.', 0);
  }
  let data: unknown;
  try { data = await response.json(); }
  catch { throw new ApiError('Respuesta no válida del servidor.', response.status); }
  if (!response.ok) {
    if (typeof data === 'object' && data !== null && 'mensaje' in data && typeof data.mensaje === 'string') {
      throw new ApiError(data.mensaje, response.status);
    }
    throw new ApiError('La solicitud fue rechazada (HTTP ' + response.status + ').', response.status);
  }
  return data as Sesion;
}

let aperturaEnCurso: Promise<Sesion> | null = null;

/**
 * Reutiliza la sesión guardada; si ya no existe (404) crea una nueva y guarda su id.
 * Las llamadas simultáneas (p. ej. el doble efecto de StrictMode) comparten una sola apertura,
 * para no crear sesiones huérfanas ni guardar un id distinto del que se muestra.
 */
export function abrirSesion(): Promise<Sesion> {
  aperturaEnCurso ??= abrirSesionUnaVez().finally(() => { aperturaEnCurso = null; });
  return aperturaEnCurso;
}

async function abrirSesionUnaVez(): Promise<Sesion> {
  const guardada = localStorage.getItem(CLAVE_SESION);
  if (guardada) {
    try { return await request('/' + guardada); }
    catch (error) { if (!(error instanceof ApiError && error.status === 404)) throw error; }
  }
  const nueva = await request('', { modo: 'APLICACION', escenario: 'UNICO' });
  localStorage.setItem(CLAVE_SESION, nueva.id);
  return nueva;
}

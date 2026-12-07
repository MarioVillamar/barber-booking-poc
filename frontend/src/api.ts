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

export type Ambiente = 'EXPERIMENTO' | 'CONTROL';
export const AMBIENTES: Ambiente[] = ['CONTROL', 'EXPERIMENTO'];
export const CLAVE_AMBIENTE = 'barberbooking.ambiente';
/** Cada ambiente tiene su sesión guardada y su par {modo, escenario}; Experimento conserva la clave histórica. */
const CONFIG: Record<Ambiente, { clave: string; modo: string }> = {
  EXPERIMENTO: { clave: CLAVE_SESION, modo: 'APLICACION' },
  CONTROL: { clave: 'barberbooking.sesion.control', modo: 'CONTROL' },
};

export function ambienteGuardado(): Ambiente {
  return localStorage.getItem(CLAVE_AMBIENTE) === 'CONTROL' ? 'CONTROL' : 'EXPERIMENTO';
}
export function guardarAmbiente(ambiente: Ambiente): void {
  localStorage.setItem(CLAVE_AMBIENTE, ambiente);
}

const aperturasEnCurso: Partial<Record<Ambiente, Promise<Sesion>>> = {};

/**
 * Reutiliza la sesión guardada del ambiente; si ya no existe (404) crea una nueva y guarda su id.
 * Las llamadas simultáneas al mismo ambiente (p. ej. el doble efecto de StrictMode) comparten una sola apertura,
 * para no crear sesiones huérfanas ni guardar un id distinto del que se muestra.
 */
export function abrirSesion(ambiente: Ambiente = 'EXPERIMENTO'): Promise<Sesion> {
  aperturasEnCurso[ambiente] ??= abrirSesionUnaVez(ambiente).finally(() => { delete aperturasEnCurso[ambiente]; });
  return aperturasEnCurso[ambiente];
}

async function abrirSesionUnaVez(ambiente: Ambiente): Promise<Sesion> {
  const { clave, modo } = CONFIG[ambiente];
  const guardada = localStorage.getItem(clave);
  if (guardada) {
    try { return await request('/' + guardada); }
    catch (error) { if (!(error instanceof ApiError && error.status === 404)) throw error; }
  }
  const nueva = await request('', { modo, escenario: 'UNICO' });
  localStorage.setItem(clave, nueva.id);
  return nueva;
}

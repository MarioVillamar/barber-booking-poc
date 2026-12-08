import type { Servicio } from './types';

export const dinero = (importe: string) => '$' + importe;
export const hora = (iso: string) => iso.slice(11, 16);
export const nombreServicio = (catalogo: Servicio[], codigo: string) => catalogo.find((s) => s.codigo === codigo)?.nombre ?? codigo;

export function fechaLarga(iso: string) {
  const [anio, mes, dia] = iso.slice(0, 10).split('-').map(Number);
  return new Date(anio, mes - 1, dia).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
}
export function fechaCorta(iso: string) {
  const [anio, mes, dia] = iso.slice(0, 10).split('-').map(Number);
  return new Date(anio, mes - 1, dia).toLocaleDateString('es', { day: 'numeric', month: 'short' }).replace('.', '');
}

const centavos = (importe: string) => Math.round(Number(importe) * 100);
/** Resta importes ya calculados por el backend (en centavos enteros) para mostrar cuánto falta; nunca negativo. */
export const faltante = (objetivo: string, pagado: string) => (Math.max(0, centavos(objetivo) - centavos(pagado)) / 100).toFixed(2);

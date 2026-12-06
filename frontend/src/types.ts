export interface Servicio { codigo: string; nombre: string; precio: string; duracionMinutos: number; puntos: number }
export interface Cliente { id: string; nombre: string; puntos: number; recompensas: number }
export interface Barbero { id: string; nombre: string }
export interface Pago { monto: string }
export interface Cita {
  id: string; clienteId: string; barberoId: string; servicio: string; estado: string;
  inicio: string; finReservado: string; finRequerido: string;
  precioAcordado: string; precioCorrecto: string; duracionReservada: number; duracionRequerida: number;
  totalPagado: string; saldoPendiente: string; anticipoRequerido: string; pagos: Pago[];
}
export interface Violacion { regla: string; citaId: string; detalle: string }
export interface Diagnostico { violaciones: Violacion[]; esperado: string; observado: string; impacto: string }
export interface Sesion {
  id: string; modo: string; escenario: string; catalogo: Servicio[]; clientes: Cliente[];
  barberos: Barbero[]; citas: Cita[]; diagnostico: Diagnostico;
}
export const modos = {
  CONTROL: 'CONTROL · referencia protegida',
  ABSTRACCION: '01 · Abstracción',
  ENCAPSULAMIENTO: '02 · Encapsulamiento',
  HERENCIA: '03 · Herencia',
  POLIMORFISMO: '04 · Polimorfismo',
} as const;
export type Modo = keyof typeof modos;

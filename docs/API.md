# Contrato de integración BarberBooking

Contrato fijo para implementar backend y frontend independientemente. Complementa el contrato orientativo del PRD sin cambiar reglas. JSON; importes son cadenas con escala 2, fechas ISO locales. Solo loopback, sin CORS abierto; Vite usa proxy `/api` a `http://127.0.0.1:8080`.

## Solicitudes
Usar exactamente métodos, rutas y cuerpos del PRD sección 7. `modo`: CONTROL, ABSTRACCION, ENCAPSULAMIENTO, HERENCIA, POLIMORFISMO; `escenario`: B o C. `servicio`: BASICO o PREMIUM. Creación devuelve 201; otras operaciones 200. Respuesta de todas las operaciones exitosas: snapshot completo abajo. Rechazo: `{codigo,mensaje}` con 400/404/409. Tras rechazo el frontend consulta GET, sin inferir si hubo cambios.

IDs opacos de sesión; fixtures internos estables: clientes `cliente-a`, `cliente-b`, `cliente-c`; barbero `barbero-1`; citas `cita-1`, `cita-2`, `cita-3` en B. Inicio B: 2026-01-15T10:00:00, 10:30, 11:00; básico confirmado y pagado 5.00 en cada una. C de ABSTRACCION/CONTROL empieza vacío. C de HERENCIA/POLIMORFISMO empieza con dos básicos confirmados pagados (10:00 y 10:30) para completar manualmente. Para comparación equivalente CONTROL/C también puede preparar esos dos mediante operaciones públicas. Nuevas citas usan IDs deterministas monotónicos por sesión. Reinicio restaura fixture y contador, conserva ID de sesión.

Cuerpo de cambio: `{servicio:"PREMIUM",pagoAdicional:"12.50"}`; omisión equivale a 0.00. El pago adicional se valida junto al precio propuesto, nunca contra el precio anterior. En modo defectuoso el setter es la única causa del cambio incoherente; los pagos positivos se validan contra el precio registrado. No se fabrican valores para demostrar fallos.

## Snapshot
```typescript
interface Sesion {
  id: string;
  modo: string;
  escenario: string;
  catalogo: Servicio[];
  clientes: Cliente[];
  barberos: Barbero[];
  citas: Cita[];
  diagnostico: Diagnostico;
}
interface Servicio { codigo: string; nombre: string; precio: string; duracionMinutos: number; puntos: number }
interface Cliente { id: string; nombre: string; puntos: number; recompensas: number }
interface Barbero { id: string; nombre: string }
interface Pago { monto: string }
interface Cita {
  id: string; clienteId: string; barberoId: string; servicio: string; estado: string;
  inicio: string; finReservado: string; finRequerido: string;
  precioAcordado: string; precioCorrecto: string;
  duracionReservada: number; duracionRequerida: number;
  totalPagado: string; saldoPendiente: string; anticipoRequerido: string;
  pagos: Pago[];
}
interface Violacion { regla: string; citaId: string; detalle: string }
interface Diagnostico {
  violaciones: Violacion[];
  esperado: string;
  observado: string;
  impacto: string;
}
```

`catalogo.puntos` muestra puntos correctos de referencia, no los heredados defectuosos. `diagnostico` deriva observaciones e impacto del estado real (citas, pagos, acreditaciones y canjes); solo `esperado` es hipótesis textual del PRD. Detecta también RN-04 tras cancelación y RN-05 tras canje mediante registro de acreditaciones, no solo saldo actual. No repara el estado. Expone RN-03 por duración requerida incluyendo citas completadas que materializan el solapamiento de EXP-02, sin bloquear la continuación defectuosa. El frontend no calcula puntos, importes, elegibilidad ni violaciones.

## Flujo visual
Selección de experimento y escenario de CONTROL; crear/reiniciar. Formularios públicos para reserva, pago, cambio con pago adicional, confirmación, cancelación, finalización y canje; controles visibles incluso ante rechazo de negocio. Listado de agenda y citas, catálogo, saldos y recompensas. Conservar snapshot anterior a cada acción y mostrar ambos JSON como evidencia inspeccionable, más resumen tabular actual. Comparación CONTROL mediante repetir mismas operaciones en nueva sesión; hipótesis identificadas explícitamente.

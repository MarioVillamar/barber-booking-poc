# Contrato de integración BarberBooking

Contrato fijo para implementar backend y frontend independientemente. Complementa el contrato orientativo del PRD sin cambiar reglas. JSON; importes son cadenas con escala 2, fechas ISO locales. Solo loopback, sin CORS abierto; Vite usa proxy `/api` a `http://127.0.0.1:8080`.

## Solicitudes
Usar exactamente métodos, rutas y cuerpos del PRD sección 7. `modo`: CONTROL, ABSTRACCION, ENCAPSULAMIENTO, HERENCIA, POLIMORFISMO; `escenario`: B o C. `servicio`: BASICO o PREMIUM. Creación devuelve 201; otras operaciones 200. Respuesta de todas las operaciones exitosas: snapshot completo abajo. Rechazo: `{codigo,mensaje}` con 400/404/409. Tras rechazo el frontend consulta GET, sin inferir si hubo cambios.

IDs opacos de sesión; fixtures internos estables: clientes `cliente-a`, `cliente-b`, `cliente-c`; barbero `barbero-1`; citas `cita-1`, `cita-2`, `cita-3` en B. Inicio B: 2026-01-15T10:00:00, 10:30, 11:00; básico confirmado y pagado 5.00 en cada una, con 1 punto ya acreditado por cliente. C de ABSTRACCION/CONTROL/POLIMORFISMO empieza vacío. C de HERENCIA empieza con dos básicos confirmados pagados (10:00 y 10:30) y 6 puntos ya acreditados al reservar; completarlos no suma más. Para comparación equivalente CONTROL/C también puede preparar esos dos mediante operaciones públicas. Nuevas citas usan IDs deterministas monotónicos por sesión. Reinicio restaura fixture y contador, conserva ID de sesión.

**Cambio de alcance aprobado:** los modos distintos de CONTROL usan `Fidelizacion.alReservar(Cita)`: Básico acredita 1 al reservar (3 en HERENCIA/APLICACION); Premium 3. Cancelar conserva puntos y completar no suma otra vez. CONTROL usa `alCompletar(Cita)`: 0 puntos al reservar y cancelar; al completar una cita pagada por completo acredita una vez (Básico 1, Premium 3), por lo que cinco básicos cancelados sin pago no permiten canje. El diagnóstico conserva esa causa histórica; no se reparan los puntos al cambiar servicio (Básico1 → Premium sigue1 y puede añadir RN-05).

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

`anticipoRequerido` es el umbral **efectivo usado por Cita.confirmar()**, no necesariamente el 50% correcto: para Premium en POLIMORFISMO/APLICACION vale "5.00"; en CONTROL vale "17.50". El diagnóstico RN-02 compara siempre contra `servicio.anticipo()` correcto (17.50), sin reparar el estado. Tras confirmar con 5.00 se observa RN-02; pagar los 35.00 completos la elimina.

`catalogo.puntos` muestra puntos correctos de referencia, no los heredados defectuosos. `diagnostico` deriva observaciones e impacto del estado real (citas, pagos, acreditaciones y canjes); solo `esperado` es hipótesis textual del PRD. Detecta también RN-04 tras cancelación y RN-05 tras canje mediante registro de acreditaciones, no solo saldo actual. No repara el estado. Expone RN-03 por duración requerida incluyendo citas completadas que materializan el solapamiento de EXP-02, sin bloquear la continuación defectuosa. El frontend no calcula puntos, importes, elegibilidad ni violaciones.

## Flujo visual (laboratorio anterior, reemplazado)
El laboratorio con selector de modo, diagnóstico y evidencias quedó reemplazado el 2026-12-06 por la aplicación del cliente descrita abajo, que ahora ofrece solo un selector Control | Experimento. Los modos específicos se conservan en la API para las pruebas automáticas y la guía.

## Aplicación del cliente (modo APLICACION)
Decisión del usuario (2026-12-06): el frontend es **una sola aplicación de cliente**, aparentemente terminada, sin diagnósticos ni evidencias y con un selector visible de ambiente (Control | Experimento). El cliente aprovecha los fallos usando la app normalmente.

- Crear con `{modo:"APLICACION", escenario:"UNICO"}`. `APLICACION` solo admite `UNICO` y `UNICO` solo `APLICACION`; `CONTROL` admite B, C y `UNICO`; los demás modos rechazan `UNICO` (400 «Modo incompatible con escenario»). Ambiente Experimento = `APLICACION`/`UNICO`; ambiente Control = `CONTROL`/`UNICO` con el mismo fixture (Lucía sin puntos; `cita-1` y `cita-2` de otros clientes a las 10:30 y 11:00). La fidelización depende del modo: `alReservar` salvo en CONTROL, que usa `alCompletar` al completar.
- Composición real de objetos: fidelización por reserva (EXP-01), `ServicioBasicoDefectuoso extends ServicioPremium` para BASICO (EXP-03) y `CitaExpuesta` con setter de servicio (EXP-02). También `AnticipoSobrecargado` (EXP-04), que selecciona `calcular(Servicio)` con 5.00 por el tipo declarado; la sobrecarga Premium de 17.50 no se selecciona en esa llamada. Se componen los cuatro defectos por decisión del usuario.
- Fixture UNICO: `cliente-a` es la usuaria de la app, sin citas ni puntos; `cliente-b` y `cliente-c` con nombres ficticios realistas; `barbero-1`. Reservas de otros clientes: `cliente-b` básico 2026-01-15T10:30 y `cliente-c` básico 11:00, ambas pagadas 5.00 y confirmadas (`cita-1`, `cita-2`). Al crearse en APLICACION, el propio modelo les acredita puntos; en CONTROL todos empiezan con 0. Las nuevas citas continúan la numeración; reiniciar restaura el fixture.
- Hipótesis observables en la app: reservar un básico suma 3 puntos al instante y cancelarlo no los quita; con dos reservas canceladas ya se puede canjear. Reservar básico 10:00, pagar 5.00, confirmar y cambiar a premium sin pago adicional deja un premium de $10 y 30 min; pagar el saldo de 5.00 y simular la atención completa el premium por $10. Reservar premium directamente a las 10:00 se rechaza con 409, porque la disponibilidad sí usa 90 min. En un recorrido independiente tras reiniciar: Premium directo 15/01/2026 11:30 confirma con 5.00 (precio 35.00, duración 90, RN-02 observable inmediatamente); completar exige aún los 35.00.

### Comportamiento del frontend
- Guarda el id de sesión en `localStorage`; si `GET` responde 404 (backend reiniciado), crea una nueva. Ofrece **restablecer datos de demostración** (`POST /reiniciar`) de forma discreta.
- Muestra solo información de cliente: catálogo; horarios ocupados según el intervalo reservado (`inicio`–`finReservado`) de citas PENDIENTE/CONFIRMADA; sus citas con servicio, horario, precio registrado (`precioAcordado`), pagado, saldo y anticipo; puntos y recompensas. **No muestra** `diagnostico`, `precioCorrecto` ni `duracionRequerida`.
- Acciones según el estado devuelto por la API. PENDIENTE: pagar anticipo (monto `anticipoRequerido`) y confirmar, o cancelar. CONFIRMADA: pagar saldo (monto `saldoPendiente`), cambiar servicio con pago adicional opcional, simular atención de la barbería (`completar`). COMPLETADA/CANCELADA: sin acciones. Canje desde los puntos. El backend decide; sus rechazos se muestran en lenguaje de cliente con el `mensaje` recibido.

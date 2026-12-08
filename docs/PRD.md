# PRD — BarberBooking | Mini POC POO
**Versión:** 1.0 · **Estado:** propuesta para implementación · **Fecha:** 2026-12-05

## 1. Propósito y alcance
Demostrar que un sistema orientado a objetos puede compilar y ejecutar operaciones normales, pero permitir beneficios indebidos cuando el modelo o diseño no protege las reglas del negocio. La guía de semana 2 exige variantes de entidades, estado mutable, cálculos, tres o más reglas y un fallo observable por cada pilar: abstracción, encapsulamiento, herencia y polimorfismo.

Incluye exclusivamente B (cambio de servicio) y C (fidelización), con cuatro experimentos y controles de alcance limitado: CONTROL ejecuta la fidelización correcta. React es un banco de pruebas visual para operaciones reales del backend Java, no una aplicación comercial. Excluye reagendamiento, penalizaciones, reembolsos, pagos reales, autenticación, persistencia y administración de barberías. Se conserva cancelación simple de reservas pendientes.

## 2. Dominio y supuestos explícitos
Una barbería dispone de barberos, clientes y un catálogo fijo. Una cita reserva tiempo de un barbero para un cliente y un servicio. Los precios no cambian durante el experimento.

| Servicio | Precio USD | Duración | Anticipo mínimo | Puntos |
|---|---:|---:|---:|---:|
| Básico | 10.00 | 30 min | 5.00 | 1 |
| Premium | 35.00 | 90 min | 17.50 | 3 |

Supuestos adoptados para cerrar ambigüedades:
- Una cita pendiente ocupa horario hasta cancelarse o completarse. Intervalos semiabiertos `[inicio, fin)`; citas contiguas son válidas. Una sola zona horaria local (Quito), sin cálculo de zonas ni restricciones de jornada laboral.
- El precio y duración se fijan al reservar y solo cambian mediante una operación explícita de cambio de servicio. El inicio y barbero permanecen fijos.
- Anticipo del 50%; se permiten pagos parciales positivos hasta el precio registrado. La confirmación requiere anticipo suficiente; la finalización exige confirmación y pago total. El cambio protegido de una cita confirmada exige disponibilidad y anticipo suficiente para el nuevo precio. Si falta alguno, se rechaza sin mutación. No se permiten cambios a un precio inferior al total ya pagado; no hay reembolsos.
- Cancelar solo citas pendientes sin pagos; libera horario. Citas completadas y canceladas son terminales. La finalización es una acción simulada del barbero, sin reloj real.
- Los puntos pertenecen al cliente. Cada cita elegible acredita una sola vez. Cinco puntos se canjean por una recompensa de corte básico valorada comercialmente en $10; el canje consume cinco puntos. La recompensa es un registro, no una nueva cita ni genera puntos.
- Todas las operaciones son secuenciales por sesión. Reiniciar elimina todos los datos de esa sesión. No se evalúan concurrencia distribuida, fraude real ni pérdidas contables.

## 3. Modelo conceptual de referencia
| Concepto | Responsabilidad / comportamiento |
|---|---|
| Cliente | Identidad y titularidad de fidelización. |
| Barbero | Identidad y agenda asignada. |
| Agenda | Reservar/liberar intervalos; comprobar solapamiento excluyendo la propia cita al cambiar servicio. |
| Cita | Identidad, cliente, barbero, servicio, intervalo reservado, precio acordado, pagos y estado; confirmar, cambiar servicio, cancelar, completar. |
| Intervalo | Inicio y fin coherentes; detectar solapamiento. |
| Servicio | Contrato de precio, duración y cálculo de puntos. Básico y premium son variantes hermanas en el control. |
| Pago | Registro de importe simulado asociado a cita. |
| Fidelizacion | Acreditar por cita elegible, impedir duplicados, consultar saldo y canjear. |
| EstadoCita | PENDIENTE, CONFIRMADA, COMPLETADA, CANCELADA. |

Relaciones: Cliente 1:N Cita; Barbero 1:N Cita mediante Agenda; Cita N:1 Servicio; Cita 1:N Pago; Cliente 1:1 Fidelizacion. El intervalo reservado es distinto de la duración requerida por el servicio, distinción necesaria para observar EXP-02. No confundir reserva con prestación efectiva.

Estados: PENDIENTE → CONFIRMADA → COMPLETADA; PENDIENTE → CANCELADA (sin pagos). La guía HTML contemplaba cancelación confirmada; se restringe aquí porque no se modelan reembolsos ni penalizaciones.

## 4. Reglas de negocio e invariantes de referencia
| ID | Regla verificable |
|---|---|
| RN-01 | Precio acordado y duración reservada corresponden al servicio contratado. |
| RN-02 | Una cita confirmada tiene pagado al menos 50% del precio correcto del servicio contratado. |
| RN-03 | No existen intervalos de citas activas superpuestos para el mismo barbero. La duración real requerida también debe caber en la agenda. |
| RN-04 | Solo una cita completada y totalmente pagada acredita puntos, una única vez. |
| RN-05 | Básico acredita 1 punto; premium acredita 3. |
| RN-06 | Canjear consume 5 puntos; saldo nunca negativo. |
| RN-07 | Pagos positivos, acumulado no superior al precio acordado; completar requiere pago total y confirmación. |
| RN-08 | Solo se permiten las transiciones de estado descritas; estados terminales no admiten modificaciones. |

RN-01 a RN-06 proceden de la propuesta HTML, con precisiones; RN-07/08 cierran supuestos de ejecución. RN-04 combina una precondición de acreditación con una restricción de unicidad. RN-03 es una regla entre citas, no una invariante local de Cita.

## 5. Requerimientos funcionales
| ID | Capacidad |
|---|---|
| RF-01 | Crear/reiniciar sesión de experimento con modo y fixture determinista. |
| RF-02 | Consultar catálogo, citas, agenda, pagos y saldo de puntos de la sesión. |
| RF-03 | Reservar cita pendiente para cliente, barbero, servicio e inicio. |
| RF-04 | Registrar pago simulado y confirmar cita cuando cumple anticipo. |
| RF-05 | Cambiar servicio de cita confirmada, conservando inicio y barbero. |
| RF-06 | Cancelar reserva pendiente sin pagos y liberar intervalo. |
| RF-07 | Completar cita confirmada totalmente pagada y ejecutar acreditación. |
| RF-08 | Canjear recompensa cuando el saldo permite consumir cinco puntos. |
| RF-09 | Mostrar comparación de resultado esperado y estado observado, incluyendo reglas violadas. |

## 6. Diseño defectuoso y experimentos
Decisión posterior aprobada (superada parcialmente por la del selector de ambiente): EXP-01 está activo en los modos experimento; por tanto, no hay aislamiento de un solo defecto por sesión. CONTROL compara precio/duración, anticipo, disponibilidad, pagos, transiciones y fidelización: acredita con `alCompletar` (RN-04 protegida). Los resultados siguientes definen el contrato experimental; la evidencia ejecutada se registra en README.

### EXP-01 — Abstracción (escenario C)
Defecto: el modelo de fidelización usa el hecho `reserva creada` como sustituto de `servicio completado y pagado`; acredita al reservar y no revierte al cancelar. No acreditar nuevamente al completar en ningún modo.

Fidelización actual (decisión posterior del usuario): una sola clase concreta `Fidelizacion`, con mapa y contadores privados; Cliente contiene una `Fidelizacion`. Dos métodos ejecutables: `alReservar(Cita)` (defectuoso; lo usan todos los modos salvo CONTROL) acredita al reservar, y `alCompletar(Cita)` (correcto; lo usa CONTROL) exige cita COMPLETADA y pagada por completo y acredita una vez por cita. `SesionExperimento` enruta: `reservarInterno` llama a `alReservar` solo si el modo no es CONTROL y `completar` llama a `alCompletar` solo en CONTROL; cancelar nunca acredita. No hay interfaz de fidelización, clases alternativas, selección por herencia ni hooks vacíos.
Fixture: cliente sin puntos; cinco reservas básicas pendientes, sin pagos, en intervalos disponibles. Cancelar cada una y solicitar canje.
- CONTROL (ejecutable): 0 puntos al reservar y cancelar, canje rechazado; +1 por Básico (+3 Premium) solo al completar y pagar por completo.
- Activo en ABSTRACCION y CONTROL: 5 puntos antes del canje, 1 recompensa, saldo final 0, ningún servicio completado ni pagado.
- Regla: RN-04. Impacto: recompensa de valor comercial $10 sin consumo elegible.

### EXP-02 — Encapsulamiento (escenario B)
Defecto: Cita expone un setter independiente de servicio. El caso de uso lo invoca sin recalcular precio, duración ni suficiencia del anticipo. No modificar manualmente otros campos para fabricar el resultado.
Fixture: cliente A con básico confirmado 10:00–10:30 y $5 pagados; mismo barbero tiene citas confirmadas B y C de 10:30–11:00 y 11:00–11:30.
Acciones: cambiar A a premium; consultar estado; pagar los $5 restantes registrados y completar si el sistema lo permite.
- Esperado: cambio rechazado; cita A permanece básica, $10, 30 min, $5 pagados. La continuación, si se ejecuta, completa un básico legítimo.
- Defectuoso: premium confirmado por $10, intervalo reservado de 30 min, anticipo $5 en lugar de $17.50; duración requerida 90 min invade dos citas. Tras pagar saldo registrado, completa premium por $10.
- Reglas: RN-01/02/03 (RN-03 se viola en disponibilidad requerida, no necesariamente en intervalos almacenados). Impacto: $25 de ingreso potencial no percibido y 60 min no reservados. No afirmar pérdida efectiva hasta completar el servicio simulado.
- Control adicional: con horario libre, cambiar básico a premium aportando $12.50 de pago adicional sobre los $5 iniciales. El control valida y aplica el pago y cambio atómicamente: precio $35, duración 90 min, total pagado $17.50. Si falla disponibilidad, no registra el pago ni cambia la cita.

### EXP-03 — Herencia (escenario C)
Defecto: `ServicioBasicoDefectuoso extends ServicioPremium`; sobrescribe precio y duración con valores básicos, pero hereda `calcularPuntos()` = 3. Fidelización sí delega en el método del objeto, pero acredita al reservar en los modos experimento.
Fixture HERENCIA: dos básicos confirmados y pagados ($20 total), con 6 puntos ya acreditados al reservar, antes de completar. CONTROL prepara dos básicos equivalentes y ya tiene 2 puntos; solicitar canje compara cantidades, no el evento de elegibilidad.
- CONTROL, cantidad de referencia: 2 puntos desde la reserva, canje rechazado; RN-04 también está infringida.
- Defectuoso: 6 puntos, canje exitoso, saldo final 1.
- Regla: RN-05. Impacto: recompensa anticipada por una jerarquía semánticamente incorrecta.

### EXP-04 — Polimorfismo (escenario C)
Defecto: `AnticipoSobrecargado` sobrecarga `calcular(Servicio servicio)` → 5.00 y `calcular(ServicioPremium servicio)` → 17.50. El coordinador recibe un parámetro declarado `Servicio`: Java selecciona la primera firma al compilar, aunque el objeto sea Premium. La sobrecarga no es incorrecta por sí misma; se confunde su resolución estática con el despacho dinámico que requiere la regla. CONTROL delega en `servicio.anticipo()` (precio del objeto / 2).
Fixture: C vacío. Reservar Premium directamente el 15/01/2026 11:30–13:00, sin solapamientos; precio 35.00, duración 90 min. Pagar 5.00 y confirmar.
- Esperado CONTROL: 409 «Anticipo insuficiente», sin mutación; otros 12.50 permiten confirmar con 17.50.
- Defectuoso POLIMORFISMO/APLICACION: CONFIRMADA con 5.00, umbral efectivo expuesto 5.00, RN-02 contra referencia 17.50. Observar antes de pagar todo: el total 35.00 elimina RN-02 y sigue siendo obligatorio para completar. 4.99 se rechaza.
- Regla: RN-02. Impacto: confirmación con 12.50 menos de anticipo; no reducción del precio ni pérdida de 25.00. La jerarquía del modo POLIMORFISMO es correcta, pero la acreditación al reservar comparte EXP-01.

## 7. Contrato HTTP orientativo
JSON, prefijo `/api/sesiones`; identificadores opacos, importes como cadenas decimales, fechas ISO locales. El backend es autoridad de estado. No exponer setters arbitrarios mediante HTTP.

| Método y ruta | Acción |
|---|---|
| POST /api/sesiones | Crear sesión `{modo, escenario}` con fixture B o C. |
| GET /api/sesiones/{id} | Estado completo y diagnóstico de invariantes. |
| POST /api/sesiones/{id}/reiniciar | Restaurar fixture. |
| POST /api/sesiones/{id}/citas | Reservar `{clienteId, barberoId, servicio, inicio}`. |
| POST /api/sesiones/{id}/citas/{citaId}/pagos | Registrar `{monto}`. |
| POST /api/sesiones/{id}/citas/{citaId}/confirmar | Confirmar. |
| POST /api/sesiones/{id}/citas/{citaId}/cambiar-servicio | `{servicio, pagoAdicional?}`; control valida y aplica atómicamente; defecto usa setter, sin pago adicional en prueba. |
| POST /api/sesiones/{id}/citas/{citaId}/cancelar | Cancelar. |
| POST /api/sesiones/{id}/citas/{citaId}/completar | Completar sin volver a acreditar puntos. |
| POST /api/sesiones/{id}/clientes/{clienteId}/canjes | Canjear recompensa. |

Éxito 200/201 con estado actualizado; 400 entrada inválida, 404 recurso inexistente, 409 regla de negocio impide operación. Error estructurado `{codigo, mensaje}`. Diagnóstico observa reglas sin reparar el estado defectuoso. CONTROL puede usarse con ambos fixtures; cada modo defectuoso solo con su escenario asociado.

## 8. Aplicación React del cliente
**Decisión del 2026-12-06 (reemplaza el laboratorio anterior):** el frontend es una sola aplicación para el cliente final, sin reglas, diagnósticos ni evidencias; los fallos se descubren usándola normalmente. **Decisión posterior (sustituye «sin selector ni CONTROL»):** la app muestra un selector visible **Control | Experimento**. Experimento = sesión `APLICACION`/`UNICO` (cuatro defectos); Control = sesión `CONTROL`/`UNICO` con el mismo fixture y fidelización correcta al completar. Cada ambiente tiene su sesión y datos; «Restablecer datos de demostración» solo reinicia el activo; React no calcula reglas.

- Sesión `APLICACION` con escenario `UNICO` (contrato en `docs/API.md`): combina los objetos defectuosos de EXP-01, EXP-02, EXP-03 y EXP-04 sobre una agenda con reservas de otros clientes a las 10:30 y 11:00 del 15/01/2026. La clienta empieza sin citas ni puntos.
- Rediseño aprobado por el usuario: EXP-04 deja de duplicar el caso de puntos de herencia y usa la sobrecarga de anticipo. Se compone también en APLICACION: Premium directo en horario libre confirma con 5.00, sin alterar precio 35.00/duración 90 ni la exigencia de pago total para completar. El diagnóstico mantiene la referencia del 50%.
- Pantallas: reservar (servicio, día, horario), mis citas (pagar anticipo y confirmar, cancelar, pagar saldo, cambiar servicio, atención simulada de la barbería) y mis puntos (saldo, recompensas, canje). Restablecer datos de demostración de forma discreta.
- React no calcula puntos, precios ni elegibilidad. Muestra horarios ocupados según el estado de la API y presenta los rechazos del backend.
- Los modos específicos siguen en la API para las pruebas automáticas, la comparación esperado/observado y la guía de exposición; CONTROL además se usa desde el selector de la app.

## 9. Calidad y aceptación
- Java 21, Maven, JUnit 5; Spring Boot solo para transporte HTTP; React/TS/Vite; memoria. Sin dependencias externas en ejecución ni credenciales. Arranque local documentado.
- Pruebas deterministas con fixtures independientes. Probar los cuatro resultados defectuosos y los controles ejecutables (CONTROL incluye RN-04 con `alCompletar`), incluidos saldos antes/después del canje, estado tras rechazo y ausencia de mutación parcial.
- Caracterización vigente (modos experimento): Premium acredita 3 al reservar y completar no duplica; cinco básicos reservados acreditan 5 y permiten un único canje; doble acreditación no aumenta saldo; intervalos contiguos válidos; reserva superpuesta rechazada; pago negativo o excesivo rechazado; cancelación libera horario; sesión nueva no comparte estado.
- Pruebas HTTP mínimas: creación/reinicio, flujo B y C, errores 400/409, aislamiento. Build frontend exitoso y recorrido manual de cada experimento. Registrar resultados reales, no inventar evidencia.
- Entregables: código backend/frontend, suite JUnit, README con comandos y tabla esperado/observado por EXP, documentación de dominio. La versión defectuosa es el objeto de estudio; CONTROL es referencia comparativa de las demás protecciones, no de fidelización.

## 10. Fuentes y decisiones
Guía `Mini POC Semana 2.pdf`, p. 1; propuesta `BarberBooking-MiniPOC.html`; conversación de alcance B/C y solicitud posterior de React. Los precios y reglas son ficticios. Se añaden API, Spring Boot, control de sesiones, reglas de pago/transiciones y canje explícito para hacer reproducible la POC. No representan requisitos de una barbería real. Cualquier cambio de política debe actualizar este PRD y las pruebas asociadas.

# Modelo experimental y trazabilidad

La POC compara decisiones de objetos Java, no respuestas prefabricadas. El dominio no conoce Spring ni HTTP. Cada sesión tiene un único modo; sus colecciones no se comparten con otras sesiones.

## Responsabilidades

| Objeto | Responsabilidad | Reglas |
|---|---|---|
| Servicio → ServicioBasico / ServicioPremium | Precio, duración, anticipo y despacho de calcularPuntos | RN-01,02,05 |
| Intervalo / Agenda | Intervalos semiabiertos, disponibilidad excluyendo cita propia | RN-03 |
| Cita / Pago / EstadoCita | Condiciones acordadas, pagos positivos, transiciones, cambio protegido | RN-01,02,07,08 |
| Cliente / Fidelizacion | Titularidad, historial de acreditaciones únicas y canjes | RN-04,05,06 |
| Barbero | Identidad de agenda | RN-03 |
| SesionExperimento | Fixtures, coordinación atómica de agenda/cita, reinicio | RF-01–08 |
| Diagnóstico | Comparar estado observado contra referencia sin repararlo | RF-09 |

Una cita conserva precio e intervalo reservados separados del servicio actual. Pagos se registran solo después de validar la operación completa. El cambio protegido comprueba disponibilidad, pago total propuesto y anticipo del nuevo precio antes de modificar nada. Las operaciones por sesión se serializan; HTTP utiliza snapshots DTO, no entidades mutables.


Fidelización actual (decisión posterior del usuario): una sola clase concreta `Fidelizacion`, con mapa y contadores privados; Cliente contiene una `Fidelizacion`. Dos métodos ejecutables: `alReservar(Cita)` (defectuoso; lo usan todos los modos salvo CONTROL) acredita al reservar, y `alCompletar(Cita)` (correcto; lo usa CONTROL) exige cita COMPLETADA y pagada por completo y acredita una vez por cita. `SesionExperimento` enruta: `reservarInterno` llama a `alReservar` solo si el modo no es CONTROL y `completar` llama a `alCompletar` solo en CONTROL; cancelar nunca acredita. No hay interfaz de fidelización, clases alternativas, selección por herencia ni hooks vacíos.

## Alcance de los modos: EXP-01 compartido

| EXP | Defecto real | Referencia / control disponible | Consecuencia esperada |
|---|---|---|---|
| 01 | Fidelización toma reserva por prestación | `alCompletar` ejecutable en CONTROL: solo completada/pagada, una vez | Cinco cancelaciones sin pagos permiten recompensa de $10 en los modos experimento; en CONTROL no hay puntos; RN-04 |
| 02 | Subtipo de Cita expone setter solo de servicio | Cambio atómico de servicio/condiciones/pago | Premium a $10/30 min, $5 anticipo, invade dos citas; RN-01/02/03 |
| 03 | ServicioBasicoDefectuoso extends ServicioPremium; sobrescribe precio/duración, no puntos | Básico y premium hermanos | Dos reservas básicas generan 6, no 2; canje deja 1. Cantidades comparables en CONTROL, ambos con EXP-01; RN-05 |
| 04 | AnticipoSobrecargado: calcular(Servicio) = 5.00 / calcular(ServicioPremium) = 17.50; llamada declarada Servicio | servicio.anticipo() delega en precio() del objeto | Premium directo 35/90 confirma con 5, no 17.50; RN-02 |

### Composición de la sesión APLICACION

La app del cliente usa un modo adicional, `APLICACION` con escenario `UNICO`, que **compone objetos reales de las cuatro variantes** sin añadir lógica defectuosa nueva; ya no hay aislamiento de un solo defecto por modo:

| EXP | En APLICACION | Objeto reutilizado |
|---|---|---|
| 01 | Compuesto | `Fidelizacion` (única clase; `alReservar` defectuoso en los modos experimento, `alCompletar` correcto en CONTROL) |
| 02 | Compuesto | `CitaExpuesta` (setter solo de servicio) |
| 03 | Compuesto | `ServicioBasicoDefectuoso extends ServicioPremium` |
| 04 | Compuesto | `AnticipoSobrecargado`; Cita recibe función de anticipo |

El rediseño aprobado sustituye el caso de puntos de EXP-04 por anticipo sobrecargado. El compilador selecciona por el tipo declarado Servicio; no es despacho por el tipo real Premium. CONTROL delega en servicio.anticipo(). En POLIMORFISMO/APLICACION un Premium libre 15/01/2026 11:30–13:00 confirma con 5.00; mantiene precio 35.00/duración 90 y exige pago total para completar. Observar RN-02 inmediatamente tras confirmar, antes de que pagar todo elimine la infracción. Fixture UNICO: `cliente-a` (Lucía Andrade, sin citas ni puntos), `cliente-b` (Mateo Quiroga, básico 10:30) y `cliente-c` (Valentina Rojas, básico 11:00), ambos pagados 5.00 y confirmados, con 3 puntos cada uno. Los modos específicos y CONTROL se conservan para comparar las demás protecciones.

El umbral efectivo anticipoRequerido se obtiene de la misma función que aplica Cita.confirmar(); el diagnóstico compara con el 50% correcto (17.50 en Premium). La sobrecarga no está mal por sí misma: falla usarla esperando selección dinámica por tipo real. La referencia del catálogo permanece 1/3. El historial conserva RN-04 aun después de completar, cancelar o consumir puntos, porque se acreditó antes de la prestación. Al cambiar Básico a Premium no se recalculan los puntos originales: en CONTROL/ENCAPSULAMIENTO quedan 1 y RN-05 compara ese registro contra el servicio actual. La finalización defectuosa de EXP-02 usa el precio registrado: no añadir validación externa que corrija el experimento.

Cita y CitaExpuesta tienen un constructor público de seis parámetros cada una. La función de anticipo se inyecta explícitamente; la sesión usa this::anticipo para que confirmación y snapshot consulten el mismo umbral.

## Fuentes y decisiones

Se leyó la guía PDF con pdftotext: exige cuatro pilares, variantes, estado mutable, cálculos y al menos tres reglas; no impone políticas específicas. Se adopta íntegramente el PRD para políticas de barbería.

Conflictos del HTML resueltos por PRD: no cancelar confirmadas; anticipo respecto al precio correcto; solapamiento de duración requerida; solo setter de servicio; precio/duración básicos en herencia; REST y React sustituyen consola. $25 es ingreso potencial no percibido hasta completar premium, no pérdida efectiva anterior. Recompensas son registros valorados comercialmente, no pérdidas contables.

Decisiones reversibles: IDs/fechas de fixtures y JSON definidos en [API.md](API.md); frontend español conforme a documentos del proyecto; sin repositorios genéricos ni base de datos. Herramientas de desarrollo locales ignoradas por Git. No hay reglas de jornada ni conversiones de zona horaria; fecha local de Quito, finalización manual.

# Modelo experimental y trazabilidad

La POC compara decisiones de objetos Java, no respuestas prefabricadas. El dominio no conoce Spring ni HTTP. Cada sesión tiene un único modo; sus colecciones no se comparten con otras sesiones.

## Responsabilidades

| Objeto | Responsabilidad | Reglas |
|---|---|---|
| Servicio → ServicioBasico / ServicioPremium | Precio, duración, despacho de calcularPuntos | RN-01,05 |
| Intervalo / Agenda | Intervalos semiabiertos, disponibilidad excluyendo cita propia | RN-03 |
| Cita / Pago / EstadoCita | Condiciones acordadas, pagos positivos, transiciones, cambio protegido | RN-01,02,07,08 |
| Cliente / Fidelizacion | Titularidad, historial de acreditaciones únicas y canjes | RN-04,05,06 |
| Barbero | Identidad de agenda | RN-03 |
| SesionExperimento | Fixtures, coordinación atómica de agenda/cita, reinicio | RF-01–08 |
| Diagnóstico | Comparar estado observado contra referencia sin repararlo | RF-09 |

Una cita conserva precio e intervalo reservados separados del servicio actual. Pagos se registran solo después de validar la operación completa. El cambio protegido comprueba disponibilidad, pago total propuesto y anticipo del nuevo precio antes de modificar nada. Las operaciones por sesión se serializan; HTTP utiliza snapshots DTO, no entidades mutables.

## Aislamiento de las variantes

| EXP | Defecto real | Referencia protegida | Consecuencia esperada |
|---|---|---|---|
| 01 | Fidelización toma reserva por prestación | Acreditar solo completada/pagada, IDs únicos | Cinco cancelaciones sin pagos permiten recompensa de $10; RN-04 |
| 02 | Subtipo de Cita expone setter solo de servicio | Cambio atómico de servicio/condiciones/pago | Premium a $10/30 min, $5 anticipo, invade dos citas; RN-01/02/03 |
| 03 | ServicioBasicoDefectuoso extends ServicioPremium; sobrescribe precio/duración, no puntos | Básico y premium hermanos | Dos básicos generan 6 puntos y canje deja 1; RN-05 |
| 04 | Acreditador usa constante 3 sin despacho | Jerarquía correcta y calcularPuntos | Mismo resultado que 03 por causa distinta; RN-05 |

### Composición de la sesión APLICACION

La app del cliente usa un modo adicional, `APLICACION` con escenario `UNICO`, que **compone objetos reales de tres variantes** sin añadir lógica defectuosa nueva:

| EXP | En APLICACION | Objeto reutilizado |
|---|---|---|
| 01 | Compuesto | `FidelizacionPorReserva` (acredita al reservar) |
| 02 | Compuesto | `CitaExpuesta` (setter solo de servicio) |
| 03 | Compuesto | `ServicioBasicoDefectuoso extends ServicioPremium` |
| 04 | **No compuesto** | `FidelizacionConstante` queda fuera |

EXP-04 no se compone porque, al acreditar al reservar (EXP-01), `alCompletar` nunca acredita y la constante 3 no llegaría a ejecutarse; el usuario aceptó mantener las definiciones y demostrarlo en su modo aislado, las pruebas y la guía. Fixture UNICO: `cliente-a` (Lucía Andrade, sin citas ni puntos), `cliente-b` (Mateo Quiroga, básico 10:30) y `cliente-c` (Valentina Rojas, básico 11:00), ambos pagados 5.00 y confirmados, con 3 puntos cada uno. Los modos aislados y CONTROL no cambian.

La constante 3 de EXP-04 es el defecto pedido, no evidencia fabricada. La referencia del catálogo permanece 1/3. El historial de acreditaciones permite diagnosticar infracciones aun después de consumir puntos. La finalización defectuosa de EXP-02 usa el precio registrado: no añadir validación externa que corrija el experimento.

## Fuentes y decisiones

Se leyó la guía PDF con pdftotext: exige cuatro pilares, variantes, estado mutable, cálculos y al menos tres reglas; no impone políticas específicas. Se adopta íntegramente el PRD para políticas de barbería.

Conflictos del HTML resueltos por PRD: no cancelar confirmadas; anticipo respecto al precio correcto; solapamiento de duración requerida; solo setter de servicio; precio/duración básicos en herencia; REST y React sustituyen consola. $25 es ingreso potencial no percibido hasta completar premium, no pérdida efectiva anterior. Recompensas son registros valorados comercialmente, no pérdidas contables.

Decisiones reversibles: IDs/fechas de fixtures y JSON definidos en [API.md](API.md); frontend español conforme a documentos del proyecto; sin repositorios genéricos ni base de datos. Herramientas de desarrollo locales ignoradas por Git. No hay reglas de jornada ni conversiones de zona horaria; fecha local de Quito, finalización manual.

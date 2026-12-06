# Backend experimental

Java 21, Spring Boot 3.5.9, Maven Wrapper oficial 3.3.4 (Maven 3.9.9).
Solo memoria, sin credenciales ni integraciones externas. Escucha en
`127.0.0.1:8080`. Contrato fijo: [API](../docs/API.md); reglas: [PRD](../docs/PRD.md).

## Ejecutar

Desde la raíz, en Git Bash con las herramientas locales ya preparadas:

```bash
ROOT="$(git rev-parse --show-toplevel)"
export JAVA_HOME="$ROOT/.tools/jdk-21.0.13.1+2"
export PATH="$JAVA_HOME/bin:$PATH"
export MAVEN_USER_HOME="$ROOT/.tools/maven-user"
cd backend
./mvnw -B -ntp -Dmaven.repo.local="$ROOT/.tools/m2" test
./mvnw -B -ntp -Dmaven.repo.local="$ROOT/.tools/m2" package
./mvnw -Dmaven.repo.local="$ROOT/.tools/m2" spring-boot:run
# Alternativa después de package:
java -jar target/barberbooking-0.0.1-SNAPSHOT.jar
```

En Windows usar `mvnw.cmd` con JAVA_HOME y MAVEN_USER_HOME absolutos.
Al llamar desde Git Bash a cmd.exe usar rutas `C:/...`, no `/c/...`,
si se desactiva la conversión MSYS. Ambos wrappers oficiales se verificaron.
No se necesita servidor frontend para las pruebas MockMvc.

## Modelo y revisión S2/S6

- Dominio Java sin dependencias Spring/Jackson: Cita/Pago/EstadoCita (RN-01/02/07/08),
  Agenda/Intervalo semiabierto (RN-03), Cliente/Fidelizacion (RN-04/05/06),
  ServicioBasico y ServicioPremium hermanos.
- SesionExperimento coordina disponibilidad, pagos y cambios antes de mutar.
  Métodos sincronizados capturan el snapshot dentro del mismo monitor; diferentes
  sesiones no comparten entidades. Reinicio conserva ID y restaura contador/fixture.
- DTOs record con copias de todas las listas, incluidos pagos y violaciones.
  El controlador solo conserva sesiones y traduce solicitudes.
- EXP-01 acredita en alReservar, no revierte y no duplica al completar.
  EXP-02 usa exclusivamente CitaExpuesta.setServicio; no recalcula condiciones.
  EXP-03 es herencia Java real de premium, conserva precio/duración básicos.
  EXP-04 mantiene jerarquía correcta y usa constante 3 en el acreditador.
- Diagnóstico observa sin reparar: historial de acreditaciones conserva RN-04/05
  tras cancelar/canjear. RN-03 incluye completadas; diferencia económica distingue
  potencial de materializada. Catálogo siempre muestra puntos de referencia.
- Transporte: todas las rutas acordadas; 201 solo creación, 200 restantes,
  errores {codigo,mensaje} 400/404/409. Importes como cadenas estrictas, enums
  no numéricos, fechas locales ISO; pagos positivos y centavos exactos también
  protegidos en dominio. Sin CORS abierto, autenticación ni base de datos.

## Pruebas y revisión S3

Suite final: 14 pruebas JUnit (8 HTTP, 6 de dominio), sin omisiones.
Cada prueba agrupada puede recorrer varios modos/operaciones; no es cobertura
por líneas ni una medición con JaCoCo.

| Caso PRD §9 | Evidencia automatizada |
|---|---|
| EXP-01/control; saldo 5/0 antes, recompensa/saldo 1/0 después; RN-04 persistente | abstraccionYControl |
| EXP-02/control; precio 10, reserva 30/requerido 90; RN-01/02 y dos RN-03; completar por 10 | encapsulamientoYRechazoAtomico |
| EXP-03/04/control; puntos 6/2; canje saldo 1, RN-05 persistente | herenciaPolimorfismoYControl |
| Cambio libre con pago adicional 12.50, precio 35, total 17.50; premium acredita 3 | controlesPositivosYEntradasProtegidas |
| Cinco básicos pagados/completados; saldo 5, único canje, saldo 0 | cincoBasicosUnCanje |
| Doble acreditación, herencia efectiva, no duplicar prima de reserva al completar | acreditacionUnicaYJerarquiasReales, primaDeReservaNoSeDuplicaAlCompletar |
| Contiguas válidas, solapamiento rechazado, cancelación libera horario | controlesPositivosYEntradasProtegidas, abstraccionYControl |
| Pagos negativos/excesivos, confirmación/finalización prematuras, terminales, downgrade sin reembolso | controlesPositivosYEntradasProtegidas |
| Rechazo atómico, contador sin saltos por errores, aislamiento y reinicio | rechazosConservanEstadoCompletoYContador, crearReiniciarYAislar |
| Snapshots inmutables y no vivos; dos reservas concurrentes no se superponen | snapshotsProfundamenteInmutablesYReinicio, operacionesConcurrentesSonSecuencialesPorSesion |
| JSON mal formado, campos ausentes, fechas/enums/tipos/importes inválidos, 400/404/409 estructurados | transporteExigeTiposYErroresEstructurados, entradasYRecursosInvalidos |

## Evidencia TDD ejecutada

Los archivos `*.log` locales conservan stdout y stderr combinados (`> archivo 2>&1`).
Los comandos siguientes se ejecutaron en backend con el entorno anterior y
`-B -ntp -Dmaven.repo.local="$ROOT/.tools/m2"`; no se omitieron pruebas.

| Fase | Comando (opciones comunes anteriores) | Salida observada |
|---|---|---|
| RED antes de comportamiento | Maven local 3.9.9 `-Dtest=ContratoTest test` | exit 1; 7 fallos, 0 errores, esperados 201/400 frente a 404; red-completo.log |
| GREEN comportamiento | Maven local 3.9.9 `-Dtest=ContratoTest test` | exit 0; 7 pasan; green.log |
| TRIANGULATE | `./mvnw -Dtest=DominioTest test` | exit 0; 5 pasan; triangulacion.log |
| RED tipos HTTP | `./mvnw '-Dtest=ContratoTest#transporteExigeTiposYErroresEstructurados' test` | exit 1; número aceptado 200 en vez de 400; red-transporte.log |
| GREEN tipos HTTP | mismo comando | exit 0; 1 pasa; green-transporte.log |
| RED enums HTTP | `./mvnw '-Dtest=ContratoTest#entradasYRecursosInvalidos' test` | exit 1; ordinal aceptado 201 en vez de 400; red-enum.log |
| GREEN enums HTTP | mismo comando | exit 0; 1 pasa; green-enum.log |
| RED centavos de dominio | `./mvnw '-Dtest=DominioTest#dominioProtegeEscalaYPagoAdicional' test` | exit 1; Pago aceptó 0.001; red-importes.log |
| GREEN centavos de dominio | `./mvnw -Dtest=DominioTest test` | exit 0; 6 pasan; green-importes.log |

Verificación final tras todas las correcciones:
- `./mvnw -B -ntp -Dmaven.repo.local="$ROOT/.tools/m2" test`: exit 0,
  14 pruebas, 0 fallos/errores/omisiones (`suite-final.log`).
- `mvnw.cmd -B -ntp -Dmaven.repo.local=C:/.../baber-booking/.tools/m2 package`
  mediante cmd.exe: exit 0, las mismas 14 pruebas y JAR ejecutable
  `target/barberbooking-0.0.1-SNAPSHOT.jar` (`package-windows-final.log`).
- `mvnw.cmd -v`: exit 0, Maven 3.9.9 y Java 21.0.13.1
  (`wrapper-windows.log`).

La primera descarga de dependencias y el primer package excedieron la espera de
30 segundos de la herramienta; se repitieron acotadamente con caché y se obtuvo
exit 0. Un intento Windows con ruta MSYS no convertida también agotó la espera;
se corrigió a raíz absoluta C:/... antes de verificar el wrapper Windows.

No hay baseline funcional anterior: verificación diferencial histórica no aplica.
Revisión de alcance: solo backend; contrato, frontend y documentos raíz intactos.
Pendiente para integración del padre: recorrido browser de los cuatro experimentos
y arranque real del JAR/servidor; aquí HTTP se verificó mediante MockMvc.
Sin test exhaustivo de combinaciones arbitrarias ni concurrencia distribuida.
Las advertencias Mockito/Byte Buddy de auto-attach son del entorno de pruebas,
no errores ni dependencias de ejecución.

## Modo APLICACION (escenario UNICO)

Añadido el 2026-12-06 (L16, contrato en [API](../docs/API.md)): una sesión que compone
varios defectos para la aplicación de cliente. Los modos aislados y CONTROL no cambian.
Validación: `APLICACION` solo con `UNICO` y `UNICO` solo con `APLICACION`; otra
combinación responde 400 `{codigo,mensaje}`.

| Experimento | En APLICACION | Dónde se compone (`SesionExperimento`) |
|---|---|---|
| EXP-01 ABSTRACCION | Sí: `FidelizacionPorReserva` en los tres clientes | `fixtureUnico()` |
| EXP-02 ENCAPSULAMIENTO | Sí: toda cita es `CitaExpuesta`; cambio por `setServicio` | `reservarInterno()`, `cambiar()` |
| EXP-03 HERENCIA | Sí: BASICO es `ServicioBasicoDefectuoso extends ServicioPremium` | `servicio()` |
| EXP-04 POLIMORFISMO | **No** | — |

EXP-04 no se compone porque, al acreditar al reservar (EXP-01), `alCompletar` no
vuelve a acreditar y la constante 3 de `FidelizacionConstante` nunca se ejecutaría.
Decisión del usuario: mantener las definiciones; EXP-04 se demuestra solo en su modo
aislado y en sus pruebas. Sin lógica de defecto nueva ni copias de clases.

Fixture UNICO: `cliente-a` Lucía Andrade (sin citas ni puntos), `cliente-b` Mateo Quiroga
y `cliente-c` Valentina Rojas; `barbero-1`. `cita-1` (cliente-b) y `cita-2` (cliente-c):
básico 10:30 y 11:00 del 2026-01-15, pagado 5.00 y confirmado, creadas por la misma ruta
interna que las reservas (el modelo les acredita 3 puntos). El diagnóstico sigue siendo
válido (texto «esperado» genérico) aunque el frontend no lo muestra.

Pruebas: `AplicacionTest` (8): creación y combinaciones inválidas sin alterar estado,
fixture, 3 puntos al reservar y conservados al cancelar, dos canceladas y un canje
(6→1), cambio a premium sin pago adicional (10.00, 30/90 min, pagado 5.00) y
completar tras saldo sin puntos extra, premium directo 409 sin cambios, reinicio y
aislamiento. Suite total: 22 pruebas.

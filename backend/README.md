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
- EXP-01 acredita en `alReservar` en los modos experimento; no revierte y no duplica al completar. CONTROL no llama a `alReservar`: acredita en `alCompletar` al completar y pagar por completo.
  EXP-02 usa exclusivamente CitaExpuesta.setServicio; no recalcula condiciones.
  EXP-03 es herencia Java real de premium, conserva precio/duración básicos.
  EXP-04 usa AnticipoSobrecargado.calcular(Servicio) = 5.00 frente a
  calcular(ServicioPremium) = 17.50. El parámetro declarado Servicio selecciona
  la primera al compilar; CONTROL delega en servicio.anticipo(). RN-02, no puntos.
- Diagnóstico observa sin reparar: historial de acreditaciones conserva RN-04/05
  tras cancelar/canjear. RN-03 incluye completadas; diferencia económica distingue
  potencial de materializada. Catálogo siempre muestra puntos de referencia.
- Transporte: todas las rutas acordadas; 201 solo creación, 200 restantes,
  errores {codigo,mensaje} 400/404/409. Importes como cadenas estrictas, enums
  no numéricos, fechas locales ISO; pagos positivos y centavos exactos también
  protegidos en dominio. Sin CORS abierto, autenticación ni base de datos.



### Modelo vigente: una sola Fidelizacion (T1/S1–S2)

Fidelización actual (decisión posterior del usuario): una sola clase concreta `Fidelizacion`, con mapa y contadores privados; Cliente contiene una `Fidelizacion`. Dos métodos ejecutables: `alReservar(Cita)` (defectuoso; lo usan todos los modos salvo CONTROL) acredita al reservar, y `alCompletar(Cita)` (correcto; lo usa CONTROL) exige cita COMPLETADA y pagada por completo y acredita una vez por cita. `SesionExperimento` enruta: `reservarInterno` llama a `alReservar` solo si el modo no es CONTROL y `completar` llama a `alCompletar` solo en CONTROL; cancelar nunca acredita. No hay interfaz de fidelización, clases alternativas, selección por herencia ni hooks vacíos.

Evidencia ejecutada por el implementador, no reejecutada por T2; comandos y recuperaciones en `.tools/overload-check/single-recoveries.md`:

| Validación | Resultado observado |
|---|---|
| Suite backend offline | 49 ejecuciones, incluidas repeticiones de contratos heredados; no son 49 casos únicos. 0 fallos/errores/omisiones (single-full.log) |
| Diferencial | 194 eventos: expectativas temporales ajustadas explícitamente solo en el oráculo de la versión anterior; salida actual intacta. APLICACION/ABSTRACCION iguales sin ajustes; canje cubierto por HTTP, no por este diferencial (single-differential.log) |
| HTTP real local | 12 flujos, exit 0; un lanzador JUnit (single-http-launch.log, http-smoke.log) |

**Verificación independiente S1/S2: PASS** sobre este candidato: foco 33 y suite completa 49 ejecuciones, todas sin fallos/errores/omisiones; sonda pública de 127 comprobaciones en los seis modos, firmas sin alCompletar activo y un constructor por tipo de cita; 32 archivos fuente sin cambios y tipos retirados ausentes. Evidencia: `.tools/overload-check/independent-single-{focused,full}.log`, `independent-single-public-probe.json` e `independent-single-integrity.json`. El diferencial de 194 eventos fue inspeccionado, no reejecutado por ese verificador. El intento independiente no disponible solo correspondía a un candidato anterior, ya sustituido.

No hubo nuevo recorrido React. APLICACION permanece idéntica en el diferencial; no equivale a reejecutar el navegador. Histórico: en ese candidato la alternativa correcta solo se comprobó como comentario; ahora `alCompletar` es ejecutable en CONTROL.

## Evidencia histórica del rediseño previo (sustituido)

Comandos y logs históricos en `.tools/overload-check/registrar-fix-handoff.md` (desde la raíz):

```sh
JAVA_HOME="$PWD/.tools/jdk-21.0.13.1+2" PATH="$PWD/.tools/jdk-21.0.13.1+2/bin:$PATH" backend/mvnw -o -f .tools/overload-check/pom.xml -Dmaven.repo.local="$PWD/.tools/m2" test
.tools/node-v22.16.0-win-x64/node.exe .tools/overload-check/registrar-differential.mjs
```

Observado en la corrección anterior T1 (no es el modelo vigente): 40 pruebas, exit 0 (`registrar-backend-full.log`);
foco FidelizacionPublicaTest + RedisenioTest: 18 (8 heredadas), exit 0
(`registrar-green-retry.log`); sonda HTTP 12 flujos, exit 0; diferencial 203 eventos
públicos de todos los modos idénticos antes/después de corregir las cuentas, exit 0. Premium libre 15/01/2026 11:30 confirma
con 5.00 en POLIMORFISMO/APLICACION y RN-02; CONTROL rechaza sin mutación y
confirma con 17.50. Ambos defectuosos rechazan 4.99; completar exige 35.00 y
pagar todo elimina RN-02. T2 documental no vuelve a ejecutar estas pruebas.


Verificación histórica de aquel candidato: el padre reejecutó la suite sobre las cuentas corregidas: **40 pruebas, 0 fallos/errores/omisiones** (`.tools/overload-check/parent-final-backend.log`). El verificador independiente de esta última corrección no estuvo disponible: **sin dictamen independiente final**. Sus 35 pruebas/12 flujos HTTP y 6 grupos de navegador anteriores corresponden a los bytes previos; el diferencial del implementador (203 eventos idénticos) respalda que la corrección no alteró el comportamiento HTTP. No se repitió el recorrido React para este trabajo documental.

## Pruebas y revisión S3 (histórico anterior al rediseño)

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

## Evidencia TDD ejecutada (histórica, anterior al rediseño)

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

Cita y CitaExpuesta tienen un único constructor público de seis parámetros cada una, con función de anticipo explícita; no hay constructor alternativo de cinco parámetros.

Añadido el 2026-12-06 (L16, contrato en [API](../docs/API.md)): una sesión que compone
varios defectos para la aplicación de cliente. Los modos específicos y CONTROL se conservan; CONTROL acredita con `alCompletar`.
Validación: `APLICACION` requiere `UNICO`; `CONTROL` admite B, C y `UNICO`; los demás modos rechazan `UNICO`;
otra combinación responde 400 `{codigo,mensaje}`. El selector Control | Experimento de la app abre `CONTROL`/`UNICO` o `APLICACION`/`UNICO`
(mismo fixture, sesiones independientes). Para usarlo, reiniciar `./mvnw spring-boot:run` con el código actual y abrir Vite.

Evidencia del escritor (commit 9fa2b38, `.tools/env-check/handoff.md`): backend 53 pruebas, 0 fallos; frontend 31; 14 flujos HTTP; 7 grupos de navegador; diferencial de 658 eventos sin diferencias inesperadas. Verificación independiente S1/S2: PASS (`.tools/env-check/verifier-*`): reejecutó backend 53 pruebas, frontend 31 y build, flujo de navegador en ambos ambientes y sondas HTTP dirigidas; inspeccionó el diferencial y los 14 flujos HTTP. Observación menor: tras cambiar de ambiente con teclado el foco vuelve al inicio de la página. Revisión nativa aprobada (`review-47749508608f5286`).

| Experimento | En APLICACION | Dónde se compone (`SesionExperimento`) |
|---|---|---|
| EXP-01 ABSTRACCION | Sí: acreditación concreta al reservar, sin herencia | `reservarInterno()` |
| EXP-02 ENCAPSULAMIENTO | Sí: toda cita es `CitaExpuesta`; cambio por `setServicio` | `reservarInterno()`, `cambiar()` |
| EXP-03 HERENCIA | Sí: BASICO es `ServicioBasicoDefectuoso extends ServicioPremium` | `servicio()` |
| EXP-04 POLIMORFISMO | Sí: anticipo sobrecargado por tipo declarado Servicio | `anticipo(Servicio)`, función enviada a Cita |

Rediseño aprobado: EXP-04 ya no duplica los puntos de herencia. Su anticipo se
compone con los otros tres defectos; no exige cambiar React. anticipoRequerido
expone el umbral efectivo 5.00; el diagnóstico conserva referencia 17.50. La
sobrecarga es válida en Java, pero no selecciona por el tipo real del argumento.

Fixture UNICO: `cliente-a` Lucía Andrade (sin citas ni puntos), `cliente-b` Mateo Quiroga
y `cliente-c` Valentina Rojas; `barbero-1`. `cita-1` (cliente-b) y `cita-2` (cliente-c):
básico 10:30 y 11:00 del 2026-01-15, pagado 5.00 y confirmado, creadas por la misma ruta
interna que las reservas (en APLICACION el modelo les acredita 3 puntos; en CONTROL, ninguno). El diagnóstico sigue siendo
válido (texto «esperado» genérico) aunque el frontend no lo muestra.

Pruebas: `AplicacionTest` (8): creación y combinaciones inválidas sin alterar estado,
fixture, 3 puntos al reservar y conservados al cancelar, dos canceladas y un canje
(6→1), cambio a premium sin pago adicional (10.00, 30/90 min, pagado 5.00) y
completar tras saldo sin puntos extra, premium directo 409 sin cambios, reinicio y
aislamiento. Suite histórica anterior al rediseño: 22 pruebas. El candidato actual T1 registra 49 ejecuciones (con contratos heredados repetidos), no 49 pruebas únicas.

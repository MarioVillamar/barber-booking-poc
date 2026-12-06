# BarberBooking — mini POC de POO

Banco de pruebas académico: cuatro defectos **intencionales en objetos Java**, aislados por sesión, frente a `CONTROL`. Solo escenarios B (cambio de servicio) y C (fidelización).

**Entrega parcial:** backend ejecutable y sonda HTTP verificados: 14 pruebas JUnit/MockMvc y 10 flujos HTTP aprobados. La interfaz React **no está implementada**: la política del subagente bloqueó la lectura de habilidades externas, incluso después de la autorización explícita. Build frontend, proxy e integración visual no ejecutados. Las instrucciones de frontend siguientes describen el objetivo pendiente, no archivos existentes.

## Inicio rápido

Requisitos: **Java 21**, **Node 22 LTS** con npm, Maven mediante el wrapper del backend. No se requiere base de datos, cuenta externa ni credenciales. Los pagos y datos son ficticios.

Desde la raíz, en dos terminales:

```sh
# Terminal 1: API local, puerto 8080
cd backend
./mvnw test
./mvnw spring-boot:run
```

```sh
# Terminal 2: interfaz local
cd frontend
npm ci
npm run build
npm run dev -- --host 127.0.0.1
```

En Windows PowerShell usar `./mvnw.cmd` en lugar de `./mvnw`. En Unix el archivo `mvnw` está registrado sin permiso ejecutable (100644): usar `bash ./mvnw test` y `bash ./mvnw spring-boot:run` en lugar de invocarlo directamente; la revisión lo señaló como observación no bloqueante. El wrapper Windows y Git Bash se verificaron; Unix no se ejecutó.

Cuando exista el frontend pendiente, abrir la dirección local que imprima Vite (normalmente `http://127.0.0.1:5173`). El proxy `/api` deberá apuntar a `http://127.0.0.1:8080`; no abrir el backend a redes públicas. Mantener ambas terminales abiertas.

### Si Maven utiliza Java 8 o JAVA_HOME está desactualizado

Instalar un JDK 21 y ajustar **la terminal actual** antes de iniciar Maven:

```powershell
$env:JAVA_HOME = 'C:\ruta\a\jdk-21'
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
java -version
cd backend
./mvnw.cmd -v
```

Ambos deben indicar Java 21. `JAVA_HOME` apunta a la carpeta del JDK, no a `bin` ni a `java.exe`. En Bash: `export JAVA_HOME=/ruta/al/jdk-21` y `export PATH="$JAVA_HOME/bin:$PATH"`.

Las herramientas ignoradas en `.tools/` son una comodidad opcional del entorno de desarrollo, **no un artefacto requerido ni incluido en la entrega**. Si ya existen, este entorno dispone de `.tools/jdk-21.0.13.1+2`, `.tools/apache-maven-3.9.9` y `.tools/node-v22.16.0-win-x64`. Una instalación normal de Java/Node y el wrapper son suficientes. La primera resolución de dependencias Maven/npm requiere acceso a sus registros; la aplicación en ejecución no usa servicios externos.

## Reproducir y comparar

En la interfaz: seleccionar modo y escenario, crear sesión, ejecutar las acciones y revisar catálogo, agenda, pagos, puntos, recompensas, diagnóstico y snapshots anterior/actual. Para comparar, crear **otra sesión CONTROL** y repetir las mismas operaciones. Reiniciar restaura solo el fixture de la sesión seleccionada.

Contrato completo: [docs/API.md](docs/API.md). Todas las acciones siguientes también pueden ejecutarse por HTTP: crear con `POST /api/sesiones {"modo":"…","escenario":"…"}`; consultar con `GET /api/sesiones/{id}`. Cada acción devuelve el snapshot completo. IDs de sesión son opacos; descubrir las nuevas citas en `citas` de la respuesta, no suponer su ID.

Rutas de acción bajo `/api/sesiones/{id}`:

- Reservar: `POST /citas` con `{clienteId,barberoId,servicio,inicio}`.
- Pagar: `POST /citas/{citaId}/pagos` con `{monto:"10.00"}`.
- Confirmar, cancelar, completar: `POST /citas/{citaId}/confirmar`, `/cancelar`, `/completar`, sin cuerpo.
- Cambiar: `POST /citas/{citaId}/cambiar-servicio` con `{servicio:"PREMIUM",pagoAdicional:"12.50"}`; pago adicional opcional.
- Canjear: `POST /clientes/cliente-a/canjes`, sin cuerpo.
- Restaurar: `POST /reiniciar`, sin cuerpo.

Usar cliente `cliente-a`, barbero `barbero-1`, servicios `BASICO`/`PREMIUM`, importes como cadenas decimales y fechas ISO locales. Creación: 201; otras acciones: 200. Entrada inválida: 400; recurso inexistente: 404; rechazo de negocio: 409 con `{codigo,mensaje}`. Tras un rechazo, volver a consultar y comprobar que **todo** el snapshot permanece igual.

### EXP-01 — Abstracción / C

1. Crear `ABSTRACCION/C`: empieza sin citas ni puntos.
2. Reservar básico el `2026-01-16T10:00:00`; cancelar sin pagar. Repetir cinco veces (cancelar libera ese mismo horario).
3. Consultar saldo antes del canje; canjear; consultar saldo, recompensas y RN-04 después.
4. Repetir en `CONTROL/C`: cinco cancelaciones dejan 0 puntos y canje rechazado.

El defecto confunde reserva con prestación: acredita sin completar/pagar y no revierte al cancelar. No debe acreditar nuevamente al completar la misma cita.

### EXP-02 — Encapsulamiento / B

1. Crear `ENCAPSULAMIENTO/B`. `cita-1` es básico confirmado, $10, 10:00–10:30 del `2026-01-15`, pagado $5. `cita-2` y `cita-3` ocupan los siguientes intervalos del mismo barbero.
2. Cambiar `cita-1` a premium **sin pago adicional**. Consultar precio, duración reservada/requerida, anticipo y RN-01/02/03.
3. Pagar $5 más y completar `cita-1`: comprobar premium completado por $10.
4. En `CONTROL/B`, intentar el mismo cambio: rechazo y snapshot intacto. Repetir aportando $12.50: también rechaza por agenda y **no registra ese pago**. La continuación pagando $5 y completando debe seguir siendo un básico legítimo.
5. Control positivo independiente: en `CONTROL/C`, reservar básico el `2026-01-17T10:00:00`, pagar $5 y confirmar. Cambio sin pago o con $12.49 debe rechazar sin mutación. Cambiar a premium con $12.50 debe dejar $35, 90 min y $17.50 pagados; pagar otros $17.50 y completar acredita 3 puntos.

El setter cambia solo el servicio: no ajusta precio, intervalo ni suficiencia del anticipo. Antes de completar, $25 es ingreso **potencial** no percibido, no pérdida efectiva; después se observa la prestación simulada a precio inferior.

### EXP-03 y EXP-04 — Herencia y polimorfismo / C

1. Crear `HERENCIA/C` o `POLIMORFISMO/C`. Hay dos básicos confirmados y totalmente pagados, a las 10:00 y 10:30 del `2026-01-15`.
2. Completar ambos; observar 3 puntos tras el primero y 6 tras el segundo. Precio $10 y duración 30 min de cada básico no cambian.
3. Canjear: queda 1 punto y una recompensa; RN-05 sigue visible. Repetir completar una cita debe rechazar sin duplicar puntos.
4. En `CONTROL/C` (vacío), reservar dos básicos contiguos a las mismas horas, pagar $10 cada uno, confirmar y completar. Obtiene 2 puntos; el canje rechaza sin mutación.

Herencia: básico defectuoso extiende premium, conserva precio/duración básicos, hereda 3 puntos. Polimorfismo: jerarquía correcta, pero acreditación usa constante 3 en vez de delegar en `calcularPuntos()`.

## Hipótesis y evidencia

| Flujo | Resultado defectuoso esperado | CONTROL esperado | Observado |
|---|---|---|---|
| EXP-01 / RN-04 | 5 puntos sin servicios pagados/completados → canje → 0 puntos, 1 recompensa | 0 puntos; canje rechazado | Confirmado por HTTP; diagnóstico RN-04 permanece tras canje |
| EXP-02 / RN-01/02/03 | Premium por $10, reserva 30 min frente a 90 requeridos, invade dos citas; completa tras pagar $10 | Cambio rechazado; básico intacto | Confirmado por HTTP; finalización premium con $10 pagados en cita A |
| EXP-03 / RN-05 | Dos básicos → 6 puntos → canje → 1 punto, 1 recompensa | 2 puntos; canje rechazado | Confirmado por HTTP; RN-05 permanece tras canje |
| EXP-04 / RN-05 | Igual saldo que EXP-03, distinta causa de objetos | 2 puntos; canje rechazado | Confirmado por HTTP; RN-05 permanece tras canje |
| Cambio libre CONTROL | No aplica | Con $12.50 adicional: premium $35/90 min/$17.50 pagados | Confirmado por HTTP; completar pagando saldo acredita 3 |

Una recompensa es un registro valorado comercialmente en $10, no una nueva cita ni una pérdida contable. Las pruebas de caracterización deben pasar al confirmar el defecto previsto; no se deja una suite roja a propósito.

## Verificación independiente por HTTP

Con el backend iniciado, desde la raíz:

```sh
node --check scripts/http-smoke.mjs
node scripts/http-smoke.mjs
```

URL alternativa (PowerShell):

```powershell
$env:BARBERBOOKING_URL = 'http://127.0.0.1:8080'
node scripts/http-smoke.mjs
```

El script requiere Node 22; utiliza únicamente `assert`/`fetch` nativos y el contrato público, sin leer código interno ni historial Git. Crea sesiones nuevas y prueba los cuatro experimentos, CONTROL, saldos antes/después del canje, diagnóstico RN, rechazos atómicos, pago adicional en horario libre, pagos inválidos, transiciones, intervalos contiguos/solapados, cancelación, aislamiento y reinicio. Imprime tabla **observada** de flujos completados y termina con código distinto de cero si falla una aserción o conexión. No muta sesiones preexistentes; sus sesiones nuevas permanecen en memoria hasta detener el backend.

| Validación | Estado de ejecución |
|---|---|
| Backend: `cd backend && ./mvnw test` | Ejecutado con Java21 y caché local: exit0, 14 pruebas, 0 fallos/errores/omisiones |
| JAR: `java -jar backend/target/barberbooking-0.0.1-SNAPSHOT.jar` | Arranque real verificado; Spring Boot3.5.9/Tomcat8080; sonda usó este proceso |
| Frontend: `cd frontend && npm ci && npm run build` | NO EJECUTADO: frontend no implementado por bloqueo de acceso |
| Sintaxis: `node --check scripts/http-smoke.mjs` | exit0 |
| Integración: `node scripts/http-smoke.mjs` | exit0, 10 flujos completos contra JAR real; controles y rechazos sin mutación |
| Navegador: cuatro experimentos y controles | NO EJECUTADO: no existe interfaz; navegador preparado pero no usado |

Evidencia del 2026-12-06: Java21.0.13.1, Maven3.9.9, Node22.16.0. Se observaron dos fallos iniciales de la sonda por esperar 409 para importes negativo y cero: la API responde 400/ENTRADA_INVALIDA, coherente con entrada inválida del PRD. Se corrigieron únicamente esas expectativas; se conservó la comprobación de snapshot íntegro tras cada rechazo. Pago excesivo mantiene 409. La tercera ejecución completó los diez flujos. Detalle RED/GREEN y wrappers en [backend/README.md](backend/README.md). Verificador independiente: misma suite 14/14 en copia temporal aislada, exit0. Revisión nativa del commit backend `40cc1cb`: aprobada y cerrada (`review-7be1d874f2b249af`); observación no bloqueante R3-001 sobre permiso Unix del wrapper. La aprobación cubre ese backend, no una interfaz inexistente. Los totales del diagnóstico de B incluyen los anticipos de las citas vecinas; el precio de $10 verificado corresponde específicamente a cita A.

La sonda HTTP **no sustituye** JUnit/MockMvc ni verifica el comportamiento visual o el proxy de Vite. Registrar por separado el recorrido real de navegador. Una conexión rechazada no demuestra un RED de comportamiento.

## Decisiones y límites

- Autoridad funcional: [PRD](docs/PRD.md); contrato técnico: [API](docs/API.md); clases y trazabilidad: [DOMINIO](docs/DOMINIO.md); directrices: [AGENTS](AGENTS.md).
- Java 21, Spring Boot 3.5.x, dominio sin anotaciones Spring; React 19/TypeScript/Vite. Dependencias concretas fijadas en manifiestos y lockfiles de cada módulo.
- Estado exclusivamente en memoria y operaciones serializadas por sesión. Reiniciar el proceso pierde todas las sesiones. Solo un defecto activo por sesión; diagnóstico observa sin reparar.
- Intervalos `[inicio,fin)` en hora local de Quito, fixtures fijos y finalización manual sin reloj real. Sin restricciones de jornada, conversiones horarias ni concurrencia distribuida.
- Sin autenticación, almacenamiento externo, pagos reales, reembolsos, reagendamiento ni despliegue público. Cancelar únicamente pendientes sin pagos; completadas/canceladas son terminales.
- El HTML explicativo proponía consola y cancelación confirmada; prevalecen PRD/API: React+HTTP y cancelación pendiente sin pagos. Anticipo sobre precio correcto, solapamiento sobre duración requerida y herencia con precio/duración básicos preservan el aislamiento experimental.

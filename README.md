# BarberBooking — mini POC de POO

**Qué es:** una app de barbería (Filo) que parece terminada y funciona, pero cuyo modelo Java esconde defectos intencionales de diseño. Los descubres usándola como clienta. Los cuatro pilares evaluados son abstracción, encapsulamiento, herencia y polimorfismo; los escenarios son B (cambio de servicio) y C (fidelización).

**Estado:** backend Java y app React conectados por proxy local. Evidencia observada y pendiente en [Evidencia](#evidencia); nada se declara aprobado sin ejecutarse. La revisión nativa del frontend original no se realizó por decisión del usuario.

**Ir a:** [Inicio rápido](#inicio-rápido) · [Probar la app como cliente](#probar-la-app-como-cliente) · [CONTROL y modos específicos](#control-y-modos-específicos) · [Evidencia](#evidencia) · [Decisiones y límites](#decisiones-y-límites)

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

Abrir la dirección local que imprima Vite (normalmente `http://127.0.0.1:5173`). El proxy `/api` apunta a `http://127.0.0.1:8080`; no abrir el backend a redes públicas. Mantener ambas terminales abiertas.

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

## Probar la app como cliente

**La app:** «Filo · barbería», una sola aplicación sin diagnósticos ni evidencias, con un selector **Ambiente · Control | Experimento** junto al saludo. **Experimento** usa la sesión `APLICACION` (escenario `UNICO`, ver [docs/API.md](docs/API.md)) con los cuatro defectos; **Control** usa la sesión `CONTROL` (`UNICO`, mismos datos) con la referencia correcta. Cada ambiente conserva su propia sesión; cambiar no mezcla estado. «Restablecer datos de demostración» reinicia solo el ambiente activo. En ambos ambientes eres **Lucía Andrade** (`cliente-a`) y empiezas con **0 puntos y sin citas**. Otros clientes ya tienen turno el **15 ene 2026** a las **10:30** y **11:00**; el barbero es `barbero-1`. «Restablecer datos de demostración» (pie de página) restaura el estado inicial entre recorridos.

La sesión compone objetos Java reales de los cuatro experimentos EXP-01 a EXP-04. React solo muestra lo que devuelve la API y los rechazos del backend; no calcula reglas.

### (a) Puntos que no se pierden → abstracción + herencia (EXP-01, EXP-03)

1. En **Reservar**, elige un corte **básico** (cualquier horario libre, p. ej. 16 ene 10:00) y reserva.
2. En **Mis puntos**: ya tienes **3 puntos**, sin haber pagado ni recibido el servicio.
3. En **Mis citas**, **cancela** la cita. Los 3 puntos **siguen ahí**.
4. Repite con otro básico y cancélalo: **6 puntos**. Canjea: obtienes **un corte de regalo** (queda 1 punto).

| Pilar | Por qué ocurre |
|---|---|
| Abstracción (EXP-01) | La fidelización acredita por **reserva pendiente**, no por prestación completada y pagada, y no revierte al cancelar. |
| Herencia (EXP-03) | El servicio básico extiende al premium y hereda su cálculo: **vale 3 puntos** aunque el básico debería valer menos. |

### (b) Cambio a premium por el mismo precio → encapsulamiento (EXP-02)

1. Reserva un **básico a las 10:00** del 15 ene (termina justo antes del turno de las 10:30).
2. En **Mis citas**: paga el **anticipo** y confirma.
3. **Cambia el servicio a premium** sin pago adicional. La cita pasa a **premium por $10** y solo bloquea **30 min** en la agenda.
4. Paga el **saldo** y usa **simular atención**: la cita queda completada como premium por $10.

Pilar: **encapsulamiento**. El setter cambia solo el servicio; no actualiza precio, duración reservada ni anticipo, y una atención premium necesita 90 min, pero la agenda solo reservó 30: invade en la práctica los turnos de las 10:30 y 11:00.

### (c) La reserva directa sí está protegida

Intenta reservar un **premium a las 10:00** del 15 ene: la app lo **rechaza** (409) porque el premium necesita 90 min y chocaría con las 10:30. La agenda valida bien la reserva directa; el fallo de (b) está en el cambio posterior, no en la disponibilidad.

### (d) Premium confirma con anticipo insuficiente → polimorfismo (EXP-04)

Restablece datos. Reserva **Premium directamente el 15 ene 2026 a las 11:30** (libre hasta 13:00), paga el anticipo que muestra la app (**$5**) y confirma: **CONFIRMADA, $35, 90 min, pagado $5**. La regla exige **$17.50**. No confundir con el cambio desde Básico de (b).

`AnticipoSobrecargado.calcular(Servicio)` se selecciona al compilar por el parámetro declarado Servicio, aunque el objeto sea Premium; la firma `calcular(ServicioPremium)` no se selecciona. CONTROL delega en `servicio.anticipo()`, rechaza $5 sin cambios y confirma al aportar otros $12.50. La sobrecarga en sí no es incorrecta: se usa esperando despacho dinámico. Observa RN-02 inmediatamente tras confirmar (API/pruebas, no visible en React); pagar todo elimina esa infracción. Completar sigue exigiendo $35.

## Ambiente Control y Experimento en la app

Con API y Vite iniciados (ver Inicio rápido) y reiniciado el backend tras actualizar el código, el selector del encabezado elige el ambiente. Recorrido de fidelización (EXP-01):

| Ambiente | Pasos | Puntos |
|---|---|---|
| Experimento | Reservar Básico | 3 (sin pago ni atención); cancelar los conserva |
| Control | Reservar Básico; cancelar | 0; 0 |
| Control | Pagar anticipo, confirmar, pagar saldo, simular atención | +1 (Premium +3) |

El ambiente elegido se recuerda en el navegador (`barberbooking.ambiente`) y cada uno guarda su propia sesión (`barberbooking.sesion`, `barberbooking.sesion.control`).

Solo en Control, al elegir un servicio nuevo en «Cambiar servicio» la app muestra cuánto falta por pagar (anticipo y total del servicio, que da el backend en `catalogo[].anticipo`, menos lo ya pagado) y ofrece «Pagar anticipo y cambiar» / «Pagar todo y cambiar»; Experimento no lo muestra.

**Evidencia del escritor (cambio CONTROL/selector, commit 9fa2b38; fuente `.tools/env-check/handoff.md`):** backend 53 pruebas, 0 fallos; frontend 31 pruebas; 14 flujos HTTP; 7 grupos de navegador; diferencial de 658 eventos sin diferencias inesperadas (470 idénticos, 188 de CONTROL con salida idéntica salvo fidelización). Verificación independiente S1/S2: PASS (`.tools/env-check/verifier-*`): reejecutó backend 53 pruebas, frontend 31 y build, flujo de navegador en ambos ambientes y sondas HTTP dirigidas; inspeccionó el diferencial y los 14 flujos HTTP. Observación menor: tras cambiar de ambiente con teclado el foco vuelve al inicio de la página. Revisión nativa aprobada (`review-47749508608f5286`).

## CONTROL y modos específicos

CONTROL es ahora el ambiente Control de la interfaz y también se ejerce en pruebas. Los modos experimento usan `alReservar`; CONTROL acredita con `alCompletar`.

| Dónde | Qué cubre |
|---|---|
| API (`POST /api/sesiones {"modo":"…","escenario":"…"}`, ver [docs/API.md](docs/API.md)) | `ABSTRACCION`, `ENCAPSULAMIENTO`, `HERENCIA`, `POLIMORFISMO`, `CONTROL` y `APLICACION` |
| JUnit/MockMvc en `backend/src/test` | Caracterización de la fidelización por modo (`alReservar` frente a `alCompletar` en CONTROL) y de las demás diferencias frente a CONTROL, rechazos atómicos y contratos HTTP |
| `scripts/http-smoke.mjs` | Sonda HTTP independiente de los modos específicos y CONTROL |
| [docs/Guia-POC-5min.html](docs/Guia-POC-5min.html) | Guía de exposición de 5 minutos con código, diagramas y recorridos |

Una recompensa es un registro valorado en $10, no una nueva cita ni una pérdida contable. Las pruebas de caracterización pasan al confirmar el defecto previsto; no se deja la suite roja.

### Sonda HTTP de los modos específicos

Con el backend iniciado, desde la raíz:

```sh
node --check scripts/http-smoke.mjs
node scripts/http-smoke.mjs
```

URL alternativa (PowerShell): `$env:BARBERBOOKING_URL = 'http://127.0.0.1:8080'`. Requiere Node 22, usa solo `assert`/`fetch` nativos y el contrato público; crea sesiones nuevas y termina con código distinto de cero si falla una aserción. No sustituye a JUnit/MockMvc ni verifica la interfaz o el proxy de Vite.

### Recorrido real de la app en navegador

Con API y Vite iniciados, `node scripts/browser-smoke.mjs` opera la app del cliente en Chromium. La instalación del navegador es una herramienta opcional, separada de las dependencias de la aplicación:

```powershell
npm install --prefix .tools/browser --save-exact playwright@1.56.1
$env:PLAYWRIGHT_BROWSERS_PATH = "$PWD/.tools/browsers"
node .tools/browser/node_modules/playwright/cli.js install chromium
node scripts/browser-smoke.mjs
```

En Bash: `export PLAYWRIGHT_BROWSERS_PATH="$PWD/.tools/browsers"`. URL alternativa: variable `BROWSER_URL` (predeterminado `http://127.0.0.1:5173`). Resultado histórico anterior al rediseño: todos los grupos pasaron (ver tabla histórica).

## Evidencia

### Modelo (T1/S1–S2; actualizado: CONTROL usa `alCompletar`)

Fidelización actual (decisión posterior del usuario): una sola clase concreta `Fidelizacion`, con mapa y contadores privados; Cliente contiene una `Fidelizacion`. Dos métodos ejecutables: `alReservar(Cita)` (defectuoso; lo usan todos los modos salvo CONTROL) acredita al reservar, y `alCompletar(Cita)` (correcto; lo usa CONTROL) exige cita COMPLETADA y pagada por completo y acredita una vez por cita. `SesionExperimento` enruta: `reservarInterno` llama a `alReservar` solo si el modo no es CONTROL y `completar` llama a `alCompletar` solo en CONTROL; cancelar nunca acredita. No hay interfaz de fidelización, clases alternativas, selección por herencia ni hooks vacíos.

Evidencia ejecutada por el implementador, no reejecutada por T2; comandos y recuperaciones en `.tools/overload-check/single-recoveries.md`:

| Validación | Resultado observado |
|---|---|
| Suite backend offline | 49 ejecuciones, incluidas repeticiones de contratos heredados; no son 49 casos únicos. 0 fallos/errores/omisiones (single-full.log) |
| Diferencial | 194 eventos: expectativas temporales ajustadas explícitamente solo en el oráculo de la versión anterior; salida actual intacta. APLICACION/ABSTRACCION iguales sin ajustes; canje cubierto por HTTP, no por este diferencial (single-differential.log) |
| HTTP real local | 12 flujos, exit 0; un lanzador JUnit (single-http-launch.log, http-smoke.log) |

**Verificación independiente S1/S2: PASS** sobre este candidato: foco 33 y suite completa 49 ejecuciones, todas sin fallos/errores/omisiones; sonda pública de 127 comprobaciones en los seis modos, firmas sin alCompletar activo y un constructor por tipo de cita; 32 archivos fuente sin cambios y tipos retirados ausentes. Evidencia: `.tools/overload-check/independent-single-{focused,full}.log`, `independent-single-public-probe.json` e `independent-single-integrity.json`. El diferencial de 194 eventos fue inspeccionado, no reejecutado por ese verificador. El intento independiente no disponible solo correspondía a un candidato anterior, ya sustituido.

No hubo nuevo recorrido React. APLICACION permanece idéntica en el diferencial; no equivale a reejecutar el navegador. Histórico: en ese candidato la alternativa correcta solo se comprobó como comentario; ahora `alCompletar` es ejecutable en CONTROL (ver «Ambiente Control y Experimento»).

Validación documental actual: `.tools/node-v22.16.0-win-x64/node.exe .tools/drawio-mcp/verify-single.mjs` → **82/82 comprobaciones, exit 0**. Diez extractos exactos (incluido el comentario correcto en el mismo archivo), UML de 16 tipos/29 atributos/79 firmas, XML de MCP auténtico, cinco SVG offline, 300 s y comparaciones apiladas sin desbordamiento a 375/1440. Agenda, herencia y despacho conservados byte a byte. Capturas inspeccionadas: introducción, EXP-01, EXP-04 y UML completo. Evidencia local: `.tools/drawio-mcp/single-validation.json`.

### Histórico: rediseño anterior de cuentas independientes (sustituido)

Evidencia histórica según `.tools/overload-check/registrar-fix-handoff.md` (contrato anterior, ya sustituido) y `.tools/overload-check/handoff.md` (frontend inicial), no reejecutado por el trabajo documental T2:

| Validación | Resultado ejecutado |
|---|---|
| Backend offline con `.tools/overload-check/pom.xml` | 40 pruebas, exit 0 (`registrar-backend-full.log`) |
| Foco fidelización pública + RedisenioTest | 18 pruebas de FidelizacionPublicaTest + RedisenioTest, incluidas 8 heredadas de ContratoTest, exit 0 (`registrar-green-retry.log`) |
| Sonda HTTP mediante HttpSmokeScriptTest | 12 flujos, exit 0; POLIMORFISMO y APLICACION confirman Premium con 5; CONTROL rechaza y exige 17.50 (`registrar-http-launcher.log`, `http-smoke.log`) |
| Diferencial antes/después de corregir las cuentas, todos los modos | 203 eventos públicos idénticos antes/después de corregir propiedad de cuentas, exit 0 (`registrar-differential-final.log`) |
| Frontend pruebas/build | 25 pruebas, 2 archivos, exit 0; tsc/Vite OK (`frontend-test-retry.log`, `frontend-build.log`); primer intento de pruebas agotó 25 s |

Verificación documental histórica del modelo anterior: `.tools/node-v22.16.0-win-x64/node.exe .tools/drawio-mcp/verify-t2.mjs` → **79/79 comprobaciones, exit 0**: 10 extractos Java exactos; UML de 18 tipos, 32 atributos y 92 firmas; tres XML idénticos a respuestas MCP reales; cinco SVG accesibles offline, 300 s y comparaciones apiladas sin desbordamiento a 375/1440. Capturas de introducción, UML completo, EXP-01 y EXP-04 inspeccionadas. Agenda/herencia conservadas byte a byte. Evidencia local: `.tools/drawio-mcp/t2-validation.json`.

El recorrido nuevo de EXP-04 está verificado por HTTP y pruebas, no por un nuevo recorrido React en navegador. No es evidencia de auditoría de seguridad ni de pérdida contable.


Verificación histórica de aquel candidato: el padre reejecutó la suite sobre las cuentas corregidas: **40 pruebas, 0 fallos/errores/omisiones** (`.tools/overload-check/parent-final-backend.log`). El verificador independiente de esta última corrección no estuvo disponible: **sin dictamen independiente final**. Las 35 pruebas/12 flujos HTTP y 6 grupos de navegador anteriores corresponden a los bytes previos; el diferencial del implementador (203 eventos idénticos) respalda que la corrección no alteró el comportamiento HTTP. No se repitió el recorrido React para este trabajo documental.

### Histórico anterior al rediseño de anticipo

La siguiente evidencia describe la versión previa, no valida el nuevo EXP-04:

| Validación | Estado |
|---|---|
| Backend: `cd backend && ./mvnw test` | Observado por el padre: **22 pruebas** (8 `AplicacionTest` + 8 `ContratoTest` + 6 `DominioTest`) |
| Frontend: `cd frontend && npm test && npm run build` | Observado por el padre: **25 pruebas**, build OK, `npm audit` 0 vulnerabilidades |
| Seguridad: `cd frontend && npm audit` | Observado por el padre: **0 vulnerabilidades** conocidas |
| Sonda HTTP: `node scripts/http-smoke.mjs` (modos aislados) | 10/10 flujos OK contra el JAR con el modo `APLICACION`, re-ejecutada por el padre el 2026-12-06 |
| Navegador: `node scripts/browser-smoke.mjs` (app del cliente) | Exit 0 en Chromium 141 contra la API real vía proxy de Vite: arranque, beneficio por reservar y cancelar (3→6→canje→1), premium por $10, reserva premium directa rechazada (409 «Horario ocupado»), persistencia/restablecer y responsive 375/1440 px. Una sola sesión creada por arranque |

Las pruebas de frontend usan `fetch` simulado: no sustituyen un recorrido real contra el backend. Detalle RED/GREEN en [backend/README.md](backend/README.md) y [frontend/README.md](frontend/README.md); auditoría de dependencias en [frontend/DEPENDENCY-AUDIT.md](frontend/DEPENDENCY-AUDIT.md). No se ha realizado una auditoría completa de accesibilidad ni pruebas de explotación.

## Decisiones y límites

- Autoridad funcional: [PRD](docs/PRD.md); contrato técnico: [API](docs/API.md); clases, composición y trazabilidad: [DOMINIO](docs/DOMINIO.md); directrices: [AGENTS](AGENTS.md).
- Java 21, Spring Boot 3.5.9, dominio sin anotaciones Spring; React 19/TypeScript/Vite con CSS local. Dependencias fijadas en manifiestos y lockfiles de cada módulo. Cambio de requisito (2026-12-06): la interfaz pasó de laboratorio a app de cliente única; modos específicos y CONTROL se conservan en API y pruebas. Cambio posterior: la app añade el selector Control | Experimento y CONTROL acredita con `alCompletar`.
- Estado exclusivamente en memoria y operaciones serializadas por sesión. Reiniciar el proceso pierde todas las sesiones; la app crea una nueva si la guardada ya no existe.
- Intervalos `[inicio,fin)` en hora local de Quito, fixtures fijos y atención simulada sin reloj real. Sin restricciones de jornada, zonas horarias ni concurrencia distribuida.
- Sin autenticación, almacenamiento externo, pagos reales, reembolsos, reagendamiento ni despliegue público. Datos ficticios y pagos simulados. Cancelar únicamente pendientes sin pagos en los modos específicos; completadas/canceladas son terminales.
- El HTML explicativo proponía consola; prevalecen PRD/API: React + HTTP. Los defectos se explican, no se reparan.
- En Unix, `mvnw` está registrado sin permiso ejecutable: usa `bash ./mvnw …` (ver Inicio rápido).

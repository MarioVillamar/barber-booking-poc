# BarberBooking — mini POC de POO

**Qué es:** una app de barbería (Filo) que parece terminada y funciona, pero cuyo modelo Java esconde defectos intencionales de diseño. Los descubres usándola como clienta. Los cuatro pilares evaluados son abstracción, encapsulamiento, herencia y polimorfismo; los escenarios son B (cambio de servicio) y C (fidelización).

**Estado:** backend Java y app React conectados por proxy local. Evidencia de verificación: [docs/EVIDENCIA.md](docs/EVIDENCIA.md); nada se declara aprobado sin ejecutarse.

**Ir a:** [Para un integrante nuevo](#para-un-integrante-nuevo) · [Escenarios que se prueban](#escenarios-que-se-prueban) · [Inicio rápido](#inicio-rápido) · [Probar la app como cliente](#probar-la-app-como-cliente) · [CONTROL y modos específicos](#control-y-modos-específicos) · [Decisiones y límites](#decisiones-y-límites)

## Para un integrante nuevo

Requisitos: **Java 21**, **Node 22 LTS** con npm y **Git**.

```sh
git clone https://github.com/MarioVillamar/barber-booking-poc.git
cd barber-booking-poc
```

1. **Terminal 1 · backend** (puerto 8080):
   ```sh
   cd backend
   ./mvnw spring-boot:run
   ```
   Windows PowerShell: `.\mvnw.cmd spring-boot:run`. Unix: `bash ./mvnw spring-boot:run`.
2. **Terminal 2 · frontend**:
   ```sh
   cd frontend
   npm ci
   npm run dev -- --host 127.0.0.1
   ```
3. Abrir <http://127.0.0.1:5173>.
4. Opcional, pruebas: `./mvnw test` (en `backend`) y `npm test` (en `frontend`).

¿Maven usa Java 8 o falla por `JAVA_HOME`? Ver [Si Maven utiliza Java 8 o JAVA_HOME está desactualizado](#si-maven-utiliza-java-8-o-java_home-está-desactualizado).

## Escenarios que se prueban

El selector **Ambiente · Control | Experimento** del encabezado elige la referencia correcta (**Control**) o la app con los 4 defectos (**Experimento**). Cada ambiente tiene su propia sesión.

| Exp. | Pilar | Qué está mal en el código | Cómo verlo en la app | Esperado → observado (Experimento) |
|---|---|---|---|---|
| EXP-01 | Abstracción | `Fidelizacion.alReservar` acredita puntos al reservar, no al completar y pagar | Reservar un Básico y cancelarlo (ver [a](#a-puntos-que-no-se-pierden--abstracción--herencia-exp-01-exp-03)) | 0 puntos hasta completar y pagar → **3 puntos** y cancelar los conserva. Control: 0 hasta completar y pagar, luego +1 |
| EXP-02 | Encapsulamiento | `CitaExpuesta.setServicio` cambia solo el servicio, sin precio, duración ni anticipo | Básico 10:00 del 15 ene → pagar anticipo y confirmar → cambiar a Premium (ver [b](#b-cambio-a-premium-por-el-mismo-precio--encapsulamiento-exp-02)) | Exigir anticipo de $17.50 y respetar la agenda → queda **Premium a $10, 10:00–10:30**. Control exige pagar $17.50 y respeta la agenda |
| EXP-03 | Herencia | `ServicioBasicoDefectuoso extends ServicioPremium` hereda su cálculo de puntos | Igual que EXP-01: reservar un Básico | Básico suma 1 → suma **3** |
| EXP-04 | Polimorfismo | `AnticipoSobrecargado.calcular(Servicio)` se elige por el tipo declarado, aunque el objeto sea Premium | Premium directo el 15 ene a las 11:30 → pagar $5 → confirmar (ver [d](#d-premium-confirma-con-anticipo-insuficiente--polimorfismo-exp-04)) | Anticipo $17.50 → **Confirmada con $5**. Control exige $17.50 |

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

En Bash: `export PLAYWRIGHT_BROWSERS_PATH="$PWD/.tools/browsers"`. URL alternativa: variable `BROWSER_URL` (predeterminado `http://127.0.0.1:5173`). Resultado histórico anterior al rediseño: todos los grupos pasaron (ver [docs/EVIDENCIA.md](docs/EVIDENCIA.md)).
Evidencia de verificación: [docs/EVIDENCIA.md](docs/EVIDENCIA.md)


## Decisiones y límites

- Autoridad funcional: [PRD](docs/PRD.md); contrato técnico: [API](docs/API.md); clases, composición y trazabilidad: [DOMINIO](docs/DOMINIO.md); directrices: [AGENTS](AGENTS.md).
- Java 21, Spring Boot 3.5.9, dominio sin anotaciones Spring; React 19/TypeScript/Vite con CSS local. Dependencias fijadas en manifiestos y lockfiles de cada módulo. Cambio de requisito (2026-12-06): la interfaz pasó de laboratorio a app de cliente única; modos específicos y CONTROL se conservan en API y pruebas. Cambio posterior: la app añade el selector Control | Experimento y CONTROL acredita con `alCompletar`.
- Estado exclusivamente en memoria y operaciones serializadas por sesión. Reiniciar el proceso pierde todas las sesiones; la app crea una nueva si la guardada ya no existe.
- Intervalos `[inicio,fin)` en hora local de Quito, fixtures fijos y atención simulada sin reloj real. Sin restricciones de jornada, zonas horarias ni concurrencia distribuida.
- Sin autenticación, almacenamiento externo, pagos reales, reembolsos, reagendamiento ni despliegue público. Datos ficticios y pagos simulados. Cancelar únicamente pendientes sin pagos en los modos específicos; completadas/canceladas son terminales.
- El HTML explicativo proponía consola; prevalecen PRD/API: React + HTTP. Los defectos se explican, no se reparan.
- En Unix, `mvnw` está registrado sin permiso ejecutable: usa `bash ./mvnw …` (ver Inicio rápido).

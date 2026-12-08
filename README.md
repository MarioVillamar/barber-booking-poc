# BarberBooking — mini POC de POO

**Qué es:** una app de reservas de barbería (Filo) que parece terminada y funciona, pero cuyo modelo Java esconde defectos intencionales de diseño. Los descubres usándola como cliente. Los cuatro pilares evaluados son abstracción, encapsulamiento, herencia y polimorfismo; los escenarios son B (cambio de servicio) y C (fidelización).

**Ir a:** [Para un integrante nuevo](#para-un-integrante-nuevo) · [Ambientes](#ambientes-control-y-experimento) · [Escenarios que se prueban](#escenarios-que-se-prueban) · [Guía de exposición](#guía-de-exposición) · [Inicio rápido](#inicio-rápido) · [Probar la app como cliente](#probar-la-app-como-cliente) · [Decisiones y límites](#decisiones-y-límites)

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

## Ambientes: Control y Experimento

En el encabezado de la app, el selector **Ambiente · Control | Experimento** elige con qué modelo trabajas:

- **Control:** el **modelado correcto** de la POC. Protege todas las reglas del negocio y sirve de referencia.
- **Experimento:** el mismo negocio con los **4 defectos intencionales** de POO activos.

Ambos empiezan con los mismos datos y cada uno guarda su propia sesión: cambiar de ambiente no mezcla el estado, y «Restablecer datos de demostración» solo reinicia el ambiente activo.

## Escenarios que se prueban

| Exp. | Pilar | Qué está mal en el código | Cómo verlo en la app | Control (correcto) → Experimento (defecto) |
|---|---|---|---|---|
| EXP-01 | Abstracción | `Fidelizacion.alReservar` acredita puntos al reservar, no al completar y pagar | Reservar un Básico y cancelarlo (ver [a](#a-puntos-que-no-se-pierden--abstracción--herencia-exp-01-exp-03)) | 0 puntos hasta completar y pagar, luego +1 → **3 puntos** al reservar, y cancelar los conserva |
| EXP-02 | Encapsulamiento | `CitaExpuesta.setServicio` cambia solo el servicio, sin precio, duración ni anticipo | Básico 10:00 del 15 ene → pagar anticipo y confirmar → cambiar a Premium (ver [b](#b-cambio-a-premium-por-el-mismo-precio--encapsulamiento-exp-02)) | Exige completar el anticipo de $17.50 y respeta la agenda → queda **Premium a $10, 10:00–10:30** |
| EXP-03 | Herencia | `ServicioBasicoDefectuoso extends ServicioPremium` hereda su cálculo de puntos | Igual que EXP-01: reservar un Básico | Básico suma 1 → suma **3** |
| EXP-04 | Polimorfismo | `AnticipoSobrecargado.calcular(Servicio)` se elige por el tipo declarado, aunque el objeto sea Premium | Premium directo el 15 ene a las 11:30 → pagar $5 → confirmar (ver [d](#d-premium-confirma-con-anticipo-insuficiente--polimorfismo-exp-04)) | Exige anticipo de $17.50 → **Confirmada con $5** |

## Guía de exposición

[docs/Guia-POC-5min.html](docs/Guia-POC-5min.html) explica **a fondo** los errores de modelado: para cada pilar muestra el código defectuoso frente al correcto, qué principio de POO se aplica mal y por qué, su diagrama y cómo se observa en la app. Incluye el diagrama de clases completo y un guion de 5 minutos. Se abre directamente en el navegador, sin servidor ni conexión.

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

En Windows PowerShell usar `./mvnw.cmd` en lugar de `./mvnw`. En Unix el archivo `mvnw` está registrado sin permiso ejecutable (100644): usar `bash ./mvnw test` y `bash ./mvnw spring-boot:run` en lugar de invocarlo directamente.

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

La primera resolución de dependencias Maven/npm requiere acceso a sus registros; la aplicación en ejecución no usa servicios externos.

## Probar la app como cliente

En ambos ambientes eres **Lucía Andrade** y empiezas con **0 puntos y sin citas**. Otros clientes ya tienen turno el **15 ene 2026** a las **10:30** y **11:00**. Usa «Restablecer datos de demostración» (pie de página) entre recorridos. React solo muestra lo que devuelve el backend Java; no calcula reglas.

Los recorridos (a) a (d) describen lo que ocurre en **Experimento**; repítelos en **Control** para ver el comportamiento correcto.

### (a) Puntos que no se pierden → abstracción + herencia (EXP-01, EXP-03)

1. En **Reservar**, elige un corte **básico** (cualquier horario libre, p. ej. 16 ene 10:00) y reserva.
2. En **Mis puntos**: ya tienes **3 puntos**, sin haber pagado ni recibido el servicio.
3. En **Mis citas**, **cancela** la cita. Los 3 puntos **siguen ahí**.
4. Repite con otro básico y cancélalo: **6 puntos**. Canjea: obtienes **un corte de regalo** (queda 1 punto).

| Pilar | Por qué ocurre |
|---|---|
| Abstracción (EXP-01) | La fidelización acredita por **reserva pendiente**, no por prestación completada y pagada, y no revierte al cancelar. |
| Herencia (EXP-03) | El servicio básico extiende al premium y hereda su cálculo: **vale 3 puntos** aunque el básico debería valer 1. |

En **Control**: reservar y cancelar dan 0 puntos; pagar anticipo, confirmar, pagar saldo y simular atención suma **+1** (Premium +3).

### (b) Cambio a premium por el mismo precio → encapsulamiento (EXP-02)

1. Reserva un **básico a las 10:00** del 15 ene (termina justo antes del turno de las 10:30).
2. En **Mis citas**: paga el **anticipo** y confirma.
3. **Cambia el servicio a premium** sin pago adicional. La cita pasa a **premium por $10** y solo bloquea **30 min** en la agenda.
4. Paga el **saldo** y usa **simular atención**: la cita queda completada como premium por $10.

Pilar: **encapsulamiento**. El setter cambia solo el servicio; no actualiza precio, duración reservada ni anticipo, y una atención premium necesita 90 min, pero la agenda solo reservó 30: invade en la práctica los turnos de las 10:30 y 11:00.

En **Control**, «Cambiar servicio» muestra cuánto falta por pagar (anticipo y total del nuevo servicio) y ofrece «Pagar anticipo y cambiar» o «Pagar todo y cambiar»; el cambio exige ese pago y un horario disponible.

### (c) La reserva directa sí está protegida

Intenta reservar un **premium a las 10:00** del 15 ene: la app lo **rechaza** porque el premium necesita 90 min y chocaría con las 10:30. La agenda valida bien la reserva directa; el fallo de (b) está en el cambio posterior, no en la disponibilidad.

### (d) Premium confirma con anticipo insuficiente → polimorfismo (EXP-04)

Restablece datos. Reserva **Premium directamente el 15 ene 2026 a las 11:30** (libre hasta 13:00), paga el anticipo que muestra la app (**$5**) y confirma: **Confirmada, $35, 90 min, pagado $5**. La regla exige **$17.50**. No confundir con el cambio desde Básico de (b).

`AnticipoSobrecargado.calcular(Servicio)` se selecciona al compilar por el parámetro declarado `Servicio`, aunque el objeto sea Premium; la firma `calcular(ServicioPremium)` nunca se elige. La sobrecarga en sí no es incorrecta: el error es esperar que seleccione el comportamiento según el tipo real del objeto. En **Control** se delega en `servicio.anticipo()`: pide $17.50 y rechaza confirmar con $5. Completar sigue exigiendo $35 en ambos ambientes.

Evidencia de verificación: [docs/EVIDENCIA.md](docs/EVIDENCIA.md)

## Decisiones y límites

- Autoridad funcional: [PRD](docs/PRD.md); contrato técnico: [API](docs/API.md); clases, composición y trazabilidad: [DOMINIO](docs/DOMINIO.md).
- Java 21, Spring Boot 3.5.9, dominio sin anotaciones Spring; React 19/TypeScript/Vite con CSS local. Dependencias fijadas en manifiestos y lockfiles de cada módulo.
- Estado exclusivamente en memoria y operaciones serializadas por sesión. Reiniciar el proceso pierde todas las sesiones; la app crea una nueva si la guardada ya no existe.
- Intervalos `[inicio,fin)` en hora local de Quito, fixtures fijos y atención simulada sin reloj real. Sin restricciones de jornada, zonas horarias ni concurrencia distribuida.
- Sin autenticación, almacenamiento externo, pagos reales, reembolsos, reagendamiento ni despliegue público. Datos ficticios y pagos simulados. Solo se cancelan citas pendientes sin pagos; completadas y canceladas son terminales.
- Una recompensa es un registro valorado en $10, no una nueva cita ni una pérdida contable. Los defectos se explican, no se reparan.

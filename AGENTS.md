# AGENTS.md — BarberBooking

## Misión y fuentes
Construir una mini POC académica de POO que compile y demuestre cuatro defectos intencionales de diseño mediante dos escenarios de barbería: B (cambio de servicio) y C (fidelización). No construir un producto comercial ni corregir automáticamente los defectos experimentales.

Leer `docs/PRD.md` antes de implementar. Es la fuente de verdad de reglas, supuestos, experimentos y aceptación. `docs/Mini POC Semana 2.pdf` es la guía académica; `docs/BarberBooking-MiniPOC.html` es material explicativo humano, no especificación ejecutable. Ante discrepancias, respetar la guía y el PRD; registrar cualquier conflicto. La decisión posterior de incorporar React y una API HTTP sustituye la propuesta de consola del HTML.

## Stack y límites
- Backend: Java 21, Maven (wrapper), Spring Boot 3.5.x con versión estable fijada, Spring Web; dominio Java puro, sin anotaciones del framework.
- Pruebas: JUnit 5, Maven Surefire, Spring MockMvc para contratos HTTP esenciales.
- Frontend: React 19, TypeScript, Vite, npm y CSS simple. Fijar versiones y conservar lockfile. Node 22 LTS.
- Persistencia: objetos y colecciones en memoria, sin JPA, SQL, Redis ni servicios externos. Datos ficticios y pagos simulados.
- Una aplicación local, monolítica, sin autenticación, despliegue productivo, microservicios ni arquitectura distribuida. Vite proxy hacia backend local; no abrir el backend a redes públicas.

## Diseño experimental obligatorio
Implementar los cuatro experimentos definidos en el PRD: `ABSTRACCION`, `ENCAPSULAMIENTO`, `HERENCIA`, `POLIMORFISMO`, más `CONTROL`. Decisión posterior del usuario: EXP-01 es global; todos los modos usan la única Fidelizacion defectuosa, por lo que ya no se garantiza un solo defecto por sesión. CONTROL conserva las demás protecciones, pero no es referencia ejecutable correcta de fidelización. APLICACION compone los cuatro defectos. No añadir otros fallos para forzar resultados; conservar separación de sesiones y controles de entrada (PRD §6/8).
- Abstracción: una sola clase `Fidelizacion` en rojo, activa mediante `alReservar(Cita)` en todos los modos. La alternativa correcta `alCompletar(Cita)` debe quedar únicamente comentada en el mismo archivo y mostrarse como ilustrativa en la guía; no ejecutar una alternativa de fidelización en CONTROL ni crear clases/interfaces auxiliares para seleccionarla.
- Encapsulamiento: permitir sustituir el servicio de una cita confirmada sin actualizar sus condiciones asociadas.
- Herencia: variante básica extiende premium y hereda su cálculo de puntos; conservar precio y duración básicos.
- Polimorfismo (rediseño aprobado): anticipo sobrecargado `calcular(Servicio)` = 5.00 / `calcular(ServicioPremium)` = 17.50; el parámetro declarado Servicio selecciona 5.00 incluso con Premium. CONTROL delega en `servicio.anticipo()`. RN-02: Premium directo de 35.00 confirma indebidamente con 5.00; completar aún exige 35.00. No confundir sobrecarga estática con despacho dinámico ni con EXP-03.

No simular estos fallos únicamente en React ni devolver resultados prefabricados. Deben surgir del comportamiento real de objetos Java. No usar setters, campos públicos o herencia incorrecta fuera de las variantes donde sean necesarios. Los DTO HTTP no son entidades del dominio. Mantener controles de entrada y aislamiento aun en modo defectuoso.

## Estructura propuesta
```text
barber-booking/
├── AGENTS.md
├── README.md
├── docs/
│   ├── PRD.md
│   ├── Mini POC Semana 2.pdf
│   └── BarberBooking-MiniPOC.html
├── backend/
│   ├── pom.xml
│   ├── mvnw, mvnw.cmd, .mvn/
│   └── src/
│       ├── main/java/com/barberbooking/
│       │   ├── BarberBookingApplication.java
│       │   ├── domain/          # Cita, Agenda, Cliente, Barbero, Pago,
│       │   │                    # Servicio, ServicioBasico, ServicioPremium,
│       │   │                    # Fidelizacion, EstadoCita, Intervalo
│       │   ├── experiment/      # ModoExperimento, variantes defectuosas
│       │   ├── application/     # SesionExperimento, casos de uso
│       │   └── web/             # controladores, DTO, errores HTTP
│       └── test/java/com/barberbooking/
│           ├── experiment/      # cuatro pruebas experimentales + controles
│           └── web/             # pruebas HTTP
└── frontend/
    ├── package.json
    ├── package-lock.json
    └── src/                    # App, api, components, scenarios, styles
```
La estructura es orientativa: evitar interfaces, repositorios genéricos o capas adicionales sin necesidad. Usar composición para aislar variantes; la herencia defectuosa debe existir realmente en Java. No duplicar toda la aplicación por experimento.

## Convenciones y flujo de trabajo
1. Revisar PRD y preparar un plan breve con clases, responsabilidades y trazabilidad EXP/RN.
2. Caracterizar el contrato vigente: EXP-01 compartido por todos los modos y controles ejecutables de las demás reglas; no activar el método correcto comentado para hacer pasar una prueba.
3. Exponer casos de uso mediante HTTP y conectar React. La UI muestra estados reales, no calcula reglas de negocio.
4. Ejecutar pruebas, compilación y flujo manual de los cuatro experimentos; documentar resultados observados y limitaciones en README.

Usar `BigDecimal` con escala 2 para USD, `LocalDateTime` para intervalos locales y fechas fijas de prueba. IDs deterministas en fixtures. Serializar mutaciones de cada sesión en memoria. Validar transiciones y unicidad salvo el defecto activo. No utilizar datos reales ni pagos externos.

## Comandos y definición de terminado
- Backend: `cd backend && ./mvnw test` y `./mvnw spring-boot:run` (Windows: `mvnw.cmd`).
- Frontend: `cd frontend && npm ci && npm run build`; desarrollo: `npm run dev`.
- Los cuatro experimentos reproducen los resultados vigentes del PRD; CONTROL compara otras protecciones, no RN-04; las pruebas de caracterización pasan al confirmar el fallo previsto, no se deja la suite roja intencionalmente.
- React es la app del cliente (PRD §8): reservar, pagar, cambiar servicio, cancelar, atención simulada y canje sobre la sesión `APLICACION`, con restablecimiento de datos. La comparación esperado/observado y CONTROL viven en las pruebas automáticas y la guía. El README contiene instrucciones de ejecución, versiones y evidencia real. No afirmar que una prueba pasó sin ejecutarla.
- No ampliar alcance ni modificar reglas para hacer pasar pruebas. Si surge una decisión no cubierta, documentar el supuesto; pedir confirmación si cambia el resultado de negocio.

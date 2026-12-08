# Evidencia de verificación

Evidencia histórica y vigente movida desde el README. Volver al [README](../README.md).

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

No hubo nuevo recorrido React. APLICACION permanece idéntica en el diferencial; no equivale a reejecutar el navegador. Histórico: en ese candidato la alternativa correcta solo se comprobó como comentario; ahora `alCompletar` es ejecutable en CONTROL (ver «Ambiente Control y Experimento» en el [README](../README.md#ambiente-control-y-experimento-en-la-app)).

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

Las pruebas de frontend usan `fetch` simulado: no sustituyen un recorrido real contra el backend. Detalle RED/GREEN en [backend/README.md](../backend/README.md) y [frontend/README.md](../frontend/README.md); auditoría de dependencias en [frontend/DEPENDENCY-AUDIT.md](../frontend/DEPENDENCY-AUDIT.md). No se ha realizado una auditoría completa de accesibilidad ni pruebas de explotación.
## Cambio CONTROL y selector de ambiente

**Evidencia del escritor (cambio CONTROL/selector, commit 9fa2b38; fuente `.tools/env-check/handoff.md`):** backend 53 pruebas, 0 fallos; frontend 31 pruebas; 14 flujos HTTP; 7 grupos de navegador; diferencial de 658 eventos sin diferencias inesperadas (470 idénticos, 188 de CONTROL con salida idéntica salvo fidelización). Verificación independiente S1/S2: PASS (`.tools/env-check/verifier-*`): reejecutó backend 53 pruebas, frontend 31 y build, flujo de navegador en ambos ambientes y sondas HTTP dirigidas; inspeccionó el diferencial y los 14 flujos HTTP. Observación menor: tras cambiar de ambiente con teclado el foco vuelve al inicio de la página. Revisión nativa aprobada (`review-47749508608f5286`).

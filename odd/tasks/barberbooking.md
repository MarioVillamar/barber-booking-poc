# BarberBooking — academic OOP experiments
Branch: `feat/barberbooking`; delivery: ask-on-risk, local work-unit commits only; forecast ~2400 authored lines, backend/frontend/integration slices.
Runners: Java 21 + Maven wrapper/JUnit/MockMvc; Node 22 + npm/Vite/TypeScript. Functional authority: `docs/PRD.md`; technical authority: `AGENTS.md`.

## Specs
S1. "Lee completamente AGENTS.md y docs/PRD.md." "Revisa la estructura actual del repositorio y los documentos de apoyo disponibles." Acceptance: design traceability to RN/EXP, conflicts recorded, no unsupported business assumptions.
S2. "Implementa el modelo de dominio en Java 21." "Implementa los comportamientos correctos y los defectos intencionales." "Utiliza almacenamiento en memoria." "Expón los casos de uso mediante una API REST con Spring Boot." "Mantén el dominio independiente del framework." Acceptance: all RN/RF and EXP defined in PRD sections 2–7; real isolated Java defects, protected input and transitions.
S3. "Implementa las pruebas con JUnit 5." "Verifica los escenarios normales y experimentales." "Comprueba que cada defecto produzca la consecuencia de negocio especificada." "Contrasta los resultados del modelo defectuoso con el modelo de control." "Garantiza que los experimentos sean independientes y reproducibles." Acceptance: complete PRD section 9 checks, balances, atomic rejection and HTTP contracts; observed RED/GREEN where runnable.
S4. "Implementa una interfaz gráfica utilizando React, TypeScript y Vite." "Permite seleccionar, ejecutar y reiniciar los experimentos." "Presenta el estado de las entidades antes y después de cada operación." "Muestra las invariantes violadas, los beneficios indebidos obtenidos por el cliente y el impacto sobre la barbería." "Consume los resultados reales del backend. No dupliques las reglas de negocio en el frontend." Acceptance: all PRD section 8 actions and actual API state, before/after snapshots and CONTROL comparison.
S5. "Ejecuta las pruebas automatizadas." "Verifica la integración entre frontend y backend." "Contrasta la implementación con los criterios de aceptación del PRD." "Documenta en README.md las instrucciones de instalación, ejecución y reproducción de los experimentos." "Registra las decisiones técnicas, supuestos adicionales y limitaciones encontradas." Acceptance: executed test/build evidence and honest manual/browser limitations.
S6. "No amplíes el alcance funcional definido en el PRD." "No introduzcas bases de datos, autenticación, pasarelas de pago reales ni infraestructura innecesaria." "No sobreingenierices la arquitectura." "No introduzcas defectos adicionales que dificulten aislar la causa de cada experimento." "No modifiques las reglas de negocio para justificar una implementación incorrecta." "No utilices valores hardcodeados para fabricar los resultados experimentales." "No corrijas los defectos intencionales mediante validaciones en otras capas." "No declares una prueba exitosa sin haberla ejecutado."

## Tasks
- T1 | S1,S6 | parent inline | done | Design and fixed docs/API.md contract; local Java21/Node22/Maven downloaded successfully; baseline commit recorded in L5.
- T2 | S2,S3,S6 | gentle-ai-worker backend (parallel independent unit, >100 lines) | done | Commit 40cc1cb3f76658ca92a950234c0237ceac6339e3; parent and isolated verifier 14/14; live HTTP 10/10; native review approved and acknowledged (L9).
- T3 | S4,S6 | gentle-ai-worker frontend (context-backstop bounded unit) | done | Commit ff078147aba8d075a0ea8372db9d92e4408af6ca;9tests/build/audit0 in parent and isolated verifier;browser11checks passed. Native review explicitly left unreviewed by user (L14).
- T4 | S1-S6 | parent inline + independent verify for environment/dependencies risk item 5 | done | Commit9e7f5969b7ffe8f523cee7ae0ec4f252dfb91869;parent Chromium11checks/92responses exit0;README/evidence/reproduction complete. Slice assessed medium/under_budget,reviewDue false;earlier HTTP154af36 also verified.

## Log
L1. Original request (verbatim):
Vamos a desarrollar BarberBooking, una mini POC académica cuyo objetivo es demostrar las consecuencias técnicas y de negocio de aplicar incorrectamente los cuatro pilares de la programación orientada a objetos: abstracción, encapsulamiento, herencia y polimorfismo.

1. Contextualización

Antes de implementar:

Lee completamente AGENTS.md y docs/PRD.md.

Revisa la estructura actual del repositorio y los documentos de apoyo disponibles.

Comprende las reglas de negocio, invariantes, escenarios experimentales y defectos intencionales.

Identifica posibles contradicciones o ambigüedades que puedan afectar la implementación.

Utiliza PRD.md como fuente de verdad funcional y AGENTS.md como fuente de directrices técnicas.

2. Objetivo de la implementación

Desarrolla una aplicación funcional que permita ejecutar, observar y reproducir los escenarios experimentales definidos en el PRD, comparando el comportamiento del modelo defectuoso con el modelo de control.

Los defectos de diseño son intencionales y forman parte del objetivo académico. No debes corregirlos, ocultarlos ni sustituirlos por simulaciones artificiales.

Cada fallo debe originarse realmente en el modelado, diseño o comportamiento de los objetos Java y producir una consecuencia observable sobre las reglas del negocio.

3. Estrategia de desarrollo

Trabaja incrementalmente en el siguiente orden:

Fase 1 — Modelado y diseño

Identifica las entidades, responsabilidades, relaciones, comportamientos e invariantes.

Define el diseño de clases y las jerarquías necesarias.

Establece cómo se aislará cada defecto experimental.

Mantén la trazabilidad entre las reglas de negocio, los pilares violados y los escenarios de prueba.

Fase 2 — Backend y dominio

Implementa el modelo de dominio en Java 21.

Implementa los comportamientos correctos y los defectos intencionales.

Utiliza almacenamiento en memoria.

Expón los casos de uso mediante una API REST con Spring Boot.

Mantén el dominio independiente del framework.

Fase 3 — Pruebas automatizadas

Implementa las pruebas con JUnit 5.

Verifica los escenarios normales y experimentales.

Comprueba que cada defecto produzca la consecuencia de negocio especificada.

Contrasta los resultados del modelo defectuoso con el modelo de control.

Garantiza que los experimentos sean independientes y reproducibles.

Fase 4 — Frontend

Implementa una interfaz gráfica utilizando React, TypeScript y Vite.

Permite seleccionar, ejecutar y reiniciar los experimentos.

Presenta el estado de las entidades antes y después de cada operación.

Muestra las invariantes violadas, los beneficios indebidos obtenidos por el cliente y el impacto sobre la barbería.

Consume los resultados reales del backend. No dupliques las reglas de negocio en el frontend.

Fase 5 — Validación y documentación

Ejecuta las pruebas automatizadas.

Verifica la integración entre frontend y backend.

Contrasta la implementación con los criterios de aceptación del PRD.

Documenta en README.md las instrucciones de instalación, ejecución y reproducción de los experimentos.

Registra las decisiones técnicas, supuestos adicionales y limitaciones encontradas.

4. Restricciones

No amplíes el alcance funcional definido en el PRD.

No introduzcas bases de datos, autenticación, pasarelas de pago reales ni infraestructura innecesaria.

No sobreingenierices la arquitectura.

No introduzcas defectos adicionales que dificulten aislar la causa de cada experimento.

No modifiques las reglas de negocio para justificar una implementación incorrecta.

No utilices valores hardcodeados para fabricar los resultados experimentales.

No corrijas los defectos intencionales mediante validaciones en otras capas.

No declares una prueba exitosa sin haberla ejecutado.

5. Criterios de trabajo

Prioriza la simplicidad, claridad del modelo, trazabilidad y reproducibilidad experimental sobre la sofisticación tecnológica.

Si encuentras una ambigüedad que afecta una regla de negocio, una invariante o la validez de un experimento, consulta antes de asumir.

Para decisiones técnicas menores y reversibles, utiliza tu criterio profesional y documenta la decisión.

6. Inicio del desarrollo

Comienza revisando la documentación y el repositorio. Presenta un resumen breve de tu comprensión del proyecto, el diseño propuesto y el plan de implementación.

Si no existen bloqueantes relevantes, continúa directamente con el desarrollo incremental de la POC, sin esperar aprobación entre cada fase.

Al finalizar, entrega una aplicación ejecutable, pruebas automatizadas, documentación y un resumen de los resultados experimentales, indicando qué se implementó, qué se verificó y qué limitaciones permanecen.

L2. Exploration: repo initially contains AGENTS and three support docs only; no Git. Initialized local feature branch. PDF extracted with pdftotext: academic requirement of four pillars, variants, mutable state, calculations and >=3 rules agrees with PRD. HTML conflicts resolved by PRD: pending unpaid cancellation; correct-price deposit; required-duration overlap; service-only setter; defective basic overrides price/duration; HTTP/React supersedes console; loss is potential until completion.
L3. Environment: PATH Java 1.8.0_411, Node 24.21.0, npm 11.19.0, no mvn. JAVA_HOME references nonexistent Java21 installation (direct and cygpath probes exit 127). Prepare ignored project-local toolchains, no global changes. Context7 Spring Boot 3.5.9 confirms MockMvc and loopback server binding; query was unexpectedly slow (~17 min).
L4. Route: backend and frontend can run independently only after docs/API.md freezes DTOs. Backend unit naturally exceeds 400 lines to keep domain, tests and transport coherent; do not minify/split by file type. Separate frontend and integration commits; no push or PR authorized. No existing shared contracts: new APIs only. Risk item 5 applies to build/dependency setup; independent verification at feature end and native assess.
L5. Baseline commit 7e07c2f88504f75752842f394dcb866f5fcdc00f. Local versions observed: Java 21.0.13.1, Node22.16.0, npm10.9.2, Maven3.9.9. Native assessment of root baseline with baseRef HEAD failed: no pending changes; no root parent commit exists, assessment unavailable (no review started). Backend task mxc3mnen-2-k71i and frontend task mxc3mnew-3-mcou launched together against fixed contract.
L6. Frontend initial worker blocked before writes on external mandatory skill access. Human explicitly authorized five exact skill reads via structured choice; resumed as mxc3pcra-4-jqqu with unchanged frontend/** writes. Installed ignored project-local Playwright1.56.1/Chromium for later actual browser integration; setup exited0. Context backstop delegated independent HTTP probe and README preparation to mxc3prcl-5-7y8r (scripts/http-smoke.mjs and README.md only); integration execution remains pending.
L7. Frontend resumed worker mxc3pcra-4-jqqu again blocked reading react-19 skill: safety policy says path not confirmed despite explicit human grant. Zero repository inspections/writes by frontend worker; no RED/GREEN. No further same-path attempts or permission bypass. T3 blocked on runtime access confirmation, not business decision; backend/integration preparation continue independently.
L8. Backend worker completed: 14 JUnit tests reported passing, both wrappers and executable JAR packaged. Parent spot check `node --check scripts/http-smoke.mjs` exit0; script/README structurally read. Backend Maven test rerun job-3, live API job-4, ten-flow public HTTP probe job-5 launched. Independent verifier mxc48r52-6-he5i runs isolated backend verification (Risk item5). Native assess with escalation item5 could not assess untracked files; review decision pending committed candidate. Writer reported one timed-out Windows/MSYS cache-path mistake; possible external cache not inspected/deleted (no access authorization). No UI source exists.
L9. Parent Maven suite job-3 exit0:14 tests,0 failures/errors/skips. JAR job-4 started successfully on8080. HTTP job-5 and job-6 failed on probe expectations for negative and zero payments (API400, probe409); corrected explicit expected classifications only, preserving complete snapshot equality. Final synchronous `node scripts/http-smoke.mjs` exit0,10 flows. Actual EXP01:5→0/one reward; EXP02:premium completed for10/30min reserved vs90 required with RN01/02/03; EXP03/04:6→1/one reward; CONTROL counterparts protected. Verifier mxc48r52-6-he5i confirmed14/14 in isolated scratch, no backend blockers, real Java causes checked, no corrections/retries. Parent committed backend40cc1cb (1429 insertions including484 official wrapper lines; coherent backend behavior/test/docs slice exceeds advisory400). Native committed-range assess high,reviewDue high_risk,escalate item5. Review_run lineage review-7be1d874f2b249af approved and acknowledged; authority burned. Cost forecast transport pi_host_relay,4 runs,lenses risk/resilience/readability/reliability relayed losslessly. Advisory R3-001 (WARNING,informational):Unix mvnw mode100644; claim relayed unchanged, no correction offered. README documents bash invocation workaround and Unix not tested; no reviewed backend source changed.
L10. Feature remains incomplete: no React source, npm build or browser/proxy checks due exact external skill access refusal after human authorization. No path bypass or additional same-path retries. README labels partial delivery and real evidence. T3 awaits runtime policy recognizing authorized paths; T4 still pending frontend acceptance, while backend HTTP/documentation subset is complete. Possible writer external Maven-cache-path incident remains unverified/untouched. No push or PR.
L11. User continuation (verbatim): "vamos con la tarea siguiente... vamo con react". Reconciled memory602 and task file; clean tree at9e953f4, frontend absent, local Node22 ready. Resume T3/T4. External skill access denial remains unchanged; do not retry blocked file reads or copy files. Parent previously loaded React19/TypeScript/UX skills in this intact conversation; forward applicable implementation guidance as task instructions and scope new worker exclusively to project files, without requiring external access. Context backstop routes bounded frontend unit to worker. Existing PRD/HTTP contract unchanged; React must consume actual diagnostics and expose all operations. New dependency setup is Risk item5, verified independently after functional checks.
L12. Frontend worker mxc4qxck-7-n9d4 completed project-only implementation without denied external reads: React19/TS/Vite app, all forms/actions, API diagnostics, snapshots and error GET refresh. RED6 tests then GREEN9/9; initial dependencies audit exit1 (4 affected packages). Continuation mxc57dxo-8-x5x0 diagnosed GHSA metadata and remediated pinned Vite6.4.6/Vitest4.1.12; React19.1.0 unchanged; npm ci/tests/build/audit passed, audit0 includingdev. Earlier Arborist lock generation errors and30s timeout preserved in frontend docs; no blind auditfix. Parent spot job-9 `npm test && npm run build && npm audit --json` exit0,9tests/buildpass/audit0. Transcripts/registry metadata remain ignored local evidence; raw audit-before/afterJSON and summaries versioned. Browser worker mxc6cw3x-9-ptwg owns scripts/browser-smoke.mjs; independent verifier mxc6e0he-a-g30b checks final frontend. API job-7 on8080 and Vite job-8 on5173 are running for integration; baseline public HTTP rerun10/10 passed. Backend unchanged.
L13. Independent verifier mxc6e0he-a-g30b finished:9/9tests,buildpass,audit0 on copied source/config/lock/modules in scratch, no retries/blockers, S4/S6 pass; source/backend diff empty. Browser worker mxc6cw3x-9-ptwg passed four bounded groups11checks/92APIresponses; parent job-10 default complete run exit0 in18s,11checks/92responses/12expected400or409,Chromium141.0.7390.37. Desktop screenshot inspected;375/1440px checks no document overflow,10essentialcontrols accessible. No application changes from browser probe.
L14. Frontend commit ff078147aba8d075a0ea8372db9d92e4408af6ca (4259insertions,3045 generated lock lines plus raw audit/TDD evidence) is coherent UI/tooling/tests/docs; exceeds400 advisory, no minification. Initial staged diffcheck failed on blank EOF in red-evidence; normalized trailing newline only, then diffcheck/commit passed. Native assess high/reviewDue item5; first inspect rejected abbreviated base9e953f4 without mutations, corrected full base9e953f479986f08649ce696466cbc5f6da29767c. START then stopped lens_context_budget_exceeded before authority creation; no reviewers ran, no lineage available for recovery, exact candidate not retried. Offered explicit user decision: split unpublished frontend commit or leave this frontend unreviewed. User selected "Dejar este frontend sin revisión nativa" (leave-frontend-candidate-unreviewed). Preserve commit; no history rewrite, no global RDD change, no claim of native approval for frontend. Functional and independent checks complete; final docs record scope/limits.
L15. Final integration/docs commit9e7f5969b7ffe8f523cee7ae0ec4f252dfb91869 contains browser probe, reproduction instructions and honest scope/evidence. Before commit: staged diffcheck exit0,node--check browser probe exit0,backend diff vs9e953f4 exit0(empty). Native assess for this separate slice againstff078147aba8d075a0ea8372db9d92e4408af6ca:medium,267changedlines,reviewDue false,under_budget;no review started. Frontend ff07814 remains explicitly unreviewed by user choice; no global RDD change. AllT1-T4 functional acceptance checked; Git clean after integration commit. API/Vite remain serving loopback8080/5173 for user inspection. Limitations: history lost on reload,no fullaccessibility/exploit audit,Unix wrappermode advisory remains withbash workaround;data/pays simulated,unknownvulnerabilities not guaranteed absent. No push/PR.
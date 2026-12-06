# Diagnóstico y remediación de dependencias

Los JSON `audit-before.json` y `audit-after.json` se versionan. Los transcripts stdout/stderr/exits, árboles y metadatos de registry citados abajo son evidencia local ignorada por Git; los resultados y causas relevantes se conservan en este documento.

## Evidencia inicial y causa

`npm audit --json` terminó con **exit 1**. Se conservan sin sobrescribir `audit-before.json`, `audit-before.stderr.txt` (vacío) y `audit-before.exit.txt` (1). El total 4 corresponde a **paquetes**, no a cuatro advisories únicos: Vite (alto), Vitest (crítico agregado), @vitest/mocker (moderado) y tinypool (crítico).

Hipótesis inicial confirmada por JSON y árbol instalado: las actualizaciones anteriores a Vite 6.4.1/Vitest 3.2.6 seguían dentro de rangos vulnerables; los puntos de entrada de Vitest también arrastraban mocker 3.2.6 y tinypool 1.1.1. No era un warning residual ni una falla del código de negocio.

Las rutas están documentadas por `dependency-paths-before.json` (`npm ls vite vitest @vitest/mocker tinypool --all --json`, exit 0):

- raíz → vite 6.4.1; también compartido por @vitejs/plugin-react, vitest, @vitest/mocker y vite-node.
- raíz → vitest 3.2.6 → @vitest/mocker 3.2.6.
- raíz → vitest 3.2.6 → tinypool 1.1.1.
- Nodos afectados: `node_modules/vite`, `node_modules/vitest`, `node_modules/@vitest/mocker`, `node_modules/tinypool`.

## Advisories, rangos y correcciones

Se usan los identificadores **GHSA publicados por npm**; el JSON no incluye IDs CVE y no se inventan equivalencias. Cada identificador enlaza su advisory.

| Paquete / advisory | Problema / rango que publica audit | Corrección seleccionada |
|---|---|---|
| vite · [GHSA-4w7w-66w2-5vf9](https://github.com/advisories/GHSA-4w7w-66w2-5vf9) | Traversal en optimized deps `.map`; `<=6.4.1` | 6.4.6 |
| vite · [GHSA-p9ff-h696-f583](https://github.com/advisories/GHSA-p9ff-h696-f583) | Lectura arbitraria vía WebSocket del dev server; `>=6.0.0 <=6.4.1` | 6.4.6 |
| vite · [GHSA-v6wh-96g9-6wx3](https://github.com/advisories/GHSA-v6wh-96g9-6wx3) | Divulgación NTLMv2 por rutas UNC de launch-editor en Windows; `<=6.4.2` | 6.4.6 |
| vite · [GHSA-698v-4r3x-3vcv](https://github.com/advisories/GHSA-698v-4r3x-3vcv) | Escape incompleto de `%` en launch-editor/Windows; `<=6.4.3` | 6.4.6 |
| vite · [GHSA-r825-w8mm-5pxw](https://github.com/advisories/GHSA-r825-w8mm-5pxw) | Interpretación de flags de editor / ejecución de comandos; `<=6.4.3` | 6.4.6 |
| vite · [GHSA-587h-7wmj-h5pm](https://github.com/advisories/GHSA-587h-7wmj-h5pm) | Bypass de comprobación existsSync de launch-editor en Windows; `<=6.4.3` | 6.4.6 |
| vite · [GHSA-9jrq-w75r-8gcw](https://github.com/advisories/GHSA-9jrq-w75r-8gcw) | Ejecución de script cross-origin en middleware; `<=6.4.3` | 6.4.6 |
| vite · [GHSA-rq7h-c2jc-7f22](https://github.com/advisories/GHSA-rq7h-c2jc-7f22) | Archivos fuera de fs.allow en rutas coincidentes no Windows; `<=6.4.3` | 6.4.6 |
| vite · [GHSA-fx2h-pf6j-xcff](https://github.com/advisories/GHSA-fx2h-pf6j-xcff) | Bypass fs.deny mediante rutas alternativas Windows; `<=6.4.2` | 6.4.6 |
| @vitest/mocker y vitest · [GHSA-82fw-gwwq-j7x9](https://github.com/advisories/GHSA-82fw-gwwq-j7x9) | Traversal / lectura arbitraria por redirect mock; `>=2.1.0 <4.1.11` | Ambos 4.1.12; el advisory deja de afectar desde 4.1.11 |
| @vitest/mocker · [GHSA-qxg6-89mg-rqv8](https://github.com/advisories/GHSA-qxg6-89mg-rqv8) | Inyección de código en registro manual de mocks sin autenticación; `>=2.1.0-beta.7 <4.1.12` | 4.1.12 |
| tinypool · [GHSA-5gmw-xhrv-c9v3](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3) | Gadget de contaminación de prototipo en worker options a RCE; `<=2.1.0` | La cadena Vitest 4.1.12 ya no depende de tinypool; umbral corregido 2.1.1 |
| tinypool · [GHSA-85c8-ppgw-ccpr](https://github.com/advisories/GHSA-85c8-ppgw-ccpr) | Gadget de contaminación de prototipo en run options a RCE; `<2.1.2` | La cadena nueva no depende de tinypool; 2.1.2 queda fuera de ambos rangos y su existencia se comprobó en registry |

## Alcance dev/runtime

Los cuatro paquetes pertenecen a herramientas **dev/test**, no a las dependencias runtime React/React DOM. Vite ejecuta el servidor de desarrollo/build; Vitest y mocker ejecutan las pruebas; tinypool era el ejecutor de workers transitivo. No se incorporan estos servidores al bundle de producción ni al backend Java.

Eso **no** significa que fueran inocuos: un servidor de desarrollo vulnerable puede ser objetivo de solicitudes/entradas maliciosas, y el gadget de tinypool requiere opciones/prototipos contaminados según los advisories. La configuración local escucha en loopback y las pruebas usan jsdom con `vitest run`, sin browser runner ni API de tests configurada. Es contexto de exposición, no prueba de inexplotabilidad; no se ensayaron exploits ni se leyó información sensible. No se excluyeron devDependencies del audit para fabricar un resultado limpio.

## Selección compatible y resolución

Se conservaron React/React DOM **19.1.0**, TypeScript **5.8.3**, plugin React **4.5.2**, Node **22.16.0** y npm **10.9.2**.

- Vite **6.4.6**: metadata guardada en `metadata-vite.json`; engine `^18.0.0 || ^20.0.0 || >=22.0.0`.
- Vitest **4.1.12**: `metadata-vitest.json`; engine `^20.0.0 || ^22.0.0 || >=24.0.0`; admite Vite `^6.0.0 || ^7.0.0 || ^8.0.0` y declara @vitest/mocker exactamente 4.1.12. No fue necesario migrar Vite de major ni usar Vitest 5.1.2 sugerido por audit.
- `metadata-tinypool.json`: comprobación de 2.1.2 como versión publicada; no se añadió como dependencia artificial.

`npm install --package-lock-only` falló con exit 1 en npm 10.9.2 (`Cannot read properties of null (reading 'edgesOut')`). `--prefer-dedupe` también falló, exit 1. Se conservan `lock-update*` y `lock-update-dedupe*` stdout/stderr/exit. El stack señaló `Arborist.#loadPeerSet`; el log mostró exploración de peers opcionales msw/Vite/devtools y otra versión de Vitest. La causa interna exacta de npm no está demostrada; la hipótesis es un fallo de resolución del grafo de peers, no incompatibilidad de engines.

Se declararon overrides **`vite: "$vite"` y `vitest: "$vitest"`**, que reutilizan exactamente los pins directos compatibles también en referencias transitivas. No se fuerzan versiones fuera de los rangos declarados ni se omiten dependencias/peers. Con ese grafo acotado, `npm install --package-lock-only` terminó exit 0 (`lock-update-pinned*`) y `npm ls ... --all --json` final terminó exit 0, sin dependencias inválidas. La correlación con el workaround está observada; no se presenta como diagnóstico interno concluyente de npm.

`dependency-paths-after.json` confirma Vite 6.4.6 compartido por plugin, Vitest y mocker; Vitest/@vitest/mocker 4.1.12; ausencia de tinypool. No se quitaron pruebas ni se cambiaron api.ts, componentes, reglas Java o contrato HTTP.

## Validación final

Todos los comandos se ejecutaron desde `frontend/`, con `.tools/node-v22.16.0-win-x64` al inicio del PATH y `npm_config_cache=<root>/.tools/npm-cache`. Cada comando fue foreground acotado a 30 s; no se encontró herramienta background disponible.

| Comando | Resultado / evidencia |
|---|---|
| `npm ci` | npm terminó exit 0 y el marcador de shell fue 0, pero el primer runner alcanzó su timeout de 30 s: `ci.stdout.txt`, `ci.stderr.txt`, `ci.exit.txt`. No se oculta el timeout. |
| `npm ci` con `npm_config_prefer_offline=true` | Validación limpia posterior con registry cache ya caliente; audit sigue habilitado. Exit 0 sin timeout, 22 s, 159 paquetes instalados, 0 vulnerabilidades: `ci-cached.*`. No es modo offline ni desactiva verificaciones. |
| `npm test` | Exit 0; 2 archivos, **9/9 pruebas**: `test-after.*`. |
| `npm run build` | Exit 0; `tsc -b && vite build`, Vite 6.4.6: `build-after.*`. |
| `npm audit --json` | Exit **0**, `vulnerabilities: {}` y total **0**, sin filtrar dev: `audit-after.json`, `audit-after.stderr.txt`, `audit-after.exit.txt`. |
| `npm ls vite vitest @vitest/mocker tinypool --all --json` | Exit 0; árbol instalado compatible: `dependency-paths-after.json`, `dependency-paths-after.exit.txt`. |

La deprecación de `whatwg-encoding@3.1.1` sigue como warning no bloqueante, no como advisory de seguridad. Una auditoría limpia representa la base de advisories consultada, no garantía de seguridad absoluta. El padre confirmó pruebas/build/audit0 y11 comprobaciones Chromium con92 respuestas API; el verificador independiente confirmó9/9 pruebas/build/audit0 en copia aislada. La revisión nativa del commit frontend no llegó a ejecutarse por presupuesto de contexto; el usuario decidió conservar ese candidato sin dicha revisión. Detalles y reproducción en el README raíz.
